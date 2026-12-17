import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { ensureTopicReviewHasSections } from '../_shared/topic-review-format.mjs';
import { identifyHistoricalFollowups } from '../_shared/mentor-policy.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const validResearchTypes = ['실험연구', '문헌연구', '기타연구'];
const validResearchStages = ['연구 주제 탐색', '연구 계획 수립', '연구 수행', '결과 분석 및 해석', '보고서 작성'];

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8'
};

const response = (status: number, payload: Record<string, unknown>) => new Response(JSON.stringify(payload), { status, headers });
const fail = (status: number, message: string) => response(status, { error: message });
const safeCode = (input: unknown) => String(input || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const normalizeResearchType = (input: unknown) => {
  const value = String(input || '').trim();
  if (value === '실험 연구' || value === '실험연구') return '실험연구';
  if (value === '문헌 연구' || value === '문헌연구') return '문헌연구';
  return value ? '기타연구' : '';
};
const recentPreviewAttempts = new Map<string, number[]>();

function previewRateLimited(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const recent = (recentPreviewAttempts.get(ip) || []).filter((time) => now - time < 60_000);
  recent.push(now);
  recentPreviewAttempts.set(ip, recent);
  return recent.length > 30;
}

async function activeRoom(code: string) {
  if (code.length < 4) throw new Error('입장 코드를 확인해 주세요.');
  const { data: access, error: accessError } = await service.from('team_access')
    .select('team_id, active, code_version, join_count, room_entries')
    .eq('room_code', code).maybeSingle();
  if (accessError || !access || !access.active) throw new Error('입장 코드가 일치하지 않거나 사용 중지 상태입니다.');
  const { data: team, error: teamError } = await service.from('teams')
    .select('id, project_id, class_id, name, status, topic, research_type, metadata')
    .eq('id', access.team_id).maybeSingle();
  if (teamError || !team || team.status !== 'approved') throw new Error('현재 입장할 수 있는 연구팀을 찾지 못했습니다.');
  const [{ data: project }, { data: classItem }, { data: members, error: membersError }] = await Promise.all([
    service.from('projects').select('id, name, owner_id, metadata').eq('id', team.project_id).maybeSingle(),
    service.from('classes').select('id, name').eq('id', team.class_id).maybeSingle(),
    service.from('team_members').select('id, display_name, student_number, roster_id, student_roster(disabled, display_name, student_number)').eq('team_id', team.id)
  ]);
  if (membersError) throw new Error('연구팀 명단을 불러오지 못했습니다.');
  const choices = (members || []).filter((member: any) => member.student_roster?.disabled !== true).map((member: any) => ({
    id: member.id,
    name: member.student_roster?.display_name || member.display_name,
    studentNumber: member.student_roster?.student_number || member.student_number || ''
  }));
  return { access, team, project, classItem, members: choices };
}

async function requireBoundStudent(request: Request) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('학생 입장 세션이 만료됐습니다. 입장 코드를 다시 입력해 주세요.');
  const { data: { user }, error } = await service.auth.getUser(token);
  if (error || !user || user.is_anonymous !== true) throw new Error('학생 입장 세션을 확인할 수 없습니다. 입장 코드를 다시 입력해 주세요.');
  const { data: binding, error: bindingError } = await service.from('student_room_sessions')
    .select('team_id, member_id, expires_at').eq('auth_user_id', user.id).maybeSingle();
  if (bindingError || !binding || new Date(binding.expires_at).getTime() <= Date.now()) throw new Error('학생 입장 세션이 만료됐습니다. 입장 코드를 다시 입력해 주세요.');
  return { user, binding };
}

