import { supabase } from './supabase.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  return error;
};
const normalizeResearchType = (value) => {
  const type = String(value || '').trim();
  if (type === '실험 연구' || type === '실험연구') return '실험연구';
  if (type === '문헌 연구' || type === '문헌연구') return '문헌연구';
  return type ? '기타연구' : '';
};
const withTimeout = (promise, milliseconds, label) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(fail(`${label}: ${Math.round(milliseconds / 1000)}초 안에 응답이 없어 중단했습니다. 인터넷 연결과 Supabase 프로젝트 상태를 확인한 뒤 다시 시도해 주세요.`, 504)), milliseconds))
]);

const bodyOf = (options) => {
  if (!options?.body) return {};
  try { return JSON.parse(options.body); } catch { return {}; }
};
const iso = (value) => value || new Date().toISOString();
const byDateDesc = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''));

async function currentProfile({ platformAdmin = false } = {}) {
  const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
  if (authError || !authUser) throw fail('로그인이 필요합니다.', 401);
  const { data: profile, error } = await supabase.from('profiles')
    .select('id, role, is_admin, teacher_access, approval_status, display_name, school_name, disabled')
    .eq('id', authUser.id).maybeSingle();
  if (error) throw fail('계정 정보를 확인하지 못했습니다. Supabase SQL 설정을 확인해 주세요.', 503);
  if (!profile || profile.disabled) throw fail('사용할 수 없는 계정입니다.', 403);
  if (profile.role === 'teacher' && profile.approval_status !== 'approved' && !profile.is_admin) throw fail('교사 가입 신청을 보냈습니다. 관리자 승인을 기다려 주세요.', 403);
  return {
    id: profile.id,
    email: authUser.email || '',
    name: profile.display_name || authUser.email || '교사',
    schoolName: profile.school_name || '',
    role: profile.role === 'admin' && profile.is_admin && !(profile.teacher_access && !platformAdmin && sessionStorage.getItem('jitda-auth-portal') === 'teacher') ? 'admin' : profile.role === 'admin' ? 'teacher' : profile.role,
    isAdmin: Boolean(profile.is_admin),
    teacherAccess: Boolean(profile.teacher_access),
    approvalStatus: profile.approval_status || 'approved'
  };
}

async function invokeMentorFunction(body, timeoutMs = 20000) {
  const { data, error } = await withTimeout(
    supabase.functions.invoke('mentor-chat', { body }),
    timeoutMs,
    'Supabase 저장 함수'
  );
  if (!error) return data;
  let message = error.message || '자료 처리를 완료하지 못했습니다.';
  const status = error.context?.status || error.status || 400;
  try {
    const context = error.context;
    const response = typeof context?.clone === 'function' ? context.clone() : context;
    const contentType = response?.headers?.get?.('content-type') || '';
    if (contentType.includes('application/json') && typeof response?.json === 'function') {
      const detail = await response.json();
      message = detail?.error || detail?.message || detail?.msg || message;
      if (detail?.code === 'BOOT_ERROR' && !detail?.error && !detail?.message) message = '자료 등록 서버가 시작되지 못했습니다. 잠시 후 다시 시도해 주세요.';
    } else if (typeof response?.text === 'function') {
      const text = (await response.text()).trim();
      if (text && text.length < 500 && !/^<!doctype html/i.test(text)) message = text;
    }
  } catch {}
  if (message === 'Edge Function returned a non-2xx status code') {
    message = `자료 등록 서버에서 오류가 발생했습니다${status ? ` (오류 ${status})` : ''}. 잠시 후 다시 시도해 주세요. 계속되면 화면의 개발자 도구 대신 오류 시각과 파일 이름을 담당자에게 알려 주세요.`;
  }
  throw fail(message, status);
}

async function ensureDefaultResearchGuidance(user) {
  const key = 'common-ai-mentor-guidance-final-v8';
  const { data: existing, error } = await supabase.from('materials').select('id').eq('owner_id', user.id).contains('metadata', { builtInKey: key }).limit(1).maybeSingle();
  if (error) return '기본 연구 지도 자료를 불러오지 못했습니다. 최신 Supabase SQL이 적용됐는지 확인해 주세요.';
  try {
    if (existing) {
      await invokeMentorFunction({ action: 'bootstrap-guideline', builtInKey: key });
      return '';
    }
    const response = await fetch('/assets/final-integrated-research-guidance.pdf', { cache: 'no-store' });
    if (!response.ok) return '기본 연구 지도 PDF를 불러오지 못했습니다. 자료 파일을 확인해 주세요.';
    const bytes = new Uint8Array(await response.arrayBuffer());
    const textResponse = await fetch('/assets/final-integrated-research-guidance.txt', { cache: 'no-store' });
    if (!textResponse.ok) return '최종 연구 지도 지침 본문 파일을 불러오지 못했습니다. 페이지를 다시 불러와 주세요.';
    const guidanceText = (await textResponse.text()).trim();
    if (guidanceText.length < 10000 || !guidanceText.includes('주제 선정 기준')) return '최종 연구 지도 지침 본문 검증에 실패했습니다. 자료를 적용하지 않았습니다.';
    let binary = '';
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    const result = await invokeMentorFunction({
      action: 'bootstrap-guideline',
      name: '탐구결 AI 연구멘토 통합 최종 운영지침',
      filename: '탐구결_AI_연구멘토_통합_최종운영지침.pdf',
      mimeType: 'application/pdf',
      builtInKey: key,
      guidanceText,
      data: btoa(binary)
    });
    if (result?.warning) return result.warning;
    return '';
  } catch (error) {
    console.warn('기본 연구 지도 자료 자동 등록은 실패했지만 교사 로그인을 계속합니다.', error);
    const detail = String(error?.message || '');
    return `기본 연구 지도 자료 등록 실패: ${detail || 'Supabase 저장 오류를 확인하지 못했습니다.'}`;
  }
}

async function restoreDefaultResearchGuidance() {
  const user = await currentProfile();
  if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
  const warning = await ensureDefaultResearchGuidance(user);
  if (warning) throw fail(warning, 503);
  return { installed: true };
}

