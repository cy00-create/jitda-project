import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(root, 'data/store.json');
const baseUrl = String(process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const targetEmail = String(process.argv.find((arg) => arg.startsWith('--teacher-email='))?.split('=').slice(1).join('=') || '').trim().toLowerCase();
const apply = process.argv.includes('--apply');
const pageSize = 500;

if (!baseUrl || !serviceKey || !targetEmail) {
  console.error('필요한 설정: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, --teacher-email=교사이메일');
  process.exit(2);
}

const source = JSON.parse(await readFile(sourcePath, 'utf8'));
const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
const authRequest = async (path) => {
  const response = await fetch(`${baseUrl}/auth/v1${path}`, { headers });
  if (!response.ok) throw new Error(`Auth 확인 실패 (${response.status})`);
  return response.json();
};
const restRequest = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...options,
    headers: { ...headers, 'Content-Type': 'application/json', ...options.headers }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase 요청 실패 (${response.status}): ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : [];
};
const storageUpload = async (bucket, objectPath, base64, contentType) => {
  const response = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${objectPath.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': contentType || 'application/octet-stream', 'x-upsert': 'true' },
    body: Buffer.from(base64, 'base64')
  });
  if (!response.ok) throw new Error(`비공개 파일 이전 실패 (${response.status})`);
};
const safeMetadata = (value, excluded = []) => {
  const result = structuredClone(value || {});
  for (const key of [...excluded, 'passwordHash', 'passwordSalt']) delete result[key];
  return result;
};
const iso = (value) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : new Date().toISOString();
const existingIds = async (table) => {
  const result = await restRequest(`${table}?select=id,legacy_id&limit=${pageSize}`);
  return new Map(result.filter((row) => row.legacy_id).map((row) => [row.legacy_id, row.id]));
};
const printCount = (label, amount) => console.log(`${label}: ${amount}`);

const users = source.users || [];
const sourceAdmin = users.find((item) => String(item.email || '').toLowerCase() === targetEmail);
if (!sourceAdmin || sourceAdmin.role !== 'admin') {
  console.error('지정한 이메일과 일치하는 기존 관리자 계정을 찾지 못했습니다. 이전 대상 이메일을 확인해 주세요.');
  process.exit(2);
}

const authUsers = await authRequest('/admin/users?page=1&per_page=1000');
const authUser = (authUsers.users || []).find((item) => String(item.email || '').toLowerCase() === targetEmail);
if (!authUser) {
  console.error('Supabase Auth에 교사 계정이 없습니다. Supabase 대시보드 Authentication → Users에서 이 이메일로 계정을 먼저 생성해 주세요. 비밀번호는 대시보드에서 직접 설정하고 채팅에는 보내지 마세요.');
  process.exit(3);
}

const tables = ['profiles', 'projects', 'classes', 'student_roster', 'teams', 'team_members', 'messages', 'attachments', 'materials', 'activities', 'growth_drafts', 'audit_events'];
for (const table of tables) await restRequest(`${table}?select=id&limit=0`);
const maps = Object.fromEntries(await Promise.all(tables.map(async (table) => [table, await existingIds(table)])));
const idFor = (table, legacyId) => {
  if (!legacyId) return null;
  const key = String(legacyId);
  if (!maps[table].has(key)) maps[table].set(key, randomUUID());
  return maps[table].get(key);
};
const profileId = authUser.id;
const owner = { id: profileId, legacy_id: sourceAdmin.id, role: 'teacher', is_admin: true, display_name: sourceAdmin.name || '교사', school_name: sourceAdmin.schoolName || '', disabled: Boolean(sourceAdmin.disabled), metadata: safeMetadata(sourceAdmin), updated_at: new Date().toISOString() };
maps.profiles.set(String(sourceAdmin.id), profileId);

