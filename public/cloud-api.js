import { supabase } from './supabase.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const bodyOf = (options) => {
  if (!options?.body) return {};
  try { return JSON.parse(options.body); } catch { return {}; }
};
const iso = (value) => value || new Date().toISOString();
const byDateDesc = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''));

async function currentProfile() {
  const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
  if (authError || !authUser) throw fail('로그인이 필요합니다.', 401);
  const { data: profile, error } = await supabase.from('profiles')
    .select('id, role, is_admin, approval_status, display_name, school_name, disabled')
    .eq('id', authUser.id).maybeSingle();
  if (error) throw fail('계정 정보를 확인하지 못했습니다. Supabase SQL 설정을 확인해 주세요.', 503);
  if (!profile || profile.disabled) throw fail('사용할 수 없는 계정입니다.', 403);
  if (profile.role === 'teacher' && profile.approval_status !== 'approved' && !profile.is_admin) throw fail('교사 가입 신청을 보냈습니다. 관리자 승인을 기다려 주세요.', 403);
  return {
    id: profile.id,
    email: authUser.email || '',
    name: profile.display_name || authUser.email || '교사',
    schoolName: profile.school_name || '',
    role: profile.is_admin ? 'teacher' : profile.role,
    isAdmin: Boolean(profile.is_admin),
    approvalStatus: profile.approval_status || 'approved'
  };
}

async function loadTeacherDashboard(user) {
  const [projectResponse, classResponse, rosterResponse, teamResponse, activityResponse, messageResponse, materialResponse] = await Promise.all([
    supabase.from('projects').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
    supabase.from('classes').select('*').order('created_at', { ascending: false }),
    supabase.from('student_roster').select('*'),
    supabase.from('teams').select('*').order('created_at', { ascending: false }),
    supabase.from('activities').select('*').order('created_at', { ascending: false }).limit(42),
    supabase.from('messages').select('id, team_id, role, content, created_at'),
    supabase.from('materials').select('*').eq('owner_id', user.id)
  ]);
  for (const result of [projectResponse, classResponse, rosterResponse, teamResponse, activityResponse, messageResponse, materialResponse]) {
    if (result.error) throw fail(`Supabase 자료를 불러오지 못했습니다: ${result.error.message}`, 503);
  }

  const projects = projectResponse.data || [];
  const projectIds = new Set(projects.map((item) => item.id));
  const classes = (classResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const roster = (rosterResponse.data || []).filter((item) => projectIds.has(item.project_id));
  const teams = (teamResponse.data || []).filter((item) => projectIds.has(item.project_id));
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
      name: item.name, grade: metadata.grade || '', membersAllowed: metadata.membersAllowed || 12,
      registeredTeams: classTeams.filter((team) => team.status === 'approved').length,
      pendingTeams: classTeams.filter((team) => team.status === 'pending').length,
      filledTeams: classTeams.length, studentAccounts: classStudents.length,
      registeredStudents: classStudents.filter((student) => student.metadata?.registrationComplete).length,
      unregisteredStudents: classStudents.filter((student) => !student.metadata?.registrationComplete).length,
      unassignedStudents: classStudents.filter((student) => !teams.some((team) => team.id === student.metadata?.teamId)).length,
      fieldCounts: classTeams.reduce((counts, team) => { const field = team.metadata?.field || '기타'; counts[field] = (counts[field] || 0) + 1; return counts; }, {})
    };
  });
  const teamCards = teams.filter((team) => team.status !== 'rejected').map((team) => {
    const metadata = team.metadata || {};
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
      name: team.name, field: metadata.field || '기타', researchType: team.research_type || '', topic: team.topic,
      profileSetupCompleted: Boolean(metadata.profileSetupCompleted), status: team.status, demo: false,
      members: teamMembers, memberCount: teamMembers.length, stage,
      progressStatus: stage.current || '단계 확인 중', progressReason: stage.reason || '',
      roomCode: metadata.roomCode || '', roomActive: metadata.roomActive !== false,
      roomJoinCount: metadata.roomJoinCount || 0, roomEntries: metadata.roomEntries || [],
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
  return {
    projects: projectData,
    classes: classSummaries,
    teams: teamCards,
    materials: (materialResponse.data || []).map((item) => ({
      id: item.id, projectId: item.project_id, teamId: item.team_id, scope: item.scope, access: item.access,
      aiEnabled: item.metadata?.aiEnabled !== false, materialType: item.metadata?.materialType || 'project-guide',
      name: item.name, filename: item.metadata?.filename || item.name, type: item.metadata?.type || '', size: item.metadata?.size || '',
      createdAt: item.created_at, updatedAt: item.updated_at, projectName: projectById.get(item.project_id)?.name || '',
      teamName: teamCards.find((team) => team.id === item.team_id)?.name || ''
    })),
    recentActivities,
    metrics: {
      projects: projects.length, classes: classSummaries.length, teams: teamCards.length,
      pending: teamCards.filter((team) => team.status === 'pending').length,
      activeConversations: 0, questions: messages.filter((message) => message.role === 'user' && teams.some((team) => team.id === message.team_id)).length,
      attention: teamCards.filter((team) => ['지원 필요', '활동 없음', '확인 중', '단계 확인 중'].includes(team.progressStatus)).length
    }
  };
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
    return { handled: true, data: { ok: true } };
  }
  if (route === '/api/teacher/dashboard' && method === 'GET') return { handled: true, data: await loadTeacherDashboard(await currentProfile()) };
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
  if (route === '/api/teacher/classes' && method === 'POST') {
    const user = await currentProfile();
    const projectId = String(body.projectId || '');
    const { data: project, error: projectError } = await supabase.from('projects').select('id').eq('id', projectId).eq('owner_id', user.id).maybeSingle();
    if (projectError || !project) throw fail('담당 수업·프로젝트를 찾지 못했습니다.', 404);
    const name = String(body.name || body.className || '').trim();
    if (!name) throw fail('학급 이름을 입력해 주세요.');
    const { data, error } = await supabase.from('classes').insert({ project_id: project.id, name: name.slice(0, 80), metadata: { grade: String(body.grade || '').slice(0, 30), membersAllowed: Math.max(1, Number(body.membersAllowed || body.expectedTeams || 12)) } }).select('*').single();
    if (error) throw fail(error.message, 400);
    return { handled: true, data: { class: { id: data.id, name: data.name, ...data.metadata } } };
  }
  return { handled: false };
}