async function studentWorkspace(request: Request) {
  const { user, binding } = await requireBoundStudent(request);
  const [{ data: team, error: teamError }, { data: member }, { data: messages, error: messageError }] = await Promise.all([
    service.from('teams').select('id, project_id, class_id, name, research_type, topic, metadata, status').eq('id', binding.team_id).maybeSingle(),
    service.from('team_members').select('id, team_id, display_name, student_number, representative, student_roster(display_name, student_number, disabled)').eq('id', binding.member_id).maybeSingle(),
    service.from('messages').select('id, role, content, author_id, metadata, created_at').eq('team_id', binding.team_id).in('role', ['user', 'assistant']).order('created_at', { ascending: true }).limit(500)
  ]);
  if (teamError || !team || messageError || !member || member.student_roster?.disabled) throw new Error('연구팀 정보를 불러오지 못했습니다. 입장 코드를 다시 확인해 주세요.');
  const { data: project, error: projectError } = await service.from('projects').select('id, name, owner_id, metadata').eq('id', team.project_id).maybeSingle();
  if (projectError || !project) throw new Error('수업 정보를 확인하지 못했습니다.');
  const [{ data: classItem }, { data: allMembers }, { data: materials }, { data: attachments }] = await Promise.all([
    service.from('classes').select('id, name').eq('id', team.class_id).maybeSingle(),
    service.from('team_members').select('id, roster_id, display_name, student_number, representative, student_roster(display_name, student_number, disabled)').eq('team_id', team.id),
    service.from('materials').select('id, name, scope, access, project_id, team_id, storage_path, metadata, updated_at').eq('owner_id', project.owner_id).eq('access', 'student'),
    service.from('attachments').select('id, filename, storage_path, mime_type, created_at').eq('team_id', team.id)
  ]);
  const visibleMaterials = await Promise.all((materials || []).filter((item: any) =>
    (item.scope === 'global') || (item.scope === 'project' && item.project_id === team.project_id) || (item.scope === 'team' && item.team_id === team.id)
  ).map(async (item: any) => {
    const signed = item.storage_path ? await service.storage.from('research-files').createSignedUrl(item.storage_path, 300) : null;
    return { id: item.id, name: item.name, type: item.metadata?.type || '', size: item.metadata?.size || '', scope: item.scope, updatedAt: item.updated_at, href: signed?.data?.signedUrl || '' };
  }));
  const fileAttachments = await Promise.all((attachments || []).map(async (item: any) => {
    const signed = item.storage_path ? await service.storage.from('research-files').createSignedUrl(item.storage_path, 300) : null;
    return { id: item.id, filename: item.filename, mimeType: item.mime_type, href: signed?.data?.signedUrl || '' };
  }));
  const metadata = team.metadata || {};
  const rosterMember = member.student_roster || {};
  const profileReady = validResearchTypes.includes(normalizeResearchType(team.research_type)) && String(team.topic || '').trim().length >= 5 && team.topic !== '미정';
  const storedStage = metadata.stage || {};
  const displayStage = validResearchStages.includes(storedStage.current)
    ? storedStage
    : profileReady
      ? { current: '연구 주제 탐색', confidence: 0.7, reason: '연구 주제와 유형이 등록되어 연구 주제 탐색 단계로 표시합니다.', source: 'ai' }
      : { current: '단계 확인 중', confidence: 0, reason: '연구 주제와 유형이 등록되면 연구 단계를 표시합니다.' };
  const memberList = (allMembers || []).filter((item: any) => item.student_roster?.disabled !== true).map((item: any) => ({
    id: item.id, name: item.student_roster?.display_name || item.display_name,
    studentNumber: item.student_roster?.student_number || item.student_number || '', representative: Boolean(item.representative)
  }));
  const projectSettings = project?.metadata?.settings || { questionLimit: 30, followupLimit: 5, saveHistory: true };
  const historicalFollowups = identifyHistoricalFollowups((messages || []).map((message: any) => ({
    role: message.role, content: message.content, isFollowup: message.metadata?.isFollowup
  })));
  const chatMessages = (messages || []).map((message: any, index: number) => {
    const isTopicReview = Boolean(message.metadata?.topicReview);
    const reviewingMember = isTopicReview
      ? (allMembers || []).find((item: any) => item.id === message.metadata?.reviewingMemberId || item.roster_id === message.metadata?.reviewingStudentId)
      : null;
    const reviewingName = reviewingMember?.student_roster?.display_name || reviewingMember?.display_name || '';
    return {
      id: message.id, role: message.role,
      content: isTopicReview ? ensureTopicReviewHasSections(message.content, reviewingName) : message.content,
      authorId: message.author_id,
      authorName: message.metadata?.authorName || (message.role === 'user' ? rosterMember.display_name : '탐구결'),
      studentNumber: message.metadata?.studentNumber || '', createdAt: message.created_at,
      conversationId: message.metadata?.conversationId || 'default', replyToMessageId: message.metadata?.replyToMessageId || null,
      attachments: message.metadata?.attachments || [], sources: message.metadata?.sources || [],
      understandingLevel: message.metadata?.understandingLevel || '', coachingStep: message.metadata?.coachingStep || '',
      coachingGate: Boolean(message.metadata?.coachingGate), contextGate: Boolean(message.metadata?.contextGate),
      stage: message.metadata?.stage || null, quotaStage: message.metadata?.quotaStage || null, stageKeys: message.metadata?.stageKeys || [],
       topicReview: isTopicReview, scienceFairOptions: message.metadata?.scienceFairOptions || (isTopicReview ? 'explore' : ''), scienceFairReferences: message.metadata?.scienceFairReferences || [], difficultyClarification: Boolean(message.metadata?.difficultyClarification), topic: message.metadata?.topic || '', isFollowup: Boolean(historicalFollowups[index]?.isFollowup)
    };
  });
  return {
    registrationRequired: false,
    project: { id: team.project_id, name: project?.name || '', year: project?.metadata?.year || '', settings: projectSettings },
    class: classItem ? { id: classItem.id, name: classItem.name } : null,
    team: {
      id: team.id, name: team.name, field: metadata.field || '',
      topic: team.topic, researchType: normalizeResearchType(team.research_type), profileSetupCompleted: profileReady, status: team.status,
      members: memberList, currentMemberId: binding.member_id,
      currentMemberName: rosterMember.display_name || member.display_name,
      currentMemberIsRepresentative: Boolean(member.representative), stage: displayStage,
      stageHistory: metadata.stageHistory || []
    },
    materials: visibleMaterials,
    messages: chatMessages,
    activities: [],
    attachments: fileAttachments,
    questionCount: chatMessages.filter((item: any) => item.role === 'user').length,
    questionLimit: projectSettings.questionLimit || 0,
    pending: team.status !== 'approved',
    user: { id: user.id, name: rosterMember.display_name || member.display_name, role: 'student' }
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return fail(405, 'POST 요청만 허용됩니다.');
  try {
    const body = await request.json();
    const action = String(body.action || '');
    const code = safeCode(body.code);
    if (action === 'preview') {
      if (previewRateLimited(request)) return fail(429, '입장 코드 확인 요청이 많습니다. 잠시 후 다시 시도해 주세요.');
      const room = await activeRoom(code);
      if (!room.members.length) return fail(403, '아직 이 팀에 입장할 학생이 배정되지 않았습니다. 교사에게 문의해 주세요.');
      return response(200, {
        team: { id: room.team.id, name: room.team.name, field: room.team.metadata?.field || '', projectName: room.project?.name || '', className: room.classItem?.name || '' },
        members: room.members
      });
    }
    if (action === 'bind') {
      const room = await activeRoom(code);
      const memberId = String(body.memberId || '');
      const member = room.members.find((item: any) => item.id === memberId);
      if (!member) return fail(403, '선택한 학생은 현재 이 연구팀에 입장할 수 없습니다.');
      const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
      if (!token) return fail(401, '학생 인증 세션이 없습니다. 다시 입장해 주세요.');
      const { data: { user }, error: authError } = await service.auth.getUser(token);
      if (authError || !user || user.is_anonymous !== true) return fail(401, '학생 인증 세션을 확인할 수 없습니다. 다시 입장해 주세요.');
      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
      const { error: bindingError } = await service.from('student_room_sessions').upsert({ auth_user_id: user.id, team_id: room.team.id, member_id: memberId, expires_at: expiresAt }, { onConflict: 'auth_user_id' });
      if (bindingError) return fail(500, '학생 입장 연결을 저장하지 못했습니다. 최신 SQL 설정을 확인해 주세요.');
      const priorEntries = Array.isArray(room.access.room_entries) ? room.access.room_entries : [];
      const roomEntries = [...priorEntries.filter((item: any) => item.memberId !== memberId), { memberId, studentName: member.name, joinedAt: new Date().toISOString() }].slice(-100);
      await service.from('team_access').update({ join_count: (room.access.join_count || 0) + 1, room_entries: roomEntries, updated_at: new Date().toISOString() }).eq('team_id', room.team.id);
      return response(200, { user: { id: user.id, name: member.name, role: 'student' } });
    }
    if (action === 'workspace') {
      const workspace = await studentWorkspace(request);
      return response(200, workspace);
    }
    if (action === 'setup-topic') {
      const { user, binding } = await requireBoundStudent(request);
      const topic = String(body.topic || '').trim();
      const selectedType = normalizeResearchType(body.researchType);
      if (topic.length < 5 || topic.length > 300) return fail(400, '연구 주제를 5자 이상 300자 이하로 입력해 주세요.');
      if (!['실험연구', '문헌연구', '기타연구'].includes(selectedType)) return fail(400, '실험연구, 문헌연구, 기타연구 중 하나를 선택해 주세요.');
      const { data: member, error: memberError } = await service.from('team_members')
        .select('id, representative, student_roster(disabled)').eq('id', binding.member_id).eq('team_id', binding.team_id).maybeSingle();
      if (memberError || !member || member.student_roster?.disabled) return fail(403, '현재 학생은 이 연구팀 정보를 수정할 수 없습니다. 입장 코드를 다시 확인해 주세요.');
      const { data: team, error: teamError } = await service.from('teams').select('id, topic, research_type, metadata').eq('id', binding.team_id).maybeSingle();
      if (teamError || !team) return fail(404, '연구팀을 찾지 못했습니다. 다시 입장해 주세요.');
      const oldType = normalizeResearchType(team.research_type);
      const wasReady = validResearchTypes.includes(oldType) && String(team.topic || '').trim().length >= 5 && team.topic !== '미정';
      const reviewRequired = !wasReady || team.topic !== topic || oldType !== selectedType;
       const priorStage = (team.metadata || {}).stage || {};
       const metadata = {
         ...(team.metadata || {}),
         profileSetupCompleted: true,
         stage: validResearchStages.includes(priorStage.current) ? priorStage : {
           current: '연구 주제 탐색', confidence: 0.7,
           reason: '연구 주제와 유형이 등록되어 연구 주제 탐색 단계로 표시합니다.',
           updatedAt: new Date().toISOString(), source: 'ai'
         }
       };
      const { error: updateError } = await service.from('teams').update({ topic, research_type: selectedType, metadata, updated_at: new Date().toISOString() }).eq('id', binding.team_id);
      if (updateError) return fail(400, `연구 정보를 저장하지 못했습니다: ${updateError.message}`);
      return response(200, { ok: true, topic, researchType: selectedType, reviewRequired, updatedAt: new Date().toISOString() });
    }
    return fail(400, '지원하지 않는 학생 입장 요청입니다.');
  } catch (error) {
    const message = error instanceof Error ? error.message : '학생 입장 요청을 처리하지 못했습니다.';
    const status = /session|만료|입장/.test(message) ? 401 : 400;
    return fail(status, message);
  }
});