const projects = source.projects || [];
const classes = projects.flatMap((project) => (project.classes || []).map((item) => ({ ...item, projectLegacyId: project.id })));
const roster = users.filter((item) => item.role === 'student');
const teams = source.teams || [];
const members = teams.flatMap((team) => (team.members || []).map((member) => ({ ...member, teamLegacyId: team.id })));
const tablesToImport = {
  projects: projects.length,
  classes: classes.length,
  student_roster: roster.length,
  teams: teams.length,
  team_members: members.length,
  messages: (source.messages || []).length,
  attachments: (source.attachments || []).length,
  materials: (source.materials || []).length,
  activities: (source.activities || []).length,
  growth_drafts: (source.growthDrafts || []).length,
  audit_events: (source.adminAuditLog || []).length
};

console.log(`모드: ${apply ? '실제 이전' : '사전 점검만 (dry-run)'}`);
console.log(`교사 Auth 계정 확인: ${authUser ? '완료' : '없음'}`);
console.log(`프로젝트 소유 연결: 대상 교사 + 관리자 권한 유지`);
for (const [name, count] of Object.entries(tablesToImport)) printCount(name, count);
printCount('비밀번호 해시 제외', users.filter((item) => item.passwordHash || item.passwordSalt).length);
printCount('자료·첨부 payload 수', [...(source.materials || []), ...(source.attachments || [])].filter((item) => item.data).length);
if (!apply) {
  console.log('데이터는 쓰지 않았습니다. 내용을 확인한 뒤 --apply 옵션으로 실제 이전을 실행할 수 있습니다.');
  process.exit(0);
}