async function loadTeacherDashboard(user) {
  const materialSetupWarning = await ensureDefaultResearchGuidance(user);
  const [projectResponse, classResponse, rosterResponse, teamResponse, accessResponse, activityResponse, messageResponse, materialResponse] = await Promise.all([
    supabase.from('projects').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
    supabase.from('classes').select('*').order('created_at', { ascending: false }),
    supabase.from('student_roster').select('*'),
    supabase.from('teams').select('*').order('created_at', { ascending: false }),
    supabase.from('team_access').select('*'),
    supabase.from('activities').select('*').order('created_at', { ascending: false }).limit(42),
    supabase.from('messages').select('id, team_id, role, content, created_at'),
    supabase.from('materials').select('*').eq('owner_id', user.id)
  ]);
  for (const result of [projectResponse, classResponse, rosterResponse, teamResponse, accessResponse, activityResponse, messageResponse, materialResponse]) {
    if (result.error) throw fail(`Supabase 자료를 불러오지 못했습니다: ${result.error.message}`, 503);
  }

  const projects = projectResponse.data || [];
  const projectIds = new Set(projects.map((item) => item.id));
  const classes = (classResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const roster = (rosterResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const teams = (teamResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const accessByTeam = new Map((accessResponse.data || []).map((item) => [item.team_id, item]));
  const messages = messageResponse.data || [];
  const activities = (activityResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const membersResponse = teams.length
    ? await supabase.from('team_members').select('*, student_roster(display_name, student_number)').in('team_id', teams.map((item) => item.id))
    : { data: [], error: null };
  if (membersResponse.error) throw fail('연구팀 명단을 불러오지 못했습니다.', 503);
  const allMembers = membersResponse.data || [];
  const classById = new Map(classes.map((item) => [item.id, item]));
  const projectById = new Map(projects.map((item) => [item.id, item]));
  const classSummaries = classes.map((item) => {
    const metadata = item.metadata || {};
    const classTeams = teams.filter((team) => team.class_id === item.id && team.status !== 'rejected');
    const classStudents = roster.filter((student) => student.class_id === item.id);
    const project = projectById.get(item.project_id);
    return {
      id: item.id, projectId: item.project_id, projectName: project?.name || '', year: project?.metadata?.year || '', term: project?.metadata?.term || '',
      name: item.name, grade: metadata.grade || '', membersAllowed: metadata.membersAllowed || 12, expectedTeams: Number(metadata.expectedTeams || 0),
      registeredTeams: classTeams.filter((team) => team.status === 'approved').length,
      pendingTeams: classTeams.filter((team) => team.status === 'pending').length,
      filledTeams: classTeams.length, studentAccounts: classStudents.length,
      registeredStudents: classStudents.filter((student) => allMembers.some((member) => member.roster_id === student.id)).length,
      unregisteredStudents: classStudents.filter((student) => !allMembers.some((member) => member.roster_id === student.id)).length,
      unassignedStudents: classStudents.filter((student) => !allMembers.some((member) => member.roster_id === student.id)).length,
      fieldCounts: classTeams.reduce((counts, team) => { const field = team.metadata?.field || '기타'; counts[field] = (counts[field] || 0) + 1; return counts; }, {})
    };
  });
  const teamCards = teams.filter((team) => team.status !== 'rejected').map((team) => {
    const metadata = team.metadata || {};
    const access = accessByTeam.get(team.id) || {};
    const classItem = classById.get(team.class_id);
    const project = projectById.get(team.project_id);
    const teamMembers = allMembers.filter((member) => member.team_id === team.id).map((member) => ({
      id: member.id, studentId: member.roster_id || null,
      name: member.student_roster?.display_name || member.display_name,
      studentNumber: member.student_roster?.student_number || member.student_number || '',
      representative: Boolean(member.representative)
    }));
    const teamMessages = messages.filter((message) => message.team_id === team.id);
    const lastQuestion = teamMessages.filter((message) => message.role === 'user').sort(byDateDesc)[0];
    const stage = metadata.stage || { current: '단계 확인 중', reason: '기록이 쌓이면 연구 단계를 확인할 수 있습니다.' };
    return {
      id: team.id, projectId: team.project_id, projectName: project?.name || '', classId: team.class_id,
      className: classItem?.name || '', expectedCapacity: metadata.expectedCapacity || classItem?.metadata?.membersAllowed || 0,
      name: team.name, field: metadata.field || '기타', researchType: normalizeResearchType(team.research_type), topic: team.topic,
      profileSetupCompleted: Boolean(metadata.profileSetupCompleted), status: team.status, demo: false,
      members: teamMembers, memberCount: teamMembers.length, stage,
      diagnostic: metadata.diagnostic || null,
      progressStatus: stage.current || '단계 확인 중', progressReason: stage.reason || '',
      roomCode: access.room_code || '', roomActive: access.active !== false,
      roomJoinCount: access.join_count || 0, roomEntries: access.room_entries || [],
      activeConversation: false, unresolved: metadata.unresolved || '', researchMemory: metadata.researchMemory || {},
      createdAt: team.created_at, questionCount: teamMessages.filter((message) => message.role === 'user').length,
      lastQuestion: lastQuestion ? { id: lastQuestion.id, content: lastQuestion.content, createdAt: lastQuestion.created_at } : null,
      lastActivity: team.updated_at, lastActivityStatus: team.updated_at ? '기록됨' : '기록 없음'
    };
  });
  const recentActivities = activities.sort(byDateDesc).map((item) => ({
    id: item.id, projectId: item.project_id, classId: item.class_id, teamId: item.team_id,
    type: item.activity_type, message: item.message, createdAt: item.created_at
  }));
  const projectData = projects.map((item) => {
    const metadata = item.metadata || {};
    return {
      id: item.id, name: item.name, year: metadata.year || '', term: metadata.term || '',
      type: item.project_type || 'course', demo: false,
      settings: metadata.settings || { questionLimit: 30, followupLimit: 5, saveHistory: true },
      classes: classSummaries.filter((classItem) => classItem.projectId === item.id).map((classItem) => ({ ...classItem, projectId: undefined, projectName: undefined, year: undefined, term: undefined }))
    };
  });
  const rosterData = roster.map((student) => {
    const project = projectById.get(student.project_id);
    const classItem = classById.get(student.class_id);
    const membership = allMembers.find((member) => member.roster_id === student.id);
    const team = membership ? teams.find((item) => item.id === membership.team_id) : null;
    return {
      id: student.id, projectId: student.project_id, projectName: project?.name || '',
      classId: student.class_id, className: classItem?.name || '', grade: classItem?.metadata?.grade || '',
      name: student.display_name, studentNumber: student.student_number, homeClassName: student.home_class_name,
      disabled: student.disabled, registrationComplete: Boolean(team), teamId: team?.id || null,
      teamName: team?.name || '', createdAt: student.created_at
    };
  });
  return {
    projects: projectData,
    classes: classSummaries,
    teams: teamCards,
    students: rosterData,
    materials: await Promise.all((materialResponse.data || []).filter((item) => ['global', 'project', 'team'].includes(item.scope)).map(async (item) => {
      const signed = item.storage_path ? await supabase.storage.from('research-files').createSignedUrl(item.storage_path, 3600) : null;
      return {
        id: item.id, projectId: item.project_id, teamId: item.team_id, scope: item.scope, access: item.access,
        aiEnabled: item.metadata?.aiEnabled !== false, materialType: item.metadata?.materialType || 'project-guide',
        name: item.name, filename: item.metadata?.filename || item.name, type: item.metadata?.type || '', size: item.metadata?.size || '',
        builtInKey: item.metadata?.builtInKey || '', downloadUrl: signed?.data?.signedUrl || '',
        createdAt: item.created_at, updatedAt: item.updated_at, projectName: projectById.get(item.project_id)?.name || '',
        teamName: teamCards.find((team) => team.id === item.team_id)?.name || ''
      };
    })),
    recentActivities,
    materialSetupWarning,
    metrics: {
      projects: projects.length, classes: classSummaries.length, teams: teamCards.length,
      pending: teamCards.filter((team) => team.status === 'pending').length,
      activeConversations: 0, questions: messages.filter((message) => message.role === 'user' && teams.some((team) => team.id === message.team_id)).length,
      attention: teamCards.filter((team) => ['지원 필요', '활동 없음', '확인 중', '단계 확인 중'].includes(team.progressStatus)).length
    },
    roster: rosterData,
    classSummaries
  };
}

function randomRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const values = new Uint8Array(6);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
}

async function teacherOwnedTeam(teamId, teacherId) {
  const { data, error } = await supabase.from('teams').select('*').eq('id', teamId).maybeSingle();
  if (error) throw fail('연구팀 정보를 불러오지 못했습니다.', 503);
  if (!data) throw fail('연구팀을 찾지 못했습니다.', 404);
  const { data: project } = await supabase.from('projects').select('owner_id').eq('id', data.project_id).maybeSingle();
  if (!project || project.owner_id !== teacherId) throw fail('담당 연구팀이 아닙니다.', 403);
  return data;
}

async function studentRoomFunction(body) {
  const { data, error } = await supabase.functions.invoke('student-room', { body });
  if (!error) return data;
  let message = error.message || '학생 입장 요청을 처리하지 못했습니다.';
  try {
    const detail = await error.context?.json();
    if (detail?.error) message = detail.error;
  } catch {}
  throw fail(message, error.context?.status || 400);
}

export async function supabaseApi(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const body = bodyOf(options);
  const url = new URL(path, window.location.origin);
  const route = url.pathname;

  if (route === '/api/auth/config' && method === 'GET') return { handled: true, data: { demoAuthEnabled: false } };
  if (route === '/api/auth/teacher-signup' && method === 'POST') {
    const { data, error } = await supabase.auth.signUp({
      email: String(body.email || '').trim().toLowerCase(),
      password: String(body.password || ''),
      options: { data: { signup_role: 'teacher', display_name: String(body.name || '').trim(), school_name: String(body.schoolName || '').trim() } }
    });
    if (error) throw fail(error.message, 400);
    return { handled: true, data: { message: data.session ? '가입 신청을 보냈습니다. 관리자 승인을 기다려 주세요.' : '확인 이메일을 보냈습니다. 이메일을 확인한 뒤 로그인해 주세요.' } };
  }
  if (route === '/api/auth/login' && method === 'POST') {
    const { error } = await supabase.auth.signInWithPassword({ email: String(body.email || '').trim().toLowerCase(), password: String(body.password || '') });
    if (error) throw fail('이메일 또는 비밀번호를 확인해 주세요.', 401);
    try {
      if (body.portal === 'teacher') sessionStorage.setItem('jitda-auth-portal', 'teacher');
      else sessionStorage.removeItem('jitda-auth-portal');
      const user = await currentProfile();
      if (body.portal === 'teacher' && user.role !== 'teacher') throw fail('교사 계정으로 등록되지 않은 계정입니다.', 403);
      if (body.portal === 'student' && user.role !== 'student') throw fail('학생 계정은 학생 입장에서 로그인해 주세요.', 403);
      return { handled: true, data: { user } };
    } catch (error) {
      await supabase.auth.signOut();
      throw error;
    }
  }
  if (route === '/api/auth/me' && method === 'GET') return { handled: true, data: { user: await currentProfile() } };
  if (route === '/api/auth/logout' && method === 'POST') {
    const { error } = await supabase.auth.signOut();
    if (error) throw fail('로그아웃하지 못했습니다.', 503);
    sessionStorage.removeItem('jitda-auth-portal');
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/dashboard' && method === 'GET') return { handled: true, data: await loadTeacherDashboard(await currentProfile()) };
  if (route === '/api/teacher/research-diagnostics' && method === 'GET') {
    const user = await currentProfile();
    const dashboard = await loadTeacherDashboard(user);
    const params = new URLSearchParams(path.split('?')[1] || '');
    const projectId = params.get('projectId') || '';
    const classId = params.get('classId') || '';
    const teamId = params.get('teamId') || '';
    const teams = dashboard.teams.filter((team) => (!projectId || team.projectId === projectId) && (!classId || team.classId === classId) && (!teamId || team.id === teamId));
    const ids = teams.map((team) => team.id);
    const [messageResult, attachmentResult] = ids.length ? await Promise.all([
      supabase.from('messages').select('id, team_id, role, content, author_id, metadata, created_at').in('team_id', ids).in('role', ['user', 'assistant']).order('created_at', { ascending: false }).limit(600),
      supabase.from('attachments').select('id, team_id, filename, created_at, extracted_text').in('team_id', ids).order('created_at', { ascending: false }).limit(200)
    ]) : [{ data: [], error: null }, { data: [], error: null }];
    if (messageResult.error) throw fail(`연구 대화를 불러오지 못했습니다: ${messageResult.error.message}`, 503);
    if (attachmentResult.error) throw fail(`연구 첨부를 불러오지 못했습니다: ${attachmentResult.error.message}`, 503);
    const byTeamMessages = new Map();
    for (const message of messageResult.data || []) {
      const group = byTeamMessages.get(message.team_id) || [];
      if (group.length < 4) group.push({ id: message.id, role: message.role, content: message.content, authorName: message.metadata?.authorName || '', createdAt: message.created_at });
      byTeamMessages.set(message.team_id, group);
    }
    const byTeamFiles = new Map();
    for (const file of attachmentResult.data || []) {
      const group = byTeamFiles.get(file.team_id) || [];
      if (group.length < 4) group.push({ id: file.id, filename: file.filename, createdAt: file.created_at, href: '' });
      byTeamFiles.set(file.team_id, group);
    }
    const enriched = teams.map((team) => {
      const stored = team.diagnostic || {};
      const messages = byTeamMessages.get(team.id) || [];
      return {
        ...team,
        diagnostic: {
          progress: stored.progress || { status: messages.length ? '기록 확인 필요' : '기록 부족', summary: messages.length ? '최근 대화가 있습니다. AI 진단 업데이트를 눌러 근거 기반 검토를 실행하세요.' : '아직 확인할 대화 기록이 없습니다.' },
          quality: stored.quality || { status: '비교 근거 부족', summary: '진단 후 같은 연구 방법 유형 안에서 비교합니다.' },
          strengths: stored.strengths || [], improvements: stored.improvements || [], difficulties: stored.difficulties || [], safety: stored.safety || [], ethics: stored.ethics || [], teacherInterventions: stored.teacherInterventions || []
        },
        evidenceMessages: messages,
        evidenceFiles: byTeamFiles.get(team.id) || []
      };
    });
    const projects = dashboard.projects.filter((project) => !projectId || project.id === projectId);
    const selectedProject = projects[0] || null;
    return { handled: true, data: {
      project: selectedProject, teams: enriched, comparison: [], comparisonNote: '진단을 실행하면 근거가 충분한 팀만 같은 연구 방법 유형끼리 비교합니다.',
      metrics: {
        totalTeams: enriched.length,
        progressing: enriched.filter((team) => team.diagnostic.progress.status === '기록상 진행').length,
        supportNeeded: enriched.filter((team) => ['지도 확인 권장', '정체 가능성 확인', '기록 부족', '기록 확인 필요'].includes(team.diagnostic.progress.status)).length,
        ethicsReview: enriched.filter((team) => team.diagnostic.ethics.length).length,
        safetyReview: enriched.filter((team) => team.diagnostic.safety.length).length,
        stalledTeams: enriched.filter((team) => team.diagnostic.progress.stalledStage).length
      }
    } };
  }
  if (route === '/api/teacher/research-diagnostics' && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    return { handled: true, data: await invokeMentorFunction({ action: 'teacher-diagnostics', ...body }, 65000) };
  }
  if (route === '/api/teacher/growth' && method === 'GET') {
    const user = await currentProfile();
    const dashboard = await loadTeacherDashboard(user);
    const teamIds = dashboard.teams.map((team) => team.id);
    const [draftResult, memberResult, messageResult, attachmentResult] = teamIds.length ? await Promise.all([
      supabase.from('growth_drafts').select('*').in('team_id', teamIds).order('updated_at', { ascending: false }),
      supabase.from('team_members').select('id, team_id, roster_id, display_name, student_number, representative').in('team_id', teamIds),
      supabase.from('messages').select('id, team_id, role, content, author_id, metadata, created_at').in('team_id', teamIds).eq('role', 'user').order('created_at', { ascending: false }).limit(1000),
      supabase.from('attachments').select('id, team_id, filename, metadata, created_at').in('team_id', teamIds).order('created_at', { ascending: false }).limit(500)
    ]) : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
    for (const result of [draftResult, memberResult, messageResult, attachmentResult]) if (result.error) throw fail(`성장 분석 자료를 불러오지 못했습니다: ${result.error.message}`, 503);
    const draftsByMember = new Map();
    for (const row of draftResult.data || []) if (!draftsByMember.has(row.member_id)) draftsByMember.set(row.member_id, {
      id: row.id, status: row.status, content: row.content || '', recordDraft: row.record_draft || '', analysis: row.metadata?.analysis || null, createdAt: row.created_at, updatedAt: row.updated_at
    });
    const rosterById = new Map((dashboard.students || []).map((student) => [student.id, student]));
    const messagesByMember = new Map();
    for (const message of messageResult.data || []) {
      const author = message.metadata?.authorMemberId;
      if (!author) continue;
      const group = messagesByMember.get(author) || [];
      group.push({ id: message.id, type: 'question', content: message.content, createdAt: message.created_at, studentName: message.metadata?.authorName || '' });
      messagesByMember.set(author, group);
    }
    const attachmentsByMember = new Map();
    for (const attachment of attachmentResult.data || []) {
      const member = (memberResult.data || []).find((row) => row.team_id === attachment.team_id && row.student_number && row.student_number === attachment.metadata?.studentNumber);
      if (!member) continue;
      const group = attachmentsByMember.get(member.id) || [];
      group.push({ id: attachment.id, type: 'attachment', filename: attachment.filename, createdAt: attachment.created_at, studentName: attachment.metadata?.studentName || '' });
      attachmentsByMember.set(member.id, group);
    }
    const teams = dashboard.teams.map((team) => ({
      ...team,
      members: (memberResult.data || []).filter((member) => member.team_id === team.id).map((member) => {
        const student = rosterById.get(member.roster_id);
        const questions = messagesByMember.get(member.id) || [];
        const timeline = [...questions, ...(attachmentsByMember.get(member.id) || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        const draft = draftsByMember.get(member.id) || null;
        return {
          id: member.id, rosterId: member.roster_id, name: student?.name || member.display_name || '학생', studentNumber: student?.studentNumber || member.student_number || '',
          representative: Boolean(member.representative), draft, questionCount: questions.length, attachmentCount: (attachmentsByMember.get(member.id) || []).length,
          recordCount: timeline.length, activityTimeline: timeline.map((item) => ({ ...item, teamId: team.id, teamName: team.name })),
          lastActive: timeline[0]?.createdAt || '', verifiedChangeCount: draft?.analysis?.changeProcess?.filter((item) => item.actualApplication && item.observedChange).length || 0
        };
      })
    }));
    return { handled: true, data: { teams } };
  }
  const growthTeamRoute = route.match(/^\/api\/teacher\/teams\/([\w-]+)\/growth$/);
  if (growthTeamRoute && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    return { handled: true, data: await invokeMentorFunction({ action: 'generate-growth', teamId: growthTeamRoute[1], memberId: body.memberId }, 65000) };
  }
  const growthDraftRoute = route.match(/^\/api\/teacher\/growth\/([\w-]+)$/);
  if (growthDraftRoute && method === 'PATCH') {
    const user = await currentProfile();
    const { data: draft, error } = await supabase.from('growth_drafts').select('*').eq('id', growthDraftRoute[1]).maybeSingle();
    if (error || !draft) throw fail('성장 분석 초안을 찾지 못했습니다.', 404);
    const { data: team } = await supabase.from('teams').select('project_id').eq('id', draft.team_id).maybeSingle();
    const { data: project } = team ? await supabase.from('projects').select('owner_id').eq('id', team.project_id).maybeSingle() : { data: null };
    if (project?.owner_id !== user.id) throw fail('담당 수업의 성장 분석만 수정할 수 있습니다.', 403);
    const update = { updated_at: new Date().toISOString(), status: 'teacher-reviewed' };
    if (body.content !== undefined) update.content = String(body.content).slice(0, 12000);
    if (body.recordDraft !== undefined) update.record_draft = String(body.recordDraft).slice(0, 5000);
    if (body.analysis !== undefined) update.metadata = { ...(draft.metadata || {}), analysis: body.analysis };
    const { error: updateError } = await supabase.from('growth_drafts').update(update).eq('id', draft.id);
    if (updateError) throw fail(`성장 분석 수정 저장 실패: ${updateError.message}`, 400);
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/research-diagnostics' && method === 'GET') {
    const user = await currentProfile();
    const dashboard = await loadTeacherDashboard(user);
    const params = new URLSearchParams(path.split('?')[1] || '');
    const projectId = String(params.get('projectId') || '');
    const classId = String(params.get('classId') || '');
    const teamId = String(params.get('teamId') || '');
    let teams = dashboard.teams.filter((team) => (!projectId || team.projectId === projectId) && (!classId || team.classId === classId) && (!teamId || team.id === teamId));
    const teamIds = teams.map((team) => team.id);
    const evidenceResponse = teamIds.length
      ? await supabase.from('messages').select('id, team_id, role, content, created_at, metadata').in('team_id', teamIds).in('role', ['user', 'assistant']).order('created_at', { ascending: false }).limit(600)
      : { data: [], error: null };
    if (evidenceResponse.error) throw fail(`연구 대화 근거를 불러오지 못했습니다: ${evidenceResponse.error.message}`, 503);
    const perTeamMessages = new Map();
    for (const message of evidenceResponse.data || []) {
      const bucket = perTeamMessages.get(message.team_id) || [];
      if (bucket.length < 4) bucket.push(message);
      perTeamMessages.set(message.team_id, bucket);
    }
    teams = teams.map((team) => {
      const messages = perTeamMessages.get(team.id) || [];
      const stage = team.stage || { current: '단계 확인 중', reason: '연구 기록이 쌓이면 단계를 확인합니다.' };
      const stored = team.diagnostic || {};
      const diagnosis = {
        progress: stored.progress || { status: messages.length ? '기록 확인 필요' : '기록 부족', summary: messages.length ? '최근 대화가 있습니다. AI 진단을 실행해 내용을 확인해 주세요.' : '이 연구팀에 분석할 대화 기록이 아직 없습니다.' },
        quality: stored.quality || { status: '비교 근거 부족', summary: '진단을 실행하면 연구 과정의 확인 근거를 표시합니다.' },
        strengths: stored.strengths || [], improvements: stored.improvements || [],
        difficulties: stored.difficulties || [], safety: stored.safety || [], ethics: stored.ethics || [],
        teacherInterventions: stored.teacherInterventions || [], generatedAt: stored.generatedAt || null
      };
      return { ...team, diagnostic: diagnosis, evidenceMessages: messages.map((item) => ({ id: item.id, role: item.role, content: item.content, authorName: item.metadata?.authorName || '', createdAt: item.created_at })), evidenceFiles: [] };
    });
    const comparison = [];
    const metrics = {
      totalTeams: teams.length,
      progressing: teams.filter((team) => team.diagnostic.progress.status === '기록상 진행').length,
      supportNeeded: teams.filter((team) => ['지도 확인 권장', '정체 가능성 확인', '기록 부족'].includes(team.diagnostic.progress.status) || team.diagnostic.difficulties.length).length,
      ethicsReview: teams.filter((team) => team.diagnostic.ethics.length).length,
      safetyReview: teams.filter((team) => team.diagnostic.safety.length).length,
      stalledTeams: teams.filter((team) => team.diagnostic.progress.stalledStage).length
    };
    return { handled: true, data: { project: dashboard.projects.find((item) => item.id === projectId) || null, teams, metrics, comparison, comparisonNote: '팀 비교는 충분한 근거를 모은 뒤 진단 업데이트에서 생성됩니다.' } };
  }
  if (route === '/api/teacher/research-diagnostics' && method === 'POST') {
    const user = await currentProfile();
    const result = await invokeMentorFunction({ action: 'teacher-diagnostics', ...body });
    return { handled: true, data: result };
  }
  if (route === '/api/teacher/growth' && method === 'GET') {
    const user = await currentProfile();
    const dashboard = await loadTeacherDashboard(user);
    const teamIds = dashboard.teams.map((team) => team.id);
    const draftsResponse = teamIds.length
      ? await supabase.from('growth_drafts').select('*').in('team_id', teamIds).order('updated_at', { ascending: false })
      : { data: [], error: null };
    if (draftsResponse.error) throw fail(`성장 분석 자료를 불러오지 못했습니다: ${draftsResponse.error.message}`, 503);
    const drafts = new Map();
    for (const row of draftsResponse.data || []) if (!drafts.has(row.member_id)) {
      drafts.set(row.member_id, { id: row.id, status: row.status, content: row.content || '', recordDraft: row.record_draft || '', analysis: row.metadata?.analysis || null, createdAt: row.created_at, updatedAt: row.updated_at });
    }
    const teamMembersResponse = teamIds.length
      ? await supabase.from('team_members').select('id, team_id, display_name, student_number, representative, roster_id').in('team_id', teamIds)
      : { data: [], error: null };
    if (teamMembersResponse.error) throw fail(`연구팀 학생 정보를 불러오지 못했습니다: ${teamMembersResponse.error.message}`, 503);
    const members = teamMembersResponse.data || [];
    const studentsById = new Map((dashboard.students || []).map((student) => [student.id, student]));
    const teams = dashboard.teams.map((team) => ({
      ...team,
      members: members.filter((member) => member.team_id === team.id).map((member) => {
        const roster = studentsById.get(member.roster_id);
        const memberDraft = drafts.get(member.id) || null;
        const timeline = (dashboard.recentActivities || []).filter((activity) => activity.teamId === team.id);
        const ownMessages = [];
        return {
          id: member.id, name: roster?.name || member.display_name || '학생', studentNumber: roster?.studentNumber || member.student_number || '',
          representative: Boolean(member.representative), draft: memberDraft,
          questionCount: ownMessages.filter((item) => item.role === 'user').length,
          attachmentCount: 0, recordCount: timeline.length, activityTimeline: timeline.map((item) => ({ id: item.id, type: item.type === 'question' ? 'question' : item.type === 'attachment' ? 'attachment' : item.type, content: item.message, createdAt: item.createdAt, teamId: team.id, teamName: team.name })),
          lastActive: timeline[0]?.createdAt || '', verifiedChangeCount: memberDraft?.analysis?.changeProcess?.filter((item) => item.actualApplication && item.observedChange).length || 0
        };
      })
    }));
    return { handled: true, data: { teams } };
  }
  const teamGrowthRoute = route.match(/^\/api\/teacher\/teams\/([\w-]+)\/growth$/);
  if (teamGrowthRoute && method === 'POST') {
    const user = await currentProfile();
    const result = await invokeMentorFunction({ action: 'generate-growth', teamId: teamGrowthRoute[1], memberId: body.memberId });
    return { handled: true, data: result };
  }
  const duplicateGrowthDraftRoute = route.match(/^\/api\/teacher\/growth\/([\w-]+)$/);
  if (duplicateGrowthDraftRoute && method === 'PATCH') {
    const user = await currentProfile();
    const { data: draft, error } = await supabase.from('growth_drafts').select('id, team_id, project_id, metadata').eq('id', duplicateGrowthDraftRoute[1]).maybeSingle();
    if (error || !draft) throw fail('성장 분석 초안을 찾지 못했습니다.', 404);
    const { data: team } = await supabase.from('teams').select('project_id').eq('id', draft.team_id).maybeSingle();
    const { data: project } = team ? await supabase.from('projects').select('owner_id').eq('id', team.project_id).maybeSingle() : { data: null };
    if (project?.owner_id !== user.id) throw fail('담당 연구팀의 초안만 수정할 수 있습니다.', 403);
    const update = { updated_at: new Date().toISOString(), status: 'teacher-reviewed' };
    if (body.content !== undefined) update.content = String(body.content).slice(0, 12000);
    if (body.recordDraft !== undefined) update.record_draft = String(body.recordDraft).slice(0, 5000);
    if (body.analysis !== undefined) update.metadata = { ...(draft.metadata || {}), analysis: body.analysis };
    const { error: updateError } = await supabase.from('growth_drafts').update(update).eq('id', draft.id);
    if (updateError) throw fail(`성장 분석 저장 실패: ${updateError.message}`, 400);
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/ai-credentials' && method === 'GET') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const { data, error } = await supabase.rpc('get_teacher_ai_setting_status');
    if (error) throw fail('AI 제공사 설정을 불러오지 못했습니다. 최신 Supabase SQL을 적용해 주세요.', 503);
    return { handled: true, data: data || { activeProvider: null, credentials: [] } };
  }
  if (route === '/api/teacher/ai-credentials' && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const provider = String(body.provider || '');
    const apiKey = String(body.apiKey || '').trim();
    if (!['gemini', 'upstage'].includes(provider)) throw fail('Gemini 또는 Upstage를 선택해 주세요.');
    if (!apiKey || apiKey.length > 500) throw fail('API 키를 확인해 주세요.');
    const { data, error } = await supabase.rpc('save_teacher_ai_credential', { target_provider: provider, target_api_key: apiKey });
    if (error) throw fail(error.message || 'API 키를 안전하게 저장하지 못했습니다.', 400);
    return { handled: true, data };
  }
  if (route === '/api/teacher/ai-credentials/provider' && method === 'PATCH') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const provider = String(body.provider || '');
    const { data, error } = await supabase.rpc('set_teacher_ai_provider', { target_provider: provider });
    if (error) throw fail(error.message || 'AI 제공사를 변경하지 못했습니다.', 400);
    return { handled: true, data };
  }
  const aiCredentialRoute = route.match(/^\/api\/teacher\/ai-credentials\/(gemini|upstage)$/);
  if (aiCredentialRoute && method === 'DELETE') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const { data, error } = await supabase.rpc('clear_teacher_ai_credential', { target_provider: aiCredentialRoute[1] });
    if (error) throw fail(error.message || 'API 키를 삭제하지 못했습니다.', 400);
    return { handled: true, data };
  }
  if (route === '/api/admin/teachers' && method === 'GET') {
    const user = await currentProfile({ platformAdmin: true });
    if (!user.isAdmin || user.role !== 'admin') throw fail('플랫폼 관리자 권한이 필요합니다.', 403);
    const { data, error } = await supabase.from('profiles').select('id, email, display_name, school_name, approval_status, disabled, created_at, updated_at').eq('role', 'teacher').order('created_at', { ascending: false });
    if (error) throw fail('교사 가입 목록을 불러오지 못했습니다.', 503);
    return { handled: true, data: { teachers: data || [] } };
  }
  const adminTeacherRoute = route.match(/^\/api\/admin\/teachers\/([\w-]+)\/approval$/);
  if (adminTeacherRoute && method === 'PATCH') {
    const user = await currentProfile({ platformAdmin: true });
    if (!user.isAdmin || user.role !== 'admin') throw fail('플랫폼 관리자 권한이 필요합니다.', 403);
    const status = String(body.status || '');
    if (!['approved', 'rejected', 'pending'].includes(status)) throw fail('올바른 가입 승인 상태를 선택해 주세요.');
    const { data: teacher, error: teacherError } = await supabase.from('profiles').select('id, role, email').eq('id', adminTeacherRoute[1]).maybeSingle();
    if (teacherError || !teacher || teacher.role !== 'teacher') throw fail('교사 가입 계정을 찾지 못했습니다.', 404);
    const { error } = await supabase.from('profiles').update({ approval_status: status, updated_at: new Date().toISOString() }).eq('id', teacher.id);
    if (error) throw fail(error.message, 400);
    await supabase.from('audit_events').insert({ actor_id: user.id, action: `teacher-${status}`, target_type: 'profile', target_legacy_id: teacher.id, detail: { email: teacher.email } });
    return { handled: true, data: { ok: true, status } };
  }
  if (route === '/api/auth/student/room-preview' && method === 'POST') {
    return { handled: true, data: await studentRoomFunction({ action: 'preview', code: body.code }) };
  }
  if (route === '/api/auth/student/room-login' && method === 'POST') {
    const { data: anonymousSession, error: signInError } = await supabase.auth.signInAnonymously();
    if (signInError || !anonymousSession.user) throw fail('익명 학생 로그인이 꺼져 있거나 사용할 수 없습니다. Supabase Authentication 설정을 확인해 주세요.', 503);
    try {
      const result = await studentRoomFunction({ action: 'bind', code: body.code, memberId: body.memberId });
      return { handled: true, data: result };
    } catch (error) {
      await supabase.auth.signOut();
      throw error;
    }
  }
  if (route === '/api/student/workspace' && method === 'GET') {
    const workspace = await studentRoomFunction({ action: 'workspace' });
    const hasCurrentTopicReview = (workspace.messages || []).some((message) => message.topicReview && message.topic === workspace.team?.topic);
    const readyForTopicReview = workspace.team?.profileSetupCompleted && !workspace.pending && workspace.team?.topic && workspace.team.topic !== '미정';
    if (readyForTopicReview && !hasCurrentTopicReview) {
      try {
        const result = await withTimeout(supabase.functions.invoke('mentor-chat', { body: { action: 'review-saved-topic' } }), 65000, 'AI 주제 검토');
        if (!result.error && result.data?.review) workspace.messages = [...(workspace.messages || []), result.data.review];
        else workspace.topicReviewPending = true;
      } catch { workspace.topicReviewPending = true; }
    }
    return { handled: true, data: workspace };
  }
  if (route === '/api/student/chat' && method === 'POST') {
    const { data, error } = await supabase.functions.invoke('mentor-chat', { body });
    if (!error) return { handled: true, data };
    let message = error.message || '질문을 처리하지 못했습니다.';
    try { const detail = await error.context?.json(); if (detail?.error) message = detail.error; } catch {}
    throw fail(message, error.context?.status || 400);
  }
  if (route === '/api/student/setup-topic' && method === 'PATCH') {
    const user = await currentProfile();
    if (user.role !== 'student') throw fail('학생 입장이 필요합니다.', 403);
    const topic = String(body.topic || '').trim();
    const researchType = String(body.researchType || '').trim();
    const allowedResearchTypes = ['실험연구', '문헌연구', '기타연구'];
    if (topic.length < 5 || topic.length > 300 || !allowedResearchTypes.includes(researchType)) throw fail('연구 주제와 유형을 확인해 주세요.');
    const { data, error } = await supabase.functions.invoke('student-room', { body: { action: 'setup-topic', topic, researchType } });
    if (error) {
      let message = error.message || '연구 정보를 저장하지 못했습니다.';
      try { const detail = await error.context?.json(); if (detail?.error) message = detail.error; } catch {}
      throw fail(message, error.context?.status || 400);
    }
    let review = null;
    let reviewPending = false;
    if (data?.reviewRequired) {
      try {
        const reviewResult = await withTimeout(supabase.functions.invoke('mentor-chat', { body: { action: 'review-saved-topic' } }), 65000, 'AI 주제 검토');
        if (reviewResult.error) reviewPending = true;
        else review = reviewResult.data?.review || null;
      } catch { reviewPending = true; }
    }
    return { handled: true, data: { ...(data || { ok: true }), review, reviewPending } };
  }
  if (route === '/api/teacher/projects' && method === 'POST') {
    const user = await currentProfile();
    if (user.role !== 'teacher') throw fail('교사 권한이 필요합니다.', 403);
    const name = String(body.name || '').trim();
    if (!name) throw fail('수업·프로젝트 이름을 입력해 주세요.');
    const questionLimit = Math.max(0, Math.min(1000, Number(body.questionLimit) || 30));
    const { data, error } = await supabase.from('projects').insert({
      owner_id: user.id, name: name.slice(0, 100), project_type: body.type === 'event' ? 'event' : 'course',
      metadata: {
        year: String(body.year || new Date().getFullYear() + '학년도').slice(0, 30),
        term: String(body.term || '1학기').slice(0, 20),
        settings: { questionLimit, followupLimit: Math.max(0, Number(body.followupLimit) || 5), saveHistory: true, autoStageAnalysis: true, teamMemory: true, stageQuestionLimits: {} }
      }
    }).select('*').single();
    if (error) throw fail(error.message, 400);
    const project = { id: data.id, name: data.name, year: data.metadata.year, term: data.metadata.term, type: data.project_type, demo: false, settings: data.metadata.settings, classes: [] };
    return { handled: true, data: { project } };
  }
  const projectRoute = route.match(/^\/api\/teacher\/projects\/([\w-]+)$/);
  if (projectRoute && method === 'DELETE') {
    const user = await withTimeout(currentProfile(), 10000, '교사 계정 확인');
    const projectId = projectRoute[1];
    const { data: project, error: projectError } = await withTimeout(
      supabase.from('projects').select('id, owner_id, name').eq('id', projectId).maybeSingle().abortSignal(AbortSignal.timeout(8000)),
      9000,
      '수업 확인'
    );
    if (projectError || !project) throw fail(`수업을 확인하지 못했습니다: ${projectError?.message || '찾을 수 없습니다.'}`, 404);
    if (project.owner_id !== user.id) throw fail('본인이 개설한 수업만 삭제할 수 있습니다.', 403);
    const checks = await Promise.all([
      supabase.from('classes').select('id').eq('project_id', projectId).limit(1),
      supabase.from('teams').select('id').eq('project_id', projectId).limit(1),
      supabase.from('student_roster').select('id').eq('project_id', projectId).limit(1),
      supabase.from('materials').select('id').eq('project_id', projectId).limit(1),
      supabase.from('growth_drafts').select('id').eq('project_id', projectId).limit(1),
      supabase.from('activities').select('id').eq('project_id', projectId).limit(1),
      supabase.from('attachments').select('id').eq('project_id', projectId).limit(1)
    ]);
    const names = ['학급', '연구팀', '학생 명단', '수업 자료', '성장 기록', '활동 기록', '첨부 파일'];
    const blocking = checks.flatMap((result, index) => result.error ? [`${names[index]} 확인 오류: ${result.error.message}`] : result.data?.length ? [names[index]] : []);
    if (blocking.length) throw fail(`연결된 ${blocking.join('·')}이 있어 삭제할 수 없습니다. 먼저 해당 자료와 하위 항목을 정리해 주세요.`, 409);
    const { data: deleted, error: deleteError } = await withTimeout(
      supabase.from('projects').delete().eq('id', projectId).eq('owner_id', user.id).select('id').maybeSingle().abortSignal(AbortSignal.timeout(8000)),
      9000,
      '수업 삭제'
    );
    if (deleteError || !deleted) throw fail(`수업 삭제 실패: ${deleteError?.message || '삭제 권한을 확인해 주세요.'}`, 400);
    return { handled: true, data: { ok: true, id: deleted.id } };
  }
  if (projectRoute && method === 'PATCH') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const projectId = projectRoute[1];
    const { data: project, error: projectError } = await supabase.from('projects').select('id, owner_id, name, project_type, metadata').eq('id', projectId).maybeSingle();
    if (projectError || !project) throw fail('수업·프로젝트를 찾지 못했습니다.', 404);
    if (project.owner_id !== user.id) throw fail('이 수업·프로젝트를 수정할 권한이 없습니다.', 403);
    const metadata = { ...(project.metadata || {}) };
    const currentSettings = { questionLimit: 30, followupLimit: 5, saveHistory: true, autoStageAnalysis: true, teamMemory: true, stageQuestionLimits: {}, ...(metadata.settings || {}) };
    const requestedSettings = {
      questionLimit: Math.max(0, Math.min(1000, Number(body.questionLimit ?? currentSettings.questionLimit) || 0)),
      followupLimit: Math.max(0, Math.min(30, Number(body.followupLimit ?? currentSettings.followupLimit) || 0)),
      inactiveDays: Math.max(1, Math.min(90, Number(body.inactiveDays ?? currentSettings.inactiveDays) || 7)),
      saveHistory: body.saveHistory === undefined ? currentSettings.saveHistory : Boolean(body.saveHistory),
      autoStageAnalysis: body.autoStageAnalysis === undefined ? currentSettings.autoStageAnalysis : Boolean(body.autoStageAnalysis),
      teamMemory: body.teamMemory === undefined ? currentSettings.teamMemory : Boolean(body.teamMemory),
      stageQuestionLimits: body.stageQuestionLimits && typeof body.stageQuestionLimits === 'object' ? body.stageQuestionLimits : currentSettings.stageQuestionLimits || {}
    };
    const allocationTotal = Object.values(requestedSettings.stageQuestionLimits).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
    if ((requestedSettings.questionLimit === 0 && allocationTotal !== 0) || (requestedSettings.questionLimit > 0 && allocationTotal !== requestedSettings.questionLimit)) throw fail('연구 단계별 질문 합계를 전체 질문 허용 횟수에 맞춰 주세요.');
    metadata.year = String(body.year ?? metadata.year ?? '').trim().slice(0, 30);
    metadata.term = String(body.term ?? metadata.term ?? '').trim().slice(0, 20);
    metadata.settings = requestedSettings;
    const name = String(body.name ?? project.name).trim().slice(0, 100);
    if (!name) throw fail('수업·프로젝트 이름을 입력해 주세요.');
    const projectType = body.type === undefined ? project.project_type : body.type === 'event' ? 'event' : 'course';
    const { error } = await supabase.from('projects').update({ name, project_type: projectType, metadata, updated_at: new Date().toISOString() }).eq('id', projectId).eq('owner_id', user.id);
    if (error) throw fail(error.message || '수업·프로젝트 설정을 저장하지 못했습니다.', 400);
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/classes' && method === 'POST') {
    const projectId = String(body.projectId || '');
    const name = String(body.name || body.className || '').trim();
    if (!projectId || !name) throw fail('수업과 학급 이름을 확인해 주세요.');
    const result = await invokeMentorFunction({ action: 'create-class', projectId, name, membersAllowed: body.membersAllowed, expectedTeams: body.expectedTeams });
    if (!result?.class?.id) throw fail('서버가 학급 생성 완료를 확인하지 못했습니다. 학급은 선택 목록에 추가하지 않았습니다.', 502);
    return { handled: true, data: result };
  }
  const classRoute = route.match(/^\/api\/teacher\/classes\/([\w-]+)$/);
  const classUnassignRoute = route.match(/^\/api\/teacher\/classes\/([\w-]+)\/unassign-all$/);
  if (classUnassignRoute && method === 'POST') {
    const user = await currentProfile();
    const classId = classUnassignRoute[1];
    const { data: classRow, error: classError } = await supabase.from('classes').select('id, project_id, name').eq('id', classId).maybeSingle();
    if (classError || !classRow) throw fail('학급을 찾지 못했습니다.', 404);
    const { data: project, error: projectError } = await supabase.from('projects').select('id, owner_id').eq('id', classRow.project_id).maybeSingle();
    if (projectError || project?.owner_id !== user.id) throw fail('이 학급의 팀원을 관리할 권한이 없습니다.', 403);
    const { data: teams, error: teamsError } = await supabase.from('teams').select('id').eq('project_id', project.id).eq('class_id', classId);
    if (teamsError) throw fail(`학급 팀 목록을 불러오지 못했습니다: ${teamsError.message}`, 503);
    const teamIds = (teams || []).map((team) => team.id);
    if (!teamIds.length) return { handled: true, data: { removed: 0 } };
    const { data: removed, error: deleteError } = await supabase.from('team_members').delete().in('team_id', teamIds).select('id');
    if (deleteError) throw fail(`팀원 배정을 해제하지 못했습니다: ${deleteError.message}`, 400);
    return { handled: true, data: { removed: removed?.length || 0, className: classRow.name } };
  }
  if (classRoute && ['PATCH', 'DELETE'].includes(method)) {
    const user = await currentProfile();
    const result = await invokeMentorFunction({ action: method === 'PATCH' ? 'update-class' : 'delete-class', classId: classRoute[1], projectId: body.projectId, ...body });
    return { handled: true, data: result };
  }
  if (route === '/api/teacher/classes' && method === 'PATCH') {
    const user = await currentProfile();
    const projectId = String(body.projectId || '');
    const classId = String(body.classId || '');
    const { data: classRow, error } = await supabase.from('classes').select('*').eq('id', classId).eq('project_id', projectId).maybeSingle();
    if (error || !classRow) throw fail('담당 학급을 찾지 못했습니다.', 404);
    const { data: project } = await supabase.from('projects').select('owner_id').eq('id', projectId).maybeSingle();
    if (project?.owner_id !== user.id) throw fail('담당 학급이 아닙니다.', 403);
    const metadata = { ...(classRow.metadata || {}) };
    if (body.expectedTeams !== undefined) metadata.expectedTeams = Math.max(0, Math.min(200, Number(body.expectedTeams) || 0));
    if (body.name !== undefined) classRow.name = String(body.name).trim().slice(0, 80);
    const { error: updateError } = await supabase.from('classes').update({ name: classRow.name, metadata, updated_at: new Date().toISOString() }).eq('id', classId);
    if (updateError) throw fail(updateError.message, 400);
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/materials' && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const encoded = String(body.data || '');
    if (!encoded || encoded.length > 2_800_000) throw fail('자료 파일은 2MB 이하로 올려 주세요.', 400);
    if (user.role !== 'teacher') {
      const data = await invokeMentorFunction({ action: 'upload-material', ...body });
      return { handled: true, data };
    }
    const filename = String(body.filename || '자료.bin').replace(/[\\/]/g, '_').slice(0, 160);
    const extension = filename.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const uploadId = crypto.randomUUID();
    const storagePath = `${user.id}/materials/${uploadId}/file.${extension}`;
    let bytes;
    try { bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)); }
    catch { throw fail('자료 파일을 읽지 못했습니다. 다시 선택해 주세요.', 400); }
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw fail('자료 파일은 2MB 이하로 올려 주세요.', 400);
    const { error: storageError } = await supabase.storage.from('research-files').upload(storagePath, new Blob([bytes], { type: String(body.mimeType || 'application/octet-stream') }), { contentType: String(body.mimeType || 'application/octet-stream'), upsert: false });
    if (storageError) throw fail(`자료 파일 업로드 실패: ${storageError.message}`, 400);
    try {
      const data = await invokeMentorFunction({ action: 'upload-material', ...body, filename, storagePath, byteSize: bytes.length, data: '' });
      return { handled: true, data };
    } catch (error) {
      await supabase.storage.from('research-files').remove([storagePath]);
      throw error;
    }
  }
  if (route === '/api/teacher/materials/bootstrap-guidance' && method === 'POST') {
    return { handled: true, data: await restoreDefaultResearchGuidance() };
  }
  const materialRoute = route.match(/^\/api\/teacher\/materials\/([\w-]+)$/);
  if (materialRoute && ['PATCH', 'DELETE'].includes(method)) {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const data = await invokeMentorFunction({ action: method === 'DELETE' ? 'delete-material' : 'update-material', materialId: materialRoute[1], ...body });
    return { handled: true, data };
  }
  if (route === '/api/teacher/students' && method === 'GET') {
    const user = await currentProfile();
    const dashboard = await loadTeacherDashboard(user);
    return { handled: true, data: { students: dashboard.students, projects: dashboard.projects.map(({ id, name, classes }) => ({ id, name, classes: classes.map((item) => ({ id: item.id, name: item.name })) })), classes: dashboard.classSummaries } };
  }
  if (route === '/api/teacher/students' && method === 'POST') {
    const user = await currentProfile();
    const projectId = String(body.projectId || '');
    const classId = String(body.classId || '');
    const name = String(body.name || '').trim().slice(0, 80);
    const studentNumber = String(body.studentNumber || '').trim().slice(0, 30);
    if (!name || !studentNumber) throw fail('학생 이름과 학번을 입력해 주세요.');
    if (!/^\d{5}$/.test(studentNumber)) throw fail('학번은 학년 1자리·반 2자리·번호 2자리를 합친 숫자 5자리로 입력해 주세요. 예: 3학년 2반 15번은 30215입니다.');
    const { data: classRow } = await supabase.from('classes').select('id, project_id').eq('id', classId).eq('project_id', projectId).maybeSingle();
    const { data: project } = await supabase.from('projects').select('owner_id').eq('id', projectId).maybeSingle();
    if (!classRow || project?.owner_id !== user.id) throw fail('담당 수업과 학급을 확인해 주세요.', 403);
    const { data: duplicate } = await supabase.from('student_roster').select('id').eq('project_id', projectId).eq('class_id', classId).eq('student_number', studentNumber).limit(1);
    if (duplicate?.length) throw fail('이 학급에 같은 학번이 이미 등록되어 있습니다.', 409);
    const { data, error } = await supabase.from('student_roster').insert({ project_id: projectId, class_id: classId, display_name: name, student_number: studentNumber, home_class_name: '', metadata: { registrationComplete: false } }).select('*').single();
    if (error) throw fail(error.message, 400);
    return { handled: true, data: { student: { id: data.id, name, studentNumber, projectId, classId, disabled: false } } };
  }
  if (route === '/api/teacher/students/bulk' && method === 'POST') {
    const user = await currentProfile();
    const inputRows = Array.isArray(body.rows) ? body.rows : String(body.text || '').split(/\r?\n/).filter((line) => line.trim()).map((line) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      return { studentNumber: parts[0]?.trim(), name: parts[1]?.trim() };
    });
    if (!inputRows.length) throw fail('등록할 학생 명단이 없습니다.');
    if (inputRows.length > 1000) throw fail('한 번에 최대 1,000명까지 등록할 수 있습니다.');
    const rows = inputRows.map((row) => ({
      projectId: String(row.projectId || row.project || body.projectId || ''),
      classId: String(row.classId || row.class || body.classId || ''),
      studentNumber: String(row.studentNumber || row.number || '').trim().slice(0, 30),
      display_name: String(row.name || row.display_name || '').trim().slice(0, 80),
      home_class_name: ''
    }));
    if (rows.some((row) => !row.studentNumber || !row.display_name || !row.projectId || !row.classId)) throw fail('학생 학번·이름·수업·학급이 모두 필요합니다. 표는 학번과 이름 순서로 입력해 주세요.');
    const malformed = rows.find((row) => !/^\d{5}$/.test(row.studentNumber));
    if (malformed) throw fail(`학번 ${malformed.studentNumber}은(는) 숫자 5자리가 아닙니다. 학년 1자리·반 2자리·번호 2자리로 구성해 주세요. 예: 3학년 2반 15번은 30215입니다.`);
    const byClass = new Map();
    for (const row of rows) {
      const key = `${row.projectId}:${row.classId}`;
      if (!byClass.has(key)) byClass.set(key, []);
      byClass.get(key).push(row);
    }
    let inserted = 0;
    for (const group of byClass.values()) {
      const projectId = group[0].projectId;
      const classId = group[0].classId;
      const { data: project } = await supabase.from('projects').select('owner_id').eq('id', projectId).maybeSingle();
      const { data: classRow } = await supabase.from('classes').select('id').eq('id', classId).eq('project_id', projectId).maybeSingle();
      if (project?.owner_id !== user.id || !classRow) throw fail('담당 수업과 학급을 확인해 주세요.', 403);
      const numbers = group.map((row) => row.studentNumber);
      if (new Set(numbers).size !== numbers.length) throw fail('명단 안에 같은 학번이 중복되어 있습니다. 중복을 확인해 주세요.', 409);
      const { data: duplicates } = await supabase.from('student_roster').select('student_number').eq('project_id', projectId).eq('class_id', classId).in('student_number', numbers);
      if (duplicates?.length) throw fail(`이미 등록된 학번이 있습니다: ${duplicates.map((item) => item.student_number).join(', ')}`, 409);
      const { error } = await supabase.from('student_roster').insert(group.map((row) => ({ project_id: projectId, class_id: classId, display_name: row.display_name, student_number: row.studentNumber, home_class_name: row.home_class_name, metadata: { registrationComplete: false } })));
      if (error) throw fail(error.message, 400);
      inserted += group.length;
    }
    return { handled: true, data: { count: inserted } };
  }
  if (route === '/api/teacher/students/bulk/preview' && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const result = await invokeMentorFunction({ action: 'preview-xlsx-roster', projectId: body.projectId, classId: body.classId, data: body.data }, 30000);
    return { handled: true, data: result };
  }
  const studentRoute = route.match(/^\/api\/teacher\/students\/([\w-]+)$/);
  if (studentRoute && method === 'PATCH') {
    const user = await currentProfile();
    const studentId = studentRoute[1];
    const { data: student, error } = await supabase.from('student_roster').select('*').eq('id', studentId).maybeSingle();
    if (error || !student) throw fail('학생 명단을 찾지 못했습니다.', 404);
    const { data: project } = await supabase.from('projects').select('owner_id').eq('id', student.project_id).maybeSingle();
    if (project?.owner_id !== user.id) throw fail('담당 학생이 아닙니다.', 403);
    const update = {};
    if (body.name !== undefined) update.display_name = String(body.name).trim().slice(0, 80);
    if (body.disabled !== undefined) update.disabled = Boolean(body.disabled);
    if (!Object.keys(update).length) throw fail('변경할 학생 정보가 없습니다.');
    update.updated_at = new Date().toISOString();
    const { error: updateError } = await supabase.from('student_roster').update(update).eq('id', studentId);
    if (updateError) throw fail(updateError.message, 400);
    return { handled: true, data: { ok: true } };
  }
  if (studentRoute && method === 'DELETE') {
    const user = await currentProfile();
    const studentId = studentRoute[1];
    const { data: student } = await supabase.from('student_roster').select('*').eq('id', studentId).maybeSingle();
    if (!student) throw fail('학생 명단을 찾지 못했습니다.', 404);
    const { data: project } = await supabase.from('projects').select('owner_id').eq('id', student.project_id).maybeSingle();
    if (project?.owner_id !== user.id) throw fail('담당 학생이 아닙니다.', 403);
    const { data: linkedMembers } = await supabase.from('team_members').select('id, team_id').eq('roster_id', studentId);
    if (linkedMembers?.length) throw fail('연구팀 배정 기록이 남아 있어 삭제할 수 없습니다. 먼저 팀에서 학생 배정을 해제해 주세요.', 409);
    const { error } = await supabase.from('student_roster').delete().eq('id', studentId);
    if (error) throw fail(error.message, 400);
    return { handled: true, data: { ok: true } };
  }
  const unassignTeamRoute = route.match(/^\/api\/teacher\/teams\/([\w-]+)\/unassign-all$/);
  if (unassignTeamRoute && method === 'POST') {
    const user = await currentProfile();
    const team = await teacherOwnedTeam(unassignTeamRoute[1], user.id);
    const { data: removed, error } = await supabase.from('team_members').delete().eq('team_id', team.id).select('id');
    if (error) throw fail(`「${team.name}」の学生割当を解除できませんでした: ${error.message}`, 400);
    return { handled: true, data: { ok: true, removed: removed?.length || 0, teamName: team.name } };
  }
  if (route === '/api/teacher/teams' && method === 'POST') {
    const user = await currentProfile();
    const projectId = String(body.projectId || '');
    const classId = String(body.classId || '');
    const name = String(body.name || '').trim().slice(0, 80);
    const rosterIds = [...new Set((body.studentIds || []).map(String))];
    if (!name) throw fail('연구팀 이름을 입력해 주세요.');
    const { data: project } = await supabase.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
    const { data: classRow } = await supabase.from('classes').select('id, project_id, metadata').eq('id', classId).eq('project_id', projectId).maybeSingle();
    if (!project || project.owner_id !== user.id || !classRow) throw fail('담당 수업과 학급을 확인해 주세요.', 403);
    const capacity = Math.max(1, Math.min(Number(classRow.metadata?.membersAllowed) || 12, Number(body.expectedCapacity) || Number(classRow.metadata?.membersAllowed) || 5));
    if (rosterIds.length > capacity) throw fail(`연구팀 정원 ${capacity}명을 넘었습니다.`);
    if (rosterIds.length) {
      const { data: selected, error } = await supabase.from('student_roster').select('id, project_id, class_id, disabled').in('id', rosterIds);
      if (error || selected.length !== rosterIds.length || selected.some((item) => item.project_id !== projectId || item.class_id !== classId || item.disabled)) throw fail('다른 학급 학생 또는 비활성 학생이 포함되어 있습니다.', 409);
      const { data: alreadyAssigned } = await supabase.from('team_members').select('roster_id').in('roster_id', rosterIds);
      if (alreadyAssigned?.length) throw fail('이미 다른 연구팀에 배정된 학생이 포함되어 있습니다.', 409);
    }
    const { data: sameName } = await supabase.from('teams').select('id').eq('project_id', projectId).eq('class_id', classId).ilike('name', name).limit(1);
    if (sameName?.length) throw fail('이 학급에 같은 이름의 연구팀이 이미 있습니다.', 409);
    const now = new Date().toISOString();
    const roomCode = randomRoomCode();
    const { data: team, error: teamError } = await supabase.from('teams').insert({ project_id: projectId, class_id: classId, name, topic: '미정', research_type: '미정', status: 'approved', metadata: { field: String(body.field || '기타'), expectedCapacity: capacity, profileSetupCompleted: false, stage: { current: '단계 확인 중', confidence: 0, reason: '대화와 연구 자료가 등록되면 연구 단계를 확인합니다.', updatedAt: now, source: 'ai' }, stageHistory: [], unresolved: '' } }).select('*').single();
    if (teamError) throw fail(teamError.message, 400);
    const { error: accessError } = await supabase.from('team_access').insert({ team_id: team.id, room_code: roomCode, active: true, code_version: 1 });
    if (accessError) { await supabase.from('teams').delete().eq('id', team.id); throw fail('연구팀 입장 코드를 만들지 못했습니다. 최신 Supabase SQL 설정을 다시 적용해 주세요.', 400); }
    if (rosterIds.length) {
      const { data: students } = await supabase.from('student_roster').select('id, display_name, student_number').in('id', rosterIds);
      const memberRows = (students || []).map((student, index) => ({ team_id: team.id, roster_id: student.id, display_name: student.display_name, student_number: student.student_number, representative: index === 0 }));
      const { error: memberError } = await supabase.from('team_members').insert(memberRows);
      if (memberError) {
        await supabase.from('teams').delete().eq('id', team.id);
        throw fail('연구팀은 생성했지만 학생 배정을 저장하지 못했습니다. 다시 시도해 주세요.', 400);
      }
    }
    await supabase.from('activities').insert({ project_id: projectId, class_id: classId, team_id: team.id, actor_id: user.id, activity_type: 'team-created', message: `${name} 연구팀 방 생성 · 입장 코드 발급` });
    return { handled: true, data: { team: { id: team.id, name, roomCode, roomActive: true } } };
  }
  if (route === '/api/teacher/teams/bulk' && method === 'POST') {
    const user = await currentProfile();
    if (!['teacher', 'admin'].includes(user.role)) throw fail('교사 권한이 필요합니다.', 403);
    const teams = Array.isArray(body.teams) ? body.teams : [];
    if (!teams.length || teams.length > 30) throw fail('한 번에 1~30개 팀을 개설할 수 있습니다.');
    const result = await invokeMentorFunction({ action: 'create-team-batch', projectId: body.projectId, classId: body.classId, teams });
    return { handled: true, data: result };
  }
  const teamRoute = route.match(/^\/api\/teacher\/teams\/([\w-]+)(?:\/(room|stage))?$/);
  if (teamRoute && method === 'PATCH' && !(teamRoute[2] === undefined && Array.isArray(body.studentIds))) {
    const user = await currentProfile();
    const team = await teacherOwnedTeam(teamRoute[1], user.id);
    const metadata = { ...(team.metadata || {}) };
    if (teamRoute[2] === 'room') {
      const { data: access, error: accessReadError } = await supabase.from('team_access').select('*').eq('team_id', team.id).maybeSingle();
      if (accessReadError || !access) throw fail('팀 입장 코드 정보를 찾지 못했습니다. 최신 Supabase SQL 설정을 확인해 주세요.', 503);
      const accessUpdate = { updated_at: new Date().toISOString() };
      if (body.active !== undefined) accessUpdate.active = Boolean(body.active);
      if (body.rotateCode) { accessUpdate.room_code = randomRoomCode(); accessUpdate.code_version = (access.code_version || 1) + 1; }
      const { error } = await supabase.from('team_access').update(accessUpdate).eq('team_id', team.id);
      if (error) throw fail(error.message, 400);
      return { handled: true, data: { roomCode: accessUpdate.room_code || access.room_code, active: accessUpdate.active ?? access.active, joins: access.join_count || 0 } };
    }
    if (teamRoute[2] === 'stage') {
      const stageHistory = [...(metadata.stageHistory || []), { from: metadata.stage?.current || '단계 확인 중', to: String(body.stage || ''), reason: String(body.reason || '').trim(), changedAt: new Date().toISOString(), changedBy: user.id }];
      metadata.stage = { ...(metadata.stage || {}), current: String(body.stage || ''), reason: String(body.reason || '').trim(), updatedAt: new Date().toISOString(), source: 'teacher' };
      metadata.stageHistory = stageHistory;
      const { error } = await supabase.from('teams').update({ metadata, updated_at: new Date().toISOString() }).eq('id', team.id);
      if (error) throw fail(error.message, 400);
      return { handled: true, data: { ok: true } };
    }
    const update = { metadata, updated_at: new Date().toISOString() };
    if (body.name !== undefined) update.name = String(body.name).trim().slice(0, 80);
    if (body.topic !== undefined) update.topic = String(body.topic).trim().slice(0, 300);
    if (body.researchType !== undefined) update.research_type = normalizeResearchType(body.researchType);
    if (body.field !== undefined) metadata.field = String(body.field).trim().slice(0, 80);
    const { error } = await supabase.from('teams').update(update).eq('id', team.id);
    if (error) throw fail(error.message, 400);
    return { handled: true, data: { ok: true } };
  }
  if (teamRoute && method === 'DELETE' && !teamRoute[2]) {
    const user = await currentProfile();
    const team = await teacherOwnedTeam(teamRoute[1], user.id);
    const [messages, attachments, drafts, materials] = await Promise.all([
      supabase.from('messages').select('id').eq('team_id', team.id).limit(1),
      supabase.from('attachments').select('id').eq('team_id', team.id).limit(1),
      supabase.from('growth_drafts').select('id').eq('team_id', team.id).limit(1),
      supabase.from('materials').select('id').eq('team_id', team.id).limit(1)
    ]);
    if (messages.data?.length || attachments.data?.length || drafts.data?.length || materials.data?.length) throw fail('연구 기록이나 팀 자료가 있어 삭제할 수 없습니다.', 409);
    const { error } = await supabase.from('teams').delete().eq('id', team.id);
    if (error) throw fail('연구 기록이 없는 팀만 삭제할 수 있습니다.', 409);
    return { handled: true, data: { ok: true } };
  }
  if (teamRoute && method === 'PATCH' && teamRoute[2] === undefined && Array.isArray(body.studentIds)) {
    const user = await currentProfile();
    const team = await teacherOwnedTeam(teamRoute[1], user.id);
    const wanted = [...new Set(body.studentIds.map(String))];
    const { data: current } = await supabase.from('team_members').select('id, roster_id').eq('team_id', team.id);
    const { data: classRow } = team.class_id ? await supabase.from('classes').select('metadata').eq('id', team.class_id).maybeSingle() : { data: null };
    const capacity = Number(team.metadata?.expectedCapacity || classRow?.metadata?.membersAllowed || 12);
    if (wanted.length > capacity) throw fail(`연구팀 정원 ${capacity}명을 넘었습니다.`);
    const { data: selected } = wanted.length ? await supabase.from('student_roster').select('id, display_name, student_number, project_id, class_id, disabled').in('id', wanted) : { data: [] };
    if ((selected || []).length !== wanted.length || selected.some((item) => item.project_id !== team.project_id || (team.class_id && item.class_id !== team.class_id) || item.disabled)) throw fail('선택 학생의 수업·학급 또는 상태를 확인해 주세요.', 409);
    const occupied = await supabase.from('team_members').select('roster_id, team_id').in('roster_id', wanted);
    if (occupied.data?.some((item) => item.team_id !== team.id)) throw fail('다른 연구팀에 이미 배정된 학생이 포함되어 있습니다.', 409);
    const oldIds = new Set((current || []).map((item) => item.roster_id).filter(Boolean));
    const keep = new Set(wanted);
    const removeIds = (current || []).filter((item) => item.roster_id && !keep.has(item.roster_id)).map((item) => item.id);
    if (removeIds.length) {
      const { error } = await supabase.from('team_members').delete().in('id', removeIds);
      if (error) throw fail(error.message, 400);
    }
    const inserts = (selected || []).filter((item) => !oldIds.has(item.id)).map((item) => ({ team_id: team.id, roster_id: item.id, display_name: item.display_name, student_number: item.student_number, representative: wanted.indexOf(item.id) === 0 }));
    if (inserts.length) {
      const { error } = await supabase.from('team_members').insert(inserts);
      if (error) throw fail(error.message, 400);
    }
    for (const row of current || []) if (row.roster_id && keep.has(row.roster_id)) await supabase.from('team_members').update({ representative: wanted.indexOf(row.roster_id) === 0 }).eq('id', row.id);
    return { handled: true, data: { ok: true } };
  }
  return { handled: false };
}