const upsert = async (table, rows) => {
  for (let index = 0; index < rows.length; index += 100) {
    await restRequest(`${table}?on_conflict=legacy_id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(index, index + 100))
    });
  }
};
const classByLegacy = new Map(classes.map((item) => [String(item.id), item]));
const projectRows = projects.map((item) => ({
  id: idFor('projects', item.id), legacy_id: String(item.id), owner_id: profileId, name: item.name || '수업', project_type: item.type || 'course',
  metadata: safeMetadata(item, ['classes', 'teacherId']), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt)
}));
await restRequest('profiles?on_conflict=id', {
  method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify([owner])
});
await upsert('projects', projectRows);

const classRows = classes.map((item) => ({
  id: idFor('classes', item.id), legacy_id: String(item.id), project_id: idFor('projects', item.projectLegacyId), name: item.name || '학급',
  metadata: safeMetadata(item), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt)
}));
await upsert('classes', classRows);

const rosterRows = roster.filter((item) => idFor('projects', item.projectId) && idFor('classes', item.classId)).map((item) => ({
  id: idFor('student_roster', item.id), legacy_id: String(item.id), project_id: idFor('projects', item.projectId), class_id: idFor('classes', item.classId),
  display_name: item.name || '학생', student_number: String(item.studentNumber || ''), home_class_name: String(item.homeClassName || ''), disabled: Boolean(item.disabled),
  metadata: safeMetadata(item), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt)
}));
await upsert('student_roster', rosterRows);

const teamRows = teams.filter((item) => idFor('projects', item.projectId)).map((item) => ({
  id: idFor('teams', item.id), legacy_id: String(item.id), project_id: idFor('projects', item.projectId), class_id: idFor('classes', item.classId), name: item.name || '연구팀',
  topic: String(item.topic || ''), research_type: String(item.researchType || ''), status: String(item.status || 'approved'),
  metadata: safeMetadata(item, ['members']), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt)
}));
await upsert('teams', teamRows);

const memberRows = members.filter((item) => idFor('teams', item.teamLegacyId)).map((item) => ({
  id: idFor('team_members', item.id), legacy_id: String(item.id), team_id: idFor('teams', item.teamLegacyId), profile_id: null,
  roster_id: idFor('student_roster', item.studentId), display_name: item.name || '학생', student_number: String(item.studentNumber || ''),
  representative: Boolean(item.representative), metadata: safeMetadata(item), created_at: iso(item.createdAt)
}));
await upsert('team_members', memberRows);

const messageRows = (source.messages || []).filter((item) => idFor('teams', item.teamId)).map((item) => ({
  id: idFor('messages', item.id), legacy_id: String(item.id), team_id: idFor('teams', item.teamId), author_id: null,
  role: item.role || 'user', content: String(item.content || ''), metadata: safeMetadata(item, ['content']), created_at: iso(item.createdAt)
}));
await upsert('messages', messageRows);

const attachmentRows = [];
for (const item of source.attachments || []) {
  if (!idFor('teams', item.teamId)) continue;
  let storagePath = null;
  if (item.data) {
    storagePath = `${profileId}/attachments/${idFor('attachments', item.id)}/${String(item.filename || 'attachment').replace(/[\\/]/g, '_')}`;
    await storageUpload('research-files', storagePath, item.data, item.mimeType);
  }
  attachmentRows.push({ id: idFor('attachments', item.id), legacy_id: String(item.id), team_id: idFor('teams', item.teamId), project_id: idFor('projects', item.projectId), uploaded_by: null, storage_path: storagePath, filename: item.filename || '첨부 파일', mime_type: item.mimeType || 'application/octet-stream', extracted_text: item.extractedText || '', metadata: safeMetadata(item, ['data', 'extractedText']), created_at: iso(item.createdAt) });
}
await upsert('attachments', attachmentRows);

const materialRows = [];
for (const item of source.materials || []) {
  let storagePath = null;
  if (item.data) {
    storagePath = `${profileId}/materials/${idFor('materials', item.id)}/${String(item.filename || 'material').replace(/[\\/]/g, '_')}`;
    await storageUpload('research-files', storagePath, item.data, item.mimeType);
  }
  materialRows.push({ id: idFor('materials', item.id), legacy_id: String(item.id), owner_id: profileId, project_id: idFor('projects', item.projectId), team_id: idFor('teams', item.teamId), scope: item.scope || 'project', access: item.access || (item.shareWithStudents ? 'student' : 'ai'), storage_path: storagePath, name: item.name || item.filename || '자료', extracted_text: item.extractedText || '', metadata: safeMetadata(item, ['data', 'extractedText', 'chunks']), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt) });
}
await upsert('materials', materialRows);

const activityRows = (source.activities || []).map((item) => ({
  id: idFor('activities', item.id), legacy_id: String(item.id), project_id: idFor('projects', item.projectId), class_id: idFor('classes', item.classId), team_id: idFor('teams', item.teamId), actor_id: null,
  activity_type: item.type || 'activity', message: item.message || '', metadata: safeMetadata(item, ['message']), created_at: iso(item.createdAt)
}));
await upsert('activities', activityRows);

const growthRows = (source.growthDrafts || []).filter((item) => idFor('teams', item.teamId)).map((item) => ({
  id: idFor('growth_drafts', item.id), legacy_id: String(item.id), project_id: idFor('projects', item.projectId), team_id: idFor('teams', item.teamId), member_id: idFor('team_members', item.memberId), author_id: profileId,
  status: item.status || 'draft', content: item.content || '', record_draft: item.recordDraft || '', metadata: safeMetadata(item, ['content', 'recordDraft']), created_at: iso(item.createdAt), updated_at: iso(item.updatedAt)
}));
await upsert('growth_drafts', growthRows);

const auditRows = (source.adminAuditLog || []).map((item) => ({
  id: idFor('audit_events', item.id), legacy_id: String(item.id), actor_id: profileId, action: item.action || 'legacy-event', target_type: item.targetType || '', target_legacy_id: item.targetId || null,
  detail: safeMetadata(item.detail), created_at: iso(item.createdAt)
}));
await upsert('audit_events', auditRows);

console.log('이전 완료. 원본 파일은 변경하지 않았습니다.');
for (const [name, rows] of Object.entries({ profiles: [owner], projects: projectRows, classes: classRows, student_roster: rosterRows, teams: teamRows, team_members: memberRows, messages: messageRows, attachments: attachmentRows, materials: materialRows, activities: activityRows, growth_drafts: growthRows, audit_events: auditRows })) printCount(`저장된 ${name}`, rows.length);
console.log('이메일·비밀번호 해시·솔트는 이전 대상에서 제외했습니다.');
