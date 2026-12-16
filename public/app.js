import { checkSupabaseConnection, supabase, supabaseConfigured } from './supabase.js';
import { supabaseApi } from './cloud-api.js?v=7';
import { canCreateTeamsInScope, filterTeamsToScope, groupTeamsByProjectClass, normalizeTeamScope } from './team-scope.mjs';
import { formatMentorInline, normalizeMentorAnswerText } from './mentor-markdown.mjs?v=2';

const supabaseAppMode = supabaseConfigured && (import.meta.env.PROD || new URLSearchParams(location.search).get('legacy') !== '1');
let supabaseConnectionReady = false;
if (supabase && supabaseAppMode) {
  supabase.auth.onAuthStateChange((event) => {
    if (event !== 'PASSWORD_RECOVERY') return;
    $('#loginScreen').hidden = true;
    $('#forcePasswordScreen').hidden = false;
    $('#forcePasswordTitle').textContent = '새 비밀번호를 설정해 주세요.';
    $('.force-password-card>p').textContent = '이메일 재설정 링크가 확인되었습니다. 새 비밀번호를 입력해 주세요.';
    requestAnimationFrame(() => $('#newTeacherPassword')?.focus());
  });
}
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
let user = null;
let data = null;
let growthData = null;
let growthSelectedStudentId = '';
let growthModalPreviousOverflow = '';
let dashboardStudentRoster = null;
let growthModalPreviousScroll = { windowY: 0, mainTop: 0 };
let growthModalReturnView = '';
let growthModalPreviousSelection = null;
let studentsData = null;
let rosterPreviewState = null;
let issuedAccountInfo = null;
let processDiagnostics = null;
let processDiagnosticBusy = false;
let processDiagnosticRequestSequence = 0;
let processManagementTab = 'attention';
let processSelectedProject = '';
let processSelectedClass = '';
let processSelectedTeam = '';
const ALL_PROJECTS = '__all_projects__';
let teamDetailRequestSequence = 0;
let studentRoomCode = '';
let studentRoomOptions = null;
let rosterPreview = null;
let teacherLiveSource = null;
let teacherLivePoll = null;
let teacherLiveLastSeen = 0;
let teacherLiveLastMessageId = '';
let studentTeamSource = null;
let view = '';
let teacherSelection = { projectId: '', classId: '', teamId: '' };
let studentManagementTab = 'roster';
let rosterSort = { key: 'studentNumber', direction: 'asc' };
let teamTopicSortDirection = 'desc';
let teamRoomSortMode = 'topic';
let teamRoomSearchValue = '';
let studentOrientationActive = false;
let studentOrientationState = null;
let teamConversationPreviousOverflow = '';
let teamConversationReturnScroll = { windowY: 0, mainTop: 0 };
let teamConversationReturnView = '';
let teamConversationPreviousSelection = null;
let dashboardTeamSort = 'name';
let dashboardSelectedStage = '';
let dashboardSelectedStageTeamId = '';
let courseManagementTab = 'create';
let processSearchValue = '';
let processDiagnosisTeamId = '';
let processDiagnosisBusyTeamId = '';
let processDiagnosisError = '';
let processDiagnosisPreviousOverflow = '';
let processDiagnosisPreviousScroll = { windowY: 0, mainTop: 0 };
let teacherOrientationState = null;
let chatThreadId = crypto.randomUUID();
let pendingFiles = [];
let toastTimer;
const stages = ['연구 주제 탐색', '연구 계획 수립', '연구 수행', '결과 분석 및 해석', '보고서 작성'];
const fieldOptions = ['물리', '화학', '생명', '지구과학', '정보', '융합', '환경', '기타'];
const researchTypeOptions = ['실험연구', '문헌연구', '기타연구'];
const icons = {
  dashboard: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>',
  users: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.8a4 4 0 0 1 0 7.6m2 4.2a4 4 0 0 1 2 3.5V21"/></svg>',
  course: '<svg viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></svg>',
  material: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 5.5v16M8 7h8m-8 4h8"/></svg>',
  process: '<svg viewBox="0 0 24 24"><path d="M4 19V5m0 14h16M7 15l4-4 3 2 5-6"/><circle cx="7" cy="15" r="1"/><circle cx="11" cy="11" r="1"/><circle cx="14" cy="13" r="1"/></svg>',
  growth: '<svg viewBox="0 0 24 24"><path d="M12 20v-8m0 2c-4 0-7-2.5-7-7 4.5 0 7 2.5 7 7Zm0-3c0-4 2.5-7 7-7 0 4.5-3 7-7 7Z"/></svg>'
};
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fmt = (date) => date ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date)) : '기록 없음';

function toast(message) {
  const box = $('#toast'); box.textContent = message; box.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('visible'), 3400);
}

async function api(path, options = {}) {
  if (supabaseAppMode) {
    const cloudResult = await supabaseApi(path, options);
    if (cloudResult.handled) return cloudResult.data;
    throw new Error('이 기능은 Supabase 연결 작업 중입니다. 현재 로그인·대시보드·수업 생성부터 사용할 수 있습니다.');
  }
  const response = await fetch(path, { credentials: 'same-origin', ...options, headers: { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...options.headers } });
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const result = isJson ? await response.json() : null;
  if (response.status === 401 && path !== '/api/auth/login') signOutLocal();
  if (!response.ok) { const error = new Error(result?.error || '요청을 처리하지 못했습니다.'); error.status = response.status; error.details = result?.errors; throw error; }
  return result;
}

function signOutLocal(message = '') {
  stopTeacherLiveMonitoring();
  if (studentTeamSource) { studentTeamSource.close?.(); studentTeamSource.unsubscribe?.(); studentTeamSource = null; }
  user = null; data = null; pendingFiles = []; dashboardStudentRoster = null;
  document.body.classList.remove('student-mode');
  $('#appShell').hidden = true; $('#loginScreen').hidden = false;
  $('#forcePasswordScreen').hidden = true;
  $('#loginError').textContent = message;
}

async function refreshData() {
  data = user.role === 'teacher' ? await api('/api/teacher/dashboard') : await api('/api/student/workspace');
}

async function login(email, password, portal = 'teacher') {
  $('#loginError').textContent = ''; $('#loginSubmit').disabled = true;
  try {
    const result = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password, portal }) });
    user = result.user;
    if (user.role === 'admin') { window.location.href = supabaseAppMode ? '/admin.html?cloud=1' : '/admin.html'; return; }
    if (user.mustChangePassword) { $('#loginScreen').hidden = true; $('#forcePasswordScreen').hidden = false; return; }
    await refreshData(); openApp();
    if (data?.materialSetupWarning) toast(data.materialSetupWarning);
  } catch (error) { $('#loginError').textContent = error.message; }
  finally { $('#loginSubmit').disabled = false; }
}

function openApp() {
  if (user?.role === 'admin') { window.location.href = supabaseAppMode ? '/admin.html?cloud=1' : '/admin.html'; return; }
  if (user?.role === 'student' && data?.demoNoSave) user.noSaveDemo = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  $('#forcePasswordScreen').hidden = true;
  $('#loginScreen').hidden = true; $('#appShell').hidden = false;
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  const mainArea = $('#home');
  if (mainArea) mainArea.scrollTop = 0;
  $('#viewRoot').scrollTop = 0;
  const isStudent = user.role === 'student';
  document.body.classList.toggle('student-mode', isStudent);
  $('#profileName').textContent = user.name;
  $('#profileRole').textContent = isStudent ? (data?.class?.name || '학생 계정') : '교사 · 프로젝트 관리자';
  $('#profileAvatar').textContent = user.name.slice(0, 1);
  $('#profileAvatar').className = `avatar ${isStudent ? 'student-avatar' : 'teacher-avatar'}`;
  $('#topProfileAvatar').textContent = user.name.slice(0, 1);
  $('#rolePill').textContent = isStudent ? (data?.project?.name || '연구팀 최초 등록') : '';
  $('#rolePill').hidden = !isStudent;
  $('#roleBadge').textContent = isStudent ? '학생' : '교사';
  $('#roleBadge').className = `role-badge ${user.role}`;
  $('#connectionLight').className = 'connection-light online';
  $('#connectionLabel').textContent = supabaseAppMode ? (supabaseConnectionReady ? 'Supabase 연결됨' : 'Supabase 연결 확인 필요') : '멘토 연결됨';
  if (supabaseAppMode) $('.connection-card small').textContent = 'SUPABASE DATA';
  if (isStudent) {
    $('#sideSectionLabel').textContent = data?.registrationRequired ? '첫 로그인' : '연구팀';
    $('#sideContext').innerHTML = data?.team ? `<div class="side-team-chip"><span class="team-dot mint"></span><span>${esc(data.team.name)}</span></div>` : '<div class="side-context-note">연구팀 정보를 한 번 등록하면<br>멘토 대화로 이동합니다.</div>';
    chatThreadId = data?.team?.id ? `${data.team.id}-team-chat` : 'team-chat';
    view = data?.registrationRequired ? 'registration' : 'mentor';
  } else {
    $('#sideSectionLabel').textContent = '수업 관리';
    $('#sideContext').innerHTML = '<div class="side-context-note">학급, 등록 현황, 연구팀을<br>수업별로 관리합니다.</div>';
    view = 'dashboard';
  }
  renderNavigation(); renderView(view);
  if (!isStudent) maybeStartTeacherOrientation();
  requestAnimationFrame(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (mainArea) mainArea.scrollTop = 0;
    $('#viewRoot')?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
}

function renderNavigation() {
  if (user?.role === 'student') { $('#navMenu').innerHTML = ''; $('#navMenu').hidden = true; return; }
  $('#navMenu').hidden = false;
  const items = [['dashboard', '대시보드', icons.dashboard], ['courses', '수업 및 프로젝트', icons.course], ['students', '학생 관리', icons.users], ['process', '연구 과정 관리', icons.process], ['growth', '학생 성장 분석', icons.growth]];
  $('#navMenu').innerHTML = items.map(([id, label, svg]) => `<button class="nav-item ${view === id ? 'active' : ''}" data-view="${id}"><span class="nav-icon">${svg}</span>${label}</button>`).join('');
  $$('.nav-item').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.view)));
  if (user?.isAdmin) {
    const adminButton = document.createElement('button');
    adminButton.type = 'button';
    adminButton.className = 'nav-item nav-platform-admin';
    adminButton.innerHTML = `<span class="nav-icon">${icons.users}</span>플랫폼 관리자`;
    adminButton.addEventListener('click', () => { window.location.href = '/admin.html?cloud=1'; });
    $('#navMenu').append(adminButton);
  }
}

async function navigate(target) {
  if (user.role !== 'teacher') { toast('학생 화면에서는 연구 멘토 대화만 이용할 수 있습니다.'); return; }
  stopTeacherLiveMonitoring();
  view = target; $('#sidebar').classList.remove('open');
  try {
    await refreshData();
    if (target === 'growth') growthData = await api('/api/teacher/growth');
    if (target === 'students' || target === 'courses') {
      try { studentsData = await api('/api/teacher/students'); }
      catch (error) {
        if (target !== 'students') throw error;
        studentsData = studentsData || { students: [], projects: data.projects || [], classes: data.classes || [] };
        renderNavigation(); renderView('students');
        toast(`학생 관리 화면은 열었지만 학생 명단을 불러오지 못했습니다: ${error.message}`);
        return;
      }
    }
    if (target === 'process') processDiagnostics = await loadProcessDiagnostics();
    renderNavigation(); renderView(view);
    if (target === 'dashboard') requestAnimationFrame(() => { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); $('#home')?.scrollTo({ top: 0, left: 0, behavior: 'auto' }); });
  }
  catch (error) {
    if (target === 'students' && data?.projects) {
      studentsData = studentsData || { students: [], projects: data.projects, classes: data.classes || [] };
      try { renderNavigation(); renderView('students'); } catch {}
    }
    toast(error.message);
  }
}

function arrangeStudentRosterView() {
  const page = $('#viewRoot .page-content');
  const workflow = page?.querySelector(':scope > .roster-workflow-note');
  const tools = page?.querySelector(':scope > .management-grid');
  const sectionHeading = page?.querySelector(':scope > .section-heading');
  const table = page?.querySelector(':scope > .panel-card.roster-card');
  if (!page || !workflow || !tools || !sectionHeading || !table) return;

  const actions = document.createElement('div');
  actions.className = 'roster-table-actions';
  actions.innerHTML = '<button type="button" class="small-outline" data-roster-open="bulk">명단 가져오기</button><button type="button" class="primary-button" data-roster-open="single">학생 등록</button>';
  const exportButton = $('#exportAccounts', sectionHeading);
  if (exportButton) actions.append(exportButton);
  sectionHeading.append(actions);

  const toolsDisclosure = document.createElement('details');
  toolsDisclosure.className = 'roster-tools-disclosure';
  toolsDisclosure.id = 'rosterTools';
  const summary = document.createElement('summary');
  summary.textContent = '학생 등록 안내 및 입력 도구';
  toolsDisclosure.append(summary, workflow, tools);
  page.append(toolsDisclosure);
}

function renderView(target) {
  if (user.role === 'student') {
    if (data?.registrationRequired || !data?.team) { signOutLocal('입장할 연구팀을 찾지 못했습니다. 로그아웃 후 연구팀 코드와 팀원 이름을 다시 선택해 주세요.'); return; }
    $('#breadcrumbTitle').textContent = 'AI 연구 멘토';
    $('#breadcrumbProject').textContent = data?.project?.name || '탐구결';
    $('#viewRoot').innerHTML = renderMentor();
    $('#viewRoot #newChat')?.remove();
    const legacyTopicHeading = $('#topicSetupForm > strong');
    if (legacyTopicHeading) legacyTopicHeading.textContent = '팀 연구 정보';
    const mentorPage = $('#viewRoot .student-mentor-page');
    const profileReady = Boolean(data?.team?.profileSetupCompleted && researchTypeOptions.includes(data.team.researchType) && data.team.topic && data.team.topic !== '미정');
    if (!profileReady) {
      const form = $('#chatForm'); if (form) form.hidden = true;
      const setupForm = $('#topicSetupForm');
      if (!data?.team?.currentMemberId) {
        if (setupForm) setupForm.hidden = true;
      }
      const typeSelect = $('#topicSetupForm [name="researchType"]');
      if (typeSelect) typeSelect.innerHTML = `<option value="" disabled ${researchTypeOptions.includes(data.team.researchType) ? '' : 'selected'}>연구 유형을 골라 주세요</option>${researchTypeOptions.map((type) => `<option value="${esc(type)}" ${data.team.researchType === type ? 'selected' : ''}>${esc(type)}</option>`).join('')}`;
      const topicLabel = $('#topicSetupForm [name="topic"]')?.closest('label');
      if (topicLabel) topicLabel.firstChild.textContent = '연구 주제';
      const typeLabel = typeSelect?.closest('label');
      if (typeLabel) typeLabel.firstChild.textContent = '연구 유형';
      const topicInput = $('#topicSetupForm [name="topic"]'); if (topicInput) { topicInput.required = true; topicInput.minLength = 5; topicInput.placeholder = '예: 빛의 각도에 따른 식물 생장'; }
      const setupButton = $('button[type="submit"]', setupForm);
      if (setupButton) { setupButton.classList.add('primary-button'); setupButton.textContent = '주제 확정'; }
  if (setupForm && !$('.team-topic-requirement', setupForm)) setupForm.insertAdjacentHTML('beforeend', '<small class="team-topic-requirement">팀원 중 한 명이 주제를 확정하면 팀 전체에 반영됩니다.</small>');
    }
    const stageTrack = $('#viewRoot .stage-card');
    if (stageTrack) stageTrack.insertAdjacentHTML('beforeend', '<div class="stage-jump-panel" id="stageJumpPanel" hidden></div>');
    enhanceStudentMentorLayout();
    bindMentorTopicEditor();
    bindMentor();
    maybeStartStudentOrientation();
    return;
  }
  const titles = { dashboard: '대시보드', students: '학생 관리', courses: '수업 및 프로젝트', process: '연구 과정 관리', growth: '학생 성장 분석' };
  const breadcrumbScope = selectedScope();
  const selectedProjectName = breadcrumbScope.allProjects
    ? '전체 수업 및 프로젝트'
    : breadcrumbScope.project?.name || data.projects[0]?.name || '담당 수업';
  $('#breadcrumbTitle').textContent = titles[target];
  $('#breadcrumbProject').textContent = selectedProjectName;
  if (target === 'dashboard') {
    if (!teacherSelection.projectId) teacherSelection.projectId = ALL_PROJECTS;
    $('#viewRoot').innerHTML = renderDashboardUnified();
  } else {
    $('#viewRoot').innerHTML = ({ students: renderStudentAccounts, courses: renderCourseTabs, process: renderProcessWorkspaceRefined, growth: renderGrowthRefined })[target]();
  }
  if (target === 'students' && studentManagementTab === 'roster') arrangeStudentRosterView();
  if (target === 'students' && studentManagementTab === 'roster') mountRosterPreview();
  if (target === 'students' && studentManagementTab === 'teams' && !$('#teamDetail')) $('#viewRoot').insertAdjacentHTML('beforeend', '<div id="teamDetail" class="student-team-detail"></div>');
  removeRepresentativeLabels($('#viewRoot'));
  if (target === 'process') enhanceProcessReviewLayout();
  if (target === 'growth') enhanceGrowthDetailLayout();
  if (target === 'students' || target === 'courses') ensureTeamDeleteButtons();
  bindTeacherView(target);
  decorateActiveTeams();
}

function removeRepresentativeLabels(root) {
  if (!root) return;
  $$('.growth-member-info strong small,.team-participation-member-head strong,.student-contribution-head span', root).forEach((node) => {
    node.textContent = node.textContent.replace(/\s*[·•]\s*대표\s*$/u, '').trim();
  });
  $$('.student-growth-card-top h3 small', root).forEach((node) => {
    if (node.textContent.trim() === '대표') node.remove();
  });
}

const teacherOrientationSteps = [
  { view: 'dashboard', nav: 'dashboard', selector: '.dashboard-stage-chronology', title: '대시보드에서 전체 흐름을 살펴보세요', body: ['화면 위 필터에서 수업, 학급, 연구팀을 선택하면 관련 현황만 모아 볼 수 있습니다.', '가운데 단계 막대는 각 연구 단계에 있는 팀 수를 보여줍니다. 단계를 누르면 팀 목록이 펼쳐집니다.', '팀 이름을 누르면 핵심 정보가 열리고, 상세 기록 보기로 연구 대화도 확인할 수 있습니다.'] },
  { view: 'courses', nav: 'courses', selector: '.course-admin-tabs', title: '수업과 학급을 먼저 준비해요', body: ['수업 개설 탭에서 수업이나 프로젝트를 만들고 학급을 등록합니다.', '학급별 학생 수와 팀 구성을 정한 뒤, AI 이용 조건 탭에서 질문 횟수와 운영 기준을 설정하세요.'] },
  { view: 'students', nav: 'students', selector: '.student-admin-tabs', title: '학생 명단을 등록하고 연구팀을 편성해요', body: ['학생 등록 탭에서 명단을 한꺼번에 가져오거나 한 명씩 등록할 수 있습니다.', '연구팀 편성 탭에서 학생을 팀에 배정하고, 팀별 입장 코드를 복사해 전달하세요.'] },
  { view: 'process', nav: 'process', selector: '.process-page .analytics-tabs', title: '연구 과정을 살펴보고 필요한 지도를 찾아요', body: ['교사 확인 사항에서 안전·윤리·연구 진행 중 살펴볼 항목을 확인합니다.', '상세 내용 확인에서 AI 멘토 진단을 열어 단계별 강점과 보완점을 볼 수 있습니다.', '확인 항목의 질문·AI 답변 원문을 열어 실제 대화 내용도 직접 확인해 주세요.'] },
  { view: 'growth', nav: 'growth', selector: '.growth-roster-heading', title: '학생의 실제 성장 근거를 살펴봐요', body: ['학생별 탐구 활동에서 이름을 눌러 상세 분석을 엽니다.', '질문 횟수만으로 성장을 판단하지 말고, 실제 행동과 변화에 연결된 근거를 확인하세요.', 'AI 제안과 학생이 실제로 수행한 행동은 구분해 교사가 검토합니다.'] }
];

function closeTeacherOrientation(markSeen = true) {
  const coachmark = $('#teacherOrientationCoachmark');
  teacherOrientationState?.target?.classList.remove('teacher-orientation-target');
  $$('.nav-item.teacher-orientation-nav-target').forEach((item) => item.classList.remove('teacher-orientation-nav-target'));
  coachmark?.remove();
  if (markSeen && user?.id) localStorage.setItem(`teacher-orientation:${user.id}`, 'done');
  teacherOrientationState = null;
}

async function showTeacherOrientationStep() {
  const state = teacherOrientationState;
  if (!state) return;
  const step = teacherOrientationSteps[state.step];
  if (!step) { closeTeacherOrientation(true); return; }
  if (view !== step.view) await navigate(step.view);
  if (!teacherOrientationState || teacherOrientationState !== state) return;
  const target = $(step.selector, $('#viewRoot'));
  if (!target) {
    const next = teacherOrientationSteps.findIndex((item, index) => index > state.step && $(item.selector, $('#viewRoot')));
    if (next >= 0) { state.step = next; await showTeacherOrientationStep(); return; }
    closeTeacherOrientation(true); return;
  }
  state.target?.classList.remove('teacher-orientation-target');
  $$('.nav-item.teacher-orientation-nav-target').forEach((item) => item.classList.remove('teacher-orientation-nav-target'));
  target.classList.add('teacher-orientation-target');
  state.target = target;
  const navTarget = $(`.nav-item[data-view="${step.nav}"]`);
  navTarget?.classList.add('teacher-orientation-nav-target');
  navTarget?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  let coachmark = $('#teacherOrientationCoachmark');
  if (!coachmark) {
    coachmark = document.createElement('section');
    coachmark.id = 'teacherOrientationCoachmark';
    coachmark.className = 'teacher-orientation-coachmark';
    coachmark.setAttribute('role', 'dialog');
    coachmark.setAttribute('aria-modal', 'false');
    document.body.append(coachmark);
  }
  coachmark.innerHTML = `<span class="teacher-orientation-count">교사 화면 사용 안내 · ${state.step + 1} / ${teacherOrientationSteps.length}</span><button type="button" class="teacher-orientation-close" data-teacher-guide-close aria-label="안내 닫기">×</button><h2>${esc(step.title)}</h2><div class="teacher-orientation-copy">${step.body.map((line) => `<p>${esc(line)}</p>`).join('')}</div><div class="teacher-orientation-actions"><button type="button" class="teacher-orientation-skip" data-teacher-guide-close>건너뛰기</button><button type="button" class="teacher-orientation-next" data-teacher-guide-next>${state.step === teacherOrientationSteps.length - 1 ? '완료' : '다음'} <span>→</span></button></div>`;
  const rect = target.getBoundingClientRect();
  const width = Math.min(410, window.innerWidth - 28);
  coachmark.style.width = `${width}px`;
  coachmark.style.left = `${Math.max(14, Math.min(window.innerWidth - width - 14, rect.left + Math.max(0, (rect.width - width) / 2)))}px`;
  const estimatedHeight = 245;
  coachmark.style.top = rect.bottom + estimatedHeight + 14 < window.innerHeight ? `${rect.bottom + 12}px` : `${Math.max(12, rect.top - estimatedHeight - 12)}px`;
  $$('[data-teacher-guide-close]', coachmark).forEach((button) => button.addEventListener('click', () => closeTeacherOrientation(true)));
  $('[data-teacher-guide-next]', coachmark)?.addEventListener('click', async () => {
    if (state.step >= teacherOrientationSteps.length - 1) { closeTeacherOrientation(true); return; }
    state.step += 1;
    await showTeacherOrientationStep();
  });
}

function maybeStartTeacherOrientation() {
  if (user?.role !== 'teacher' || teacherOrientationState || localStorage.getItem(`teacher-orientation:${user.id}`) === 'done') return;
  teacherOrientationState = { step: 0, target: null };
  requestAnimationFrame(() => showTeacherOrientationStep());
}

document.addEventListener('keydown', (event) => {
  if (teacherOrientationState && event.key === 'Escape') { event.preventDefault(); closeTeacherOrientation(true); }
});

function renderScopeNav() {
  const projects = data.projects;
  const project = projects.find((item) => item.id === teacherSelection.projectId) || projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const classes = project?.classes || [];
  return `<div class="scope-navigation"><div class="scope-project-tabs">${projects.map((item) => `<button type="button" class="scope-project-tab ${item.id === project?.id ? 'selected' : ''}" data-scope-project="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>${project?.type === 'event' ? `<div class="scope-class-tabs"><button type="button" class="scope-class-tab selected" data-scope-class="${esc(classes[0]?.id || '')}">${esc(classes[0]?.name || '전체 연구팀')}</button></div>` : `<div class="scope-class-tabs"><button type="button" class="scope-class-tab ${!teacherSelection.classId ? 'selected' : ''}" data-scope-class="">전체 학급</button>${classes.map((item) => `<button type="button" class="scope-class-tab ${teacherSelection.classId === item.id ? 'selected' : ''}" data-scope-class="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>`}</div>`;
}

function renderDashboardWorkspace() {
  const project = data.projects.find((item) => item.id === teacherSelection.projectId) || data.projects[0];
  const classes = project?.classes || [];
  const classItem = teacherSelection.classId ? classes.find((item) => item.id === teacherSelection.classId) : null;
  const teams = data.teams.filter((team) => team.projectId === project?.id && (!classItem || team.classId === classItem.id));
  const questions = teams.filter((team) => team.lastQuestion).sort((a, b) => new Date(b.lastQuestion.createdAt) - new Date(a.lastQuestion.createdAt)).slice(0, 4);
  const attention = teams.filter((team) => ['지원 필요', '활동 없음', '확인 중'].includes(team.progressStatus)).slice(0, 5);
  const cards = teams.map((team) => {
    const badge = teamStatusPresentation(team);
    const statusClass = team.progressStatus === '양호' ? 'team-status-good' : team.progressStatus === '지원 필요' ? 'team-status-support' : team.progressStatus === '활동 없음' ? 'team-status-inactive' : 'team-status-check';
    return `<button class="dashboard-team-card ${statusClass}" data-dashboard-team="${esc(team.id)}"><div class="team-card-top"><span class="field-tag">${team.demo ? '예시 · ' : ''}${esc(team.field || '분야 미정')}</span><span class="state-badge ${badge[0]}">${badge[1]} ${badge[2]}</span></div><h3>${esc(team.name)}</h3><p class="team-card-topic">${esc(team.topic || '주제 미정')}</p><div class="team-card-meta"><span>설정 / 실제 인원 <strong>${team.expectedCapacity || '—'} / ${team.members.length}</strong></span><span>현재 단계 <strong>${esc(team.stage.current)}</strong></span></div><div class="team-stage-mini">${stages.map((stage, index) => `<i class="${stageIndex(team.stage.current) >= index ? 'filled' : ''}" title="${esc(stage)}"></i>`).join('')}</div><p class="team-status-reason"><strong>상태 근거</strong> ${esc(team.progressReason || '기록이 부족해 확인 중입니다.')}</p><small class="team-last-activity">최근 활동 · ${fmt(team.lastActivity)}</small><span class="team-card-open">상세 페이지 열기 →</span></button>`;
  }).join('');
  const activities = data.recentActivities.filter((item) => teams.some((team) => team.id === item.teamId)).slice(0, 5);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>대시보드</h1><p>수업과 학급을 선택하면 해당 범위의 연구팀만 표시됩니다.</p></div></div><div class="dashboard-metrics"><article><span>전체 수업 / 프로젝트</span><strong>${data.metrics.projects}<small>개</small></strong><small class="metric-foot">담당 수업 및 행사</small></article><article><span>선택 범위 연구팀</span><strong>${teams.length}<small>팀</small></strong><small class="metric-foot">${esc(project?.name || '')} · ${esc(classItem?.name || '전체 학급')}</small></article><article class="metric-attention"><span>확인 필요</span><strong>${attention.length}<small>팀</small></strong><small class="metric-foot">기록 기반 지도 참고</small></article><article><span>현재 대화 중</span><strong>${teams.filter((team) => team.activeConversation).length}<small>팀</small></strong><small class="metric-foot">읽기 전용 실시간 확인 가능</small></article></div><div class="dashboard-filter-bar"><label>수업 / 프로젝트<select id="dashboardProjectSelect">${data.projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>${project?.type === 'event' ? `<span class="selected-class-label">${esc(classes[0]?.name || '연구팀 전체')}</span>` : `<label>학급<select id="dashboardClassSelect"><option value="">전체 학급</option>${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === classItem?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>`}<span class="filter-result-count">${project?.type === 'event' ? '연구팀 전체' : `${classItem?.name || '전체 학급'} · ${teams.length}팀`}</span></div><div class="dashboard-overview-row"><div><span class="card-kicker">${project?.type === 'event' ? 'EVENT TEAMS' : 'CLASS RESEARCH TEAMS'}</span><h2>${esc(project?.name || '')}${classItem ? ` · ${esc(classItem.name)}` : ''}</h2><p>${classItem ? `${classItem.studentAccounts}명 계정 · ${classItem.unassignedStudents}명 미배정 · 목표 ${classItem.expectedTeams}팀` : '활동 없음은 기록 부재를 뜻하며 실제 연구를 하지 않았다고 단정하지 않습니다.'}</p></div><span class="state-badge state-unknown">질문 수는 연구 역량 점수가 아닙니다</span></div><div class="dashboard-team-grid">${cards || '<div class="empty-state">선택 범위에 연구팀이 없습니다. 수업 및 프로젝트에서 팀을 편성해 주세요.</div>'}</div><div class="dashboard-side-columns"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT QUESTIONS</span><h2>최근 주요 질문</h2></div><button class="filter-button" data-go="process">연구 과정 →</button></div><div class="activity-list">${questions.map((team) => `<button class="recent-question" data-question-team="${esc(team.id)}"><strong>${team.lastQuestion.demo ? '예시 · ' : ''}${esc(team.lastQuestion.authorName || '학생')} · ${esc(team.name)}</strong><span>${esc(team.lastQuestion.content)}</span><small>${fmt(team.lastQuestion.createdAt)}</small></button>`).join('') || '<p class="empty-state">선택 범위에 저장된 질문이 없습니다.</p>'}</div></article><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">LATEST ACTIVITY</span><h2>최근 활동 및 단계 변경</h2></div></div><div class="activity-list">${activities.map((activity) => `<div class="activity-item"><span class="activity-dot"></span><span><strong>${activity.demo ? '예시 · ' : ''}${esc(activity.message)}</strong><small>${fmt(activity.createdAt)}</small></span></div>`).join('') || '<p class="empty-state">선택 범위의 활동 기록이 없습니다.</p>'}</div></article></div><div id="teamDetail"></div></section>`;
}

function renderDashboardUnified() {
  const scope = selectedScope();
  const teams = filterTeamsBySelection(data.teams);
  const project = scope.project;
  const classItem = scope.selectedClass;
  const label = scope.allProjects ? '전체 수업 및 프로젝트' : `${project?.name || ''}${classItem ? ` · ${classItem.name}` : ' · 모든 학급'}`;
  const attention = teams.filter((team) => ['지원 필요', '활동 없음', '확인 중'].includes(team.progressStatus));
  const active = teams.filter((team) => team.activeConversation);
  const insightCharts = renderDashboardInsights(teams, dashboardSelectedStage, dashboardSelectedStageTeamId);
  const sortedTeams = [...teams].sort((a, b) => {
    const compareText = (left, right) => String(left || '').localeCompare(String(right || ''), 'ko-KR', { numeric: true, sensitivity: 'base' });
    if (dashboardTeamSort === 'name') return compareText(a.name, b.name);
    if (dashboardTeamSort === 'field') {
      const fields = ['화학', '생명과학', '생명', '물리', '지구과학', '수학', '정보', '융합', '기타'];
      const fieldRank = (value) => { const field = String(value || '기타'); const index = fields.findIndex((item) => field.includes(item)); return index < 0 ? fields.length : index; };
      return fieldRank(a.field) - fieldRank(b.field) || compareText(a.field, b.field) || compareText(a.name, b.name);
    }
    if (dashboardTeamSort === 'attention') {
      const rank = (team) => team.progressStatus === '지원 필요' ? 0 : team.progressStatus === '확인 중' ? 1 : team.progressStatus === '활동 없음' ? 2 : 3;
      return rank(a) - rank(b) || compareText(a.projectName, b.projectName) || compareText(a.name, b.name);
    }
    return 0;
  });
  const cards = sortedTeams.map((team) => {
    const badge = teamStatusPresentation(team);
    const statusClass = team.progressStatus === '양호' ? 'team-status-good' : team.progressStatus === '지원 필요' ? 'team-status-support' : team.progressStatus === '활동 없음' ? 'team-status-inactive' : 'team-status-check';
    const progressReason = team.progressReason || '기록이 부족해 확인 중입니다.';
    const memberLine = (team.members || []).map((member) => `${member.studentNumber ? `${member.studentNumber} ` : ''}${member.name}`).join(' · ');
    const hasConfirmedTopic = Boolean(team.profileSetupCompleted && team.topic && team.topic !== '미정');
    return `<button class="dashboard-team-card ${statusClass}" data-dashboard-team="${esc(team.id)}"><div class="team-card-top"><span class="field-tag">${team.demo ? '예시 · ' : ''}${esc(team.projectName)} · ${esc(team.field || '분야 미정')}</span><span class="state-badge ${badge[0]}">${badge[1]} ${badge[2]}</span></div><h3>${esc(team.name)}</h3><p class="team-card-topic ${hasConfirmedTopic ? '' : 'team-topic-not-set'}">${esc(teamTopicLabel(team))}</p><div class="dashboard-team-members" aria-label="팀원 학번과 이름">${memberLine ? esc(memberLine) : '팀원 미배정'} <span>· ${team.members.length}명</span></div><div class="dashboard-current-stage"><span>현재 연구 단계</span><strong>${esc(team.stage.current || '단계 확인 중')}</strong></div>${team.progressStatus === '지원 필요' ? `<div class="team-status-reason support-reason"><span class="support-reason-mark" aria-hidden="true">!</span><span><strong>확인 필요 이유</strong><small>${esc(progressReason)}</small></span></div>` : `<p class="team-status-reason"><strong>${team.progressStatus === '양호' ? '진행 메모' : '기록 안내'}</strong> ${esc(progressReason)}</p>`}<small class="team-last-activity">최근 활동 · ${fmt(team.lastActivity)}</small><span class="team-card-open">연구 기록 보기 →</span></button>`;
  }).join('');
  const recentQuestions = teams.filter((team) => team.lastQuestion).sort((a, b) => new Date(b.lastQuestion.createdAt) - new Date(a.lastQuestion.createdAt)).slice(0, 5);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>대시보드</h1><p>수업·학급·연구팀 범위를 바꾸면 모든 현황이 함께 갱신됩니다.</p></div></div>${renderUnifiedAnalyticsSelectors('dashboard', data.teams)}<div class="dashboard-metrics"><article><span>선택 범위 연구팀</span><strong>${teams.length}<small>팀</small></strong><small class="metric-foot">${esc(label)}</small></article><article class="metric-attention"><span>확인 필요</span><strong>${attention.length}<small>팀</small></strong><small class="metric-foot">개별 지도 기록 참고</small></article><article><span>현재 연구 대화 중</span><strong>${active.length}<small>팀</small></strong><small class="metric-foot">저장된 상태 기준</small></article><article><span>선택 범위 학생</span><strong>${teams.reduce((sum, team) => sum + team.members.length, 0)}<small>명</small></strong><small class="metric-foot">연구팀 배정 기준</small></article></div>${insightCharts}<div class="dashboard-overview-row"><div><span class="card-kicker">SELECTED RESEARCH TEAMS</span><h2>${esc(label)}</h2><p>카드를 선택하면 해당 팀의 실제 연구 과정과 대화 기록을 엽니다.</p></div><div class="dashboard-team-tools"><label for="dashboardTeamSort">정렬 기준</label><select id="dashboardTeamSort"><option value="name" ${dashboardTeamSort === 'name' ? 'selected' : ''}>연구팀 이름순</option><option value="field" ${dashboardTeamSort === 'field' ? 'selected' : ''}>연구 주제·분야순</option><option value="attention" ${dashboardTeamSort === 'attention' ? 'selected' : ''}>확인 필요 우선</option></select><span class="student-count-pill">${teams.length}팀</span></div></div><div class="dashboard-team-grid">${cards || '<p class="empty-state">선택한 범위에 표시할 연구팀이 없습니다.</p>'}</div><div class="dashboard-side-stack"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT QUESTIONS</span><h2>최근 팀 질문</h2></div><button class="filter-button" data-go="process">연구 과정 →</button></div><div class="activity-list">${recentQuestions.map((team) => `<button class="recent-question" data-question-team="${esc(team.id)}"><strong>${esc(team.projectName)} · ${esc(team.name)} · ${esc(team.lastQuestion.authorName || '학생')}</strong><span>${esc(team.lastQuestion.content)}</span><small>${esc(team.className || '연구팀 전체')} · ${fmt(team.lastQuestion.createdAt)}</small></button>`).join('') || '<p class="empty-state">저장된 학생 연구 질문 기록이 없습니다.</p>'}</div></article></div></section>`;
}

function renderDashboardInsights(teams, selectedStage = '', selectedTeamId = '') {
  const isNotStarted = (team) => !team.profileSetupCompleted && !team.questionCount && !team.attachmentCount && team.lastActivityStatus === '기록 없음';
  const stageTeams = stages.map((stage) => ({ stage, teams: teams.filter((team) => !isNotStarted(team) && team.stage?.current === stage) }));
  const notStartedTeams = teams.filter(isNotStarted);
  const needsStageReviewTeams = teams.filter((team) => !isNotStarted(team) && !stages.includes(team.stage?.current));
  const stageReviewOptions = [{ stage: '탐구 시작 전', key: '__not_started', teams: notStartedTeams }, { stage: '단계 확인 필요', key: '__stage_review', teams: needsStageReviewTeams }];
  const stageReviewOptionsWithTotal = [{ stage: '전체 연구팀', key: '__all_teams', teams }, ...stageReviewOptions];
  const allTimelineStages = [...stageTeams, ...stageReviewOptionsWithTotal];
  const selectedGroup = allTimelineStages.find((item) => (item.key || item.stage) === selectedStage);
  const visibleTeams = selectedGroup?.teams || [];
  const selectedTeam = visibleTeams.find((team) => team.id === selectedTeamId);
  const rosterMembers = selectedTeam ? (dashboardStudentRoster?.students || []).filter((student) => student.teamId === selectedTeam.id && !student.disabled) : [];
  const selectedTeamMembers = selectedTeam ? (selectedTeam.members || []).map((member) => ({ ...member, studentNumber: member.studentNumber || rosterMembers.find((student) => student.id === member.studentId)?.studentNumber || '' })) : [];
  const selectedTeamMemberCount = selectedTeam ? Math.max(selectedTeam.memberCount || 0, selectedTeam.members?.length || 0, rosterMembers.length) : 0;
  const memberButtons = selectedTeamMembers.length ? selectedTeamMembers.map((member) => `<button type="button" class="dashboard-stage-member-link" data-dashboard-growth-student="${esc(selectedTeam.id)}::${esc(member.id)}" aria-label="${esc(member.name)} 학생 성장 분석 보기">${esc([member.studentNumber, member.name].filter(Boolean).join(' '))}</button>`).join('') : '<span class="dashboard-stage-no-members">등록된 팀원 정보가 없습니다.</span>';
  const stageAssignment = selectedTeam && selectedStage === '__stage_review' ? `<form class="dashboard-stage-assignment" data-dashboard-stage-assignment="${esc(selectedTeam.id)}"><div><strong>교사가 연구 단계 배정</strong><p>팀 기록과 위의 판단 근거를 확인한 뒤 단계를 선택하고, 배정 이유를 남겨 주세요.</p></div><label>확인한 연구 단계<select name="stage" required><option value="" selected disabled>연구 단계를 선택해 주세요</option>${stages.map((stage) => `<option value="${esc(stage)}">${esc(stage)}</option>`).join('')}</select></label><label>배정 근거<textarea name="reason" rows="3" maxlength="500" required placeholder="예: 연구 계획과 변인 설정이 기록에서 확인되어 ‘연구 계획 수립’ 단계로 배정합니다."></textarea></label><button type="submit" class="primary-button">연구 단계 저장</button></form>` : '';
  const selectedTeamBox = selectedTeam ? `<article class="dashboard-stage-team-detail"><div class="dashboard-stage-detail-top"><div><span>${esc(selectedTeam.projectName || '')} · ${esc(selectedTeam.className || '')}</span><h4>${esc(selectedTeam.name)}</h4><p>${esc(teamTopicLabel(selectedTeam))}</p></div><button type="button" class="dashboard-stage-close" data-dashboard-stage-clear-team aria-label="팀 정보 닫기">닫기</button></div><div class="dashboard-stage-detail-facts"><span><strong>${esc(selectedTeam.field || '분야 미정')}</strong>연구 분야</span><span class="dashboard-stage-member-fact"><strong>${selectedTeamMemberCount}명</strong><div class="dashboard-stage-member-list">${memberButtons}</div><em>팀원 · 학생을 누르면 성장 분석으로 이동</em></span><span><strong>${esc(selectedTeam.progressStatus || '확인 중')}</strong>진행 상태</span><span><strong>${fmt(selectedTeam.lastActivity)}</strong>최근 기록</span></div><p class="dashboard-stage-detail-reason">${esc(selectedTeam.progressReason || selectedTeam.stage?.reason || '기록을 확인해 연구 단계를 살펴봅니다.')}</p>${stageAssignment}<button type="button" class="primary-button" data-dashboard-stage-open-record="${esc(selectedTeam.id)}">상세 기록 보기</button></article>` : '';
  const stagePanel = selectedStage ? `<section class="dashboard-stage-selection"><div class="dashboard-stage-selection-heading"><div><h3>${esc(selectedGroup?.stage || selectedStage)}</h3><p>${visibleTeams.length}개 연구팀 · 팀을 선택하면 아래에 요약이 표시됩니다.</p></div><button type="button" class="dashboard-stage-clear" data-dashboard-stage-clear>닫기</button></div><div class="dashboard-stage-team-list">${visibleTeams.map((team) => `<button type="button" class="dashboard-stage-team-button ${team.id === selectedTeamId ? 'selected' : ''}" data-dashboard-stage-team="${esc(team.id)}"><span>${esc(team.name)}</span><small>${esc(team.className || '')} · ${esc(team.field || '분야 미정')}</small><i aria-hidden="true">${team.id === selectedTeamId ? '선택됨' : '보기'}</i></button>`).join('') || '<p class="dashboard-stage-empty">이 분류에 해당하는 연구팀이 없습니다.</p>'}</div>${selectedTeamBox}</section>` : '';
  const palette = ['#2463a8', '#007f78', '#6546a6', '#a85b13', '#ad4059'];
  const maxStageTeams = Math.max(0, ...stageTeams.map((item) => item.teams.length));
  return `<section class="dashboard-stage-chronology" aria-label="연구 단계별 팀 현황"><header class="dashboard-stage-heading"><div><h2>연구 단계별 팀 현황</h2><p>단계별 팀 수와 진행 비중을 확인하세요. 미시작·단계 확인 필요 팀은 오른쪽에서 확인할 수 있습니다.</p></div></header><div class="dashboard-stage-board"><div class="dashboard-stage-timeline" role="group" aria-label="연구 단계와 팀 수">${stageTeams.map((item, index) => { const strength = maxStageTeams ? item.teams.length / maxStageTeams : 0; return `<button type="button" class="dashboard-stage-step ${selectedStage === item.stage ? 'selected' : ''} ${item.teams.length ? '' : 'is-empty'}" data-dashboard-stage="${esc(item.stage)}" aria-pressed="${selectedStage === item.stage}" style="--step-accent:${palette[index]};--stage-density:${strength.toFixed(3)};--stage-density-percent:${Math.round(strength * 100)}%"><span class="dashboard-stage-step-label">${esc(item.stage)}</span><strong class="dashboard-stage-step-count">${item.teams.length}<small>팀</small></strong><span class="dashboard-stage-density-fill" role="img" aria-label="${esc(item.stage)} 팀 수 ${item.teams.length}팀, 최대 단계 대비 ${Math.round(strength * 100)}%"><i></i></span></button>`; }).join('')}</div><aside class="dashboard-stage-status-groups" aria-label="전체·시작 전·확인이 필요한 팀">${stageReviewOptionsWithTotal.map((item) => `<button type="button" class="dashboard-stage-status-chip ${selectedStage === item.key ? 'selected' : ''} ${item.key === '__not_started' ? 'is-not-started' : item.key === '__stage_review' ? 'is-review-needed' : 'is-total'}" data-dashboard-stage="${item.key}" aria-pressed="${selectedStage === item.key}"><span class="dashboard-stage-status-dot"></span><span>${item.stage}</span><strong>${item.teams.length}<small>팀</small></strong></button>`).join('')}</aside></div>${stagePanel}</section>`;
}

function renderGrowthVisuals(teams) {
  const students = teams.flatMap((team) => team.members.map((member) => ({ ...member, teamId: team.id, teamName: team.name, projectName: team.projectName, demo: team.demo })));
  const topStudents = [...students].sort((a, b) => (b.questionCount || 0) - (a.questionCount || 0) || String(a.studentNumber || '').localeCompare(String(b.studentNumber || ''), 'ko-KR', { numeric: true })).slice(0, 8);
  const maxQuestions = Math.max(1, ...topStudents.map((student) => student.questionCount || 0));
  const teamData = new Map((data.teams || []).map((team) => [team.id, team]));
  const stageData = stages.map((stage) => ({ stage, teams: teams.filter((team) => (teamData.get(team.id)?.stage?.current || '단계 확인 중') === stage) }));
  const nonEmpty = stageData.filter((item) => item.teams.length);
  const palette = ['#155eef', '#57a8ff', '#ffd83d', '#8d8cf4', '#72d7ea'];
  const stageTotal = nonEmpty.reduce((sum, item) => sum + item.teams.length, 0);
  let position = 0;
  const gradient = nonEmpty.map((item, index) => { const end = position + item.teams.length / Math.max(1, stageTotal) * 100; const slice = `${palette[index % palette.length]} ${position}% ${end}%`; position = end; return slice; }).join(', ') || '#e8edf2 0 100%';
  const stageLegend = nonEmpty.map((item, index) => `<button type="button" data-growth-open-team="${esc(item.teams[0].id)}"><i style="--stage-color:${palette[index % palette.length]}"></i><span>${esc(item.stage)}</span><strong>${item.teams.length}</strong></button>`).join('') || '<p class="growth-empty-chart">연구팀 진행 기록이 없습니다.</p>';
  const activity = teams.flatMap((team) => (team.members || []).flatMap((member) => (member.activityTimeline || []).map((item) => ({ ...item, teamId: team.id, teamName: team.name, studentName: member.name, demo: team.demo })))).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 10);
  const bars = topStudents.map((student) => { const question = (student.activityTimeline || []).find((item) => item.type === 'question'); return `<button type="button" class="growth-participation-row" data-growth-open-team="${esc(student.teamId)}" ${question ? `data-growth-message="${esc(question.id)}"` : ''} title="${esc(student.teamName)} · 관련 연구 기록 열기"><span>${esc(student.name)}${student.studentNumber ? ` · ${esc(student.studentNumber)}` : ''}${student.demo ? ' · 예시' : ''}</span><i><b style="width:${student.questionCount ? Math.max(5, student.questionCount / maxQuestions * 100) : 0}%"></b></i><strong>${student.questionCount || 0}</strong></button>`; }).join('');
  const timeline = activity.map((item) => `<button type="button" class="growth-timeline-item" data-growth-open-team="${esc(item.teamId)}" ${item.type !== 'attachment' ? `data-growth-message="${esc(item.id)}"` : ''}><i></i><div><strong>${esc(item.studentName)} · ${esc(item.type === 'attachment' ? '자료 제출' : item.role === 'assistant' ? 'AI 피드백' : '연구 질문')}${item.demo ? ' · 예시 기록' : ''}</strong><small>${esc(item.content || item.filename || '')}</small><time>${esc(item.teamName)} · ${fmt(item.createdAt)}</time></div></button>`).join('');
  return `<section class="growth-insight-grid"><article class="dashboard-insight-card"><header><div><span class="card-kicker">STUDENT ACTIVITY · SAVED RECORDS</span><h3>학생별 연구 대화 기록</h3><p>선택 범위에 저장된 질문 수입니다. 예시 팀은 표시하며, 질문 수는 역량·기여도 평가가 아닙니다.</p></div></header><div class="growth-participation-list">${bars || '<p class="growth-empty-chart">선택 범위에 저장된 학생 질문이 없습니다.</p>'}</div></article><article class="dashboard-insight-card"><header><div><span class="card-kicker">RESEARCH PROCESS</span><h3>현재 연구 단계</h3><p>선택 범위에 표시 중인 팀들의 현재 단계 분포입니다.</p></div></header><div class="stage-distribution"><div class="stage-donut" role="img" aria-label="선택 연구팀 ${stageTotal}개의 단계별 분포" style="--stage-donut:conic-gradient(${gradient})"><span>연구팀<strong>${stageTotal}</strong></span></div><div class="stage-legend">${stageLegend}</div></div></article><article class="dashboard-insight-card growth-timeline-panel"><header><div><span class="card-kicker">RESEARCH TIMELINE</span><h3>최근 학생 탐구 기록</h3><p>선택 범위의 저장된 학생 질문·AI 피드백·자료 제출 기록입니다.</p></div></header><div class="growth-timeline">${timeline || '<p class="growth-empty-chart">선택 범위에 학생 질문과 제출 자료 기록이 없습니다.</p>'}</div></article></section>`;
}

function ensureTeamDeleteButtons() {
  for (const team of data?.teams || []) {
    const card = $(`[data-copy-room="${CSS.escape(team.id)}"]`)?.closest('.team-room-card');
    if (!card) continue;
    if ($('[data-delete-team]', card)) continue;
    const heading = $('.team-room-card-heading', card);
    if (!heading) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'team-room-delete-x';
    button.dataset.deleteTeam = team.id;
    const teamName = team.name || $('.team-room-identity h3', card)?.textContent.trim() || '연구팀';
    button.setAttribute('aria-label', `${teamName} 연구팀 삭제`);
    button.title = `${teamName} 연구팀 삭제`;
    button.textContent = '×';
    heading.append(button);
  }
}

function bindTeamDeleteActions() {
  const root = $('#viewRoot');
  if (!root || root.dataset.teamDeleteActionsBound) return;
  root.dataset.teamDeleteActionsBound = 'true';
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete-team]');
    if (!button || !root.contains(button)) return;
    const returnView = view;
    const team = data.teams.find((item) => item.id === button.dataset.deleteTeam);
    if (!team) return;
    $('#teamDeleteDialog')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'teamDeleteDialog';
    overlay.className = 'student-roster-action-overlay';
    overlay.innerHTML = `<div class="student-roster-action-backdrop" data-team-delete-cancel></div><section class="student-roster-action-dialog" role="dialog" aria-modal="true" aria-labelledby="teamDeleteTitle"><header><div><span>연구팀 편성 관리</span><h2 id="teamDeleteTitle">연구팀 삭제</h2></div><button type="button" class="student-roster-action-close" data-team-delete-cancel aria-label="닫기">×</button></header><p>‘${esc(team.name)}’ 팀을 삭제할까요? 연구 대화·첨부 자료·성장 분석 기록 또는 팀 전용 자료가 있는 팀은 삭제할 수 없습니다.</p><div class="student-roster-action-student"><strong>${esc(team.projectName || '')} · ${esc(team.className || '')}</strong><span>삭제해도 학생 명단은 남고, 팀원은 미배정 상태가 됩니다.</span></div><footer><button type="button" class="student-roster-action-cancel" data-team-delete-cancel>취소</button><button type="button" class="student-roster-action-confirm is-danger" data-team-delete-confirm>연구팀 삭제</button></footer></section>`;
    document.body.append(overlay);
    const close = () => overlay.remove();
    $$('[data-team-delete-cancel]', overlay).forEach((control) => control.addEventListener('click', close));
    overlay.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape') close(); });
    $('[data-team-delete-confirm]', overlay)?.addEventListener('click', async (confirmEvent) => {
      const confirmButton = confirmEvent.currentTarget;
      confirmButton.disabled = true;
      try {
        await api(`/api/teacher/teams/${encodeURIComponent(team.id)}`, { method: 'DELETE' });
        close();
        await refreshData();
        if (returnView === 'students') studentsData = await api('/api/teacher/students');
        renderView(returnView);
        toast('연구팀을 삭제하고 팀원을 미배정 상태로 변경했습니다.');
      } catch (error) {
        confirmButton.disabled = false;
        toast(error.message || '연구팀을 삭제하지 못했습니다.');
      }
    });
  });
}

function decorateActiveTeams() {
  ensureTeamDeleteButtons();
  for (const team of data?.teams || []) {
    if (!team.activeConversation) continue;
    const treeButton = $(`[data-tree-team="${CSS.escape(team.id)}"]`);
    if (treeButton && !$('.live-tree-badge', treeButton)) { const badge = document.createElement('em'); badge.className = 'live-tree-badge'; badge.textContent = '대화 중'; treeButton.append(badge); }
    const roomButton = $(`[data-copy-room="${CSS.escape(team.id)}"]`);
    const card = roomButton?.closest('.team-room-card');
    if (card && !$('.live-tree-badge', card)) { const badge = document.createElement('em'); badge.className = 'live-tree-badge team-room-live-badge'; badge.textContent = '학생 대화 중'; $('.team-room-card-heading', card)?.append(badge); }
  }
  const activeMetric = $('.dashboard-metrics article:last-child');
  if (view === 'dashboard' && activeMetric && data.metrics.activeConversations) {
    const note = document.createElement('small'); note.className = 'metric-foot live-count-note'; note.textContent = `${data.metrics.activeConversations}팀 현재 AI와 대화 중`;
    activeMetric.append(note);
  }
}

function renderRegistration() {
  return `<section class="registration-page"><div class="registration-card"><span class="eyebrow"><span class="eyebrow-dot"></span> TEAM ROOM CONNECTION</span><h1>연구팀 방에 입장해 주세요</h1><p class="registration-intro">교사가 알려준 팀 코드를 입력하고 본인 이름을 선택하면 멘토 대화창이 열립니다.</p><form id="registrationForm" class="stack-form"><label>연구팀 방 입장 코드<input name="code" required maxlength="16" placeholder="예: SOIL-27KQ" autocomplete="off"></label><button class="primary-button">팀원 목록 확인 <span>→</span></button><div id="registrationNotice" class="registration-notice"></div></form></div><div class="registration-side"><span class="side-number">TEAM ROOM</span><h2>코드와 이름으로<br>간편하게 입장해요.</h2><p>학생 인증은 입장 코드와 이름 선택으로 이뤄집니다. 코드를 전달받은 사람은 팀원 이름을 볼 수 있으므로 교사와 함께 안전하게 관리해 주세요.</p></div></section>`;
}

function renderApprovalWait() {
  return `<section class="pending-approval"><div class="pending-icon">◷</div><span class="eyebrow">TEAM REGISTRATION</span><h1>담당 교사의 확인을 기다리고 있어요</h1><p>${esc(data.team.name)} 팀 등록 내용이 접수됐습니다.</p><div class="pending-reason">${esc(data.team.statusReason || '학급별 중복 등록 또는 팀 수 확인이 필요합니다.')}</div><small>승인되면 다시 로그인할 필요 없이 멘토 대화가 열립니다.</small><button class="outline-button" id="refreshApproval">승인 상태 새로고침</button></section>`;
}

function stageIndex(current) { return stages.indexOf(current); }
function teamTopicLabel(team) {
  const hasTopic = team?.topic && !['미정', '주제 미정'].includes(team.topic);
  const hasType = team?.researchType && !['미정', '연구 유형 미정'].includes(team.researchType);
  return hasTopic && (team.profileSetupCompleted || hasType)
    ? team.topic
    : '팀원 중 한 명이 확정하면 주제가 표시됩니다.';
}
function stageQuestionQuota(stage) {
  const limit = Math.max(0, Number(data?.project?.settings?.stageQuestionLimits?.[stage]) || 0);
  const used = (data?.messages || []).filter((message) => message.role === 'user' && !message.contextGate && !message.isFollowup && (message.quotaStage === stage || (!message.quotaStage && (message.stageKeys || []).includes(stage)))).length;
  const remaining = limit > 0 ? Math.max(0, limit - used) : null;
  return { limit, used, remaining };
}

function renderStudentStageQuota(stage) {
  const { limit, used, remaining } = stageQuestionQuota(stage);
  return `<span>배정 ${limit > 0 ? limit : '무제한'} · 사용 ${used}</span><span>잔여 ${remaining === null ? '무제한' : remaining}</span>`;
}

function refreshStudentStageQuotaLabels() {
  if (!document.body.classList.contains('student-mode')) return;
  $$('.student-stage-step-row').forEach((row) => {
    const stage = $('[data-stage-jump]', row)?.dataset.stageJump;
    const label = $('.student-stage-quota', row);
    if (stage && label) label.innerHTML = renderStudentStageQuota(stage);
  });
}

function bindStudentStageJumps() {
  $$('[data-stage-jump]').forEach((button) => {
    if (button.dataset.stageJumpBound === 'true') return;
    button.dataset.stageJumpBound = 'true';
    button.addEventListener('click', () => jumpToStage(button.dataset.stageJump));
  });
}
function renderStageTrack(stage) {
  const current = stage?.current || '단계 확인 중'; const idx = stageIndex(current);
  if (document.body.classList.contains('student-mode')) return `<section class="stage-card student-stage-card"><div class="student-stage-heading"><span>연구 진행 단계</span><strong>${esc(current)}</strong></div><div class="stage-track student-stage-track-vertical">${stages.map((item, index) => `<div class="student-stage-step-row"><button type="button" class="stage-node ${idx >= 0 && index < idx ? 'done' : ''} ${index === idx ? 'active' : ''}" data-stage-jump="${esc(item)}" aria-label="${esc(item)} 단계 대화 열기"><span>${idx >= 0 && index < idx ? '✓' : index + 1}</span><small>${esc(item)}</small></button><small class="student-stage-quota">${renderStudentStageQuota(item)}</small>${index < stages.length - 1 ? `<i class="stage-link ${idx > index ? 'filled' : ''}"></i>` : ''}</div>`).join('')}</div></section>`;
  return `<div class="stage-card"><div class="stage-card-top"><div><span class="progress-label">AI가 대화와 연구 자료에서 판단한 현재 단계 · 단계를 누르면 관련 과거 대화로 이동</span><strong class="step-title">${esc(current)}</strong></div><span class="confidence-pill ${idx < 0 ? 'uncertain' : ''}">${idx < 0 ? '근거 확인 중' : `신뢰도 ${Math.round((stage.confidence || 0) * 100)}%`}</span></div><div class="stage-track">${stages.map((item, index) => `<button type="button" class="stage-node ${idx >= 0 && index < idx ? 'done' : ''} ${index === idx ? 'active' : ''}" data-stage-jump="${esc(item)}" aria-label="${esc(item)} 단계 대화 열기"><span>${idx >= 0 && index < idx ? '✓' : index + 1}</span><small>${item}</small></button>${index < stages.length - 1 ? `<i class="stage-link ${idx > index ? 'filled' : ''}"></i>` : ''}`).join('')}</div><div class="stage-foot"><span>이전 단계: ${idx > 0 ? esc(stages[idx - 1]) : '—'}</span><span>다음 단계: ${idx >= 0 && idx < stages.length - 1 ? esc(stages[idx + 1]) : idx === stages.length - 1 ? '연구 마무리' : '활동 기록 후 판단'}</span></div>${stage?.reason ? `<p class="stage-reason"><span>AI 판단 근거</span>${esc(stage.reason)}${stage.source === 'teacher' ? '<em>교사가 수정한 단계</em>' : ''}</p>` : ''}</div>`;
}

function jumpToStage(stage) {
  const related = data.messages.filter((message) => (message.stageKeys || (message.stage?.current ? [message.stage.current] : [])).includes(stage));
  if (!related.length) { toast(`「${stage}」단계에 연결된 대화 기록이 아직 없습니다.`); return; }
  if (document.body.classList.contains('student-mode')) {
    const relatedUserMessages = related.filter((message) => message.role === 'user');
    const target = relatedUserMessages[0] || related[0];
    requestAnimationFrame(() => {
      const node = $(`[data-message-id="${CSS.escape(target.id)}"]`, $('#conversation'));
      if (!node) { toast(`「${stage}」단계의 대화가 현재 화면에 없습니다.`); return; }
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      node.classList.add('stage-jump-highlight');
      setTimeout(() => node.classList.remove('stage-jump-highlight'), 1800);
    });
    return;
  }
  const grouped = new Map();
  for (const message of related) { const id = message.conversationId || 'default'; if (!grouped.has(id)) grouped.set(id, []); grouped.get(id).push(message); }
  const panel = $('#stageJumpPanel'); if (!panel) return;
  panel.hidden = false;
  panel.innerHTML = `<div class="stage-jump-heading"><strong>${esc(stage)} 단계의 실제 대화</strong><span>${related.length}개 질문·답변 · 연구 단계는 변경되지 않습니다.</span><button type="button" id="closeStageJump" aria-label="닫기">×</button></div><div class="stage-session-list">${[...grouped.entries()].map(([threadId, items], index) => { const first = items[0]; const last = items.at(-1); return `<button type="button" class="stage-session-link" data-stage-session="${esc(threadId)}" data-first-message="${esc(first.id)}"><span>${index === 0 ? '이 단계 첫 대화' : index === grouped.size - 1 ? '이 단계 최근 대화' : `이 단계 대화 ${index + 1}`}</span><strong>${esc(first.role === 'user' ? first.content : last.content).slice(0, 120)}</strong><small>${fmt(first.createdAt)}${first.id !== last.id ? ` → ${fmt(last.createdAt)}` : ''} · ${items.length}개 메시지</small></button>`; }).join('')}</div>`;
  $('#closeStageJump').addEventListener('click', () => { panel.hidden = true; });
  $$('[data-stage-session]', panel).forEach((button) => button.addEventListener('click', () => {
    chatThreadId = button.dataset.stageSession; renderView('mentor');
    requestAnimationFrame(() => { const node = $(`[data-message-id="${CSS.escape(button.dataset.firstMessage)}"]`, $('#conversation')); node?.scrollIntoView({ behavior: 'smooth', block: 'center' }); node?.classList.add('stage-jump-highlight'); setTimeout(() => node?.classList.remove('stage-jump-highlight'), 1800); });
  }));
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function formatMentorAnswer(content) {
  const lines = normalizeMentorAnswerText(content).split('\n');
  const blocks = [];
  let paragraph = [];
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(`<p>${paragraph.map((line) => formatMentorInline(line)).join('<br>')}</p>`);
    paragraph = [];
  };
  const inline = formatMentorInline;
  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    if (!line.trim()) { flushParagraph(); index += 1; continue; }
    const fence = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fence) {
      flushParagraph();
      const code = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      blocks.push(`<pre><code${fence[1] ? ` data-language="${esc(fence[1])}"` : ''}>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      flushParagraph();
      const parseCells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
      const headers = parseCells(line);
      index += 2;
      const rows = [];
      while (index < lines.length && /^\s*\|.*\|\s*$/.test(lines[index])) rows.push(parseCells(lines[index++]));
      blocks.push(`<div class="mentor-table-wrap"><table><thead><tr>${headers.map((cell) => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${headers.map((_, cell) => `<td>${inline(row[cell] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    const heading = line.match(/^\s*(#{1,3})\s+(.+)$/);
    if (heading) { flushParagraph(); blocks.push(`<h${Math.min(heading[1].length + 2, 4)}>${inline(heading[2])}</h${Math.min(heading[1].length + 2, 4)}>`); index += 1; continue; }
    const quote = line.match(/^\s*>\s?(.+)$/);
    if (quote) { flushParagraph(); blocks.push(`<blockquote>${inline(quote[1])}</blockquote>`); index += 1; continue; }
    const listMatch = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      flushParagraph();
      const ordered = /^\s*\d+[.)]/.test(line);
      const items = [];
      while (index < lines.length) {
        const match = lines[index].match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
        if (!match || /^\s*\d+[.)]/.test(lines[index]) !== ordered) break;
        items.push(`<li>${inline(match[1])}</li>`); index += 1;
      }
      blocks.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    paragraph.push(line.trim());
    index += 1;
  }
  flushParagraph();
  return `<div class="mentor-answer-content">${blocks.join('')}</div>`;
}

function mentorFollowupStage(message) {
  const linkedQuestion = message.replyToMessageId ? data?.messages?.find((item) => item.id === message.replyToMessageId) : null;
  const stagesForMessage = message.stageKeys || (message.stage?.current ? [message.stage.current] : []);
  return stagesForMessage[0] || linkedQuestion?.quotaStage || linkedQuestion?.stageKeys?.[0] || data?.team?.stage?.current || '';
}

function mentorFollowupSuggestions(message) {
  const stage = mentorFollowupStage(message);
  const reply = String(message.content || '');
  const topic = data?.team?.topic && data.team.topic !== '미정' ? `‘${data.team.topic}’ 탐구에서` : '우리 연구에서';
  if (stage === '연구 주제 탐색') {
    return [
      [`${topic} 이 궁금증을 검증 가능한 연구 질문으로 좁히려면 어떻게 바꾸면 좋을까요?`, '연구 질문 좁히기'],
      [`${topic} 관찰할 대상과 범위를 정할 때 무엇을 먼저 고려해야 할까요?`, '관찰 범위 정하기']
    ];
  }
  if (stage === '연구 계획 수립') {
    return [
      ['이 계획에서 독립·종속·통제 변인을 각각 어떻게 정하면 좋을까요?', '변인 구체화하기'],
      ['이 방법을 적용하기 전에 측정 기준과 반복 횟수에서 무엇을 점검해야 할까요?', '측정 계획 점검하기']
    ];
  }
  if (stage === '연구 수행') {
    return [
      ['측정값이 예상과 다를 때 어떤 조건과 기록을 먼저 확인하면 좋을까요?', '측정 결과 점검하기'],
      ['반복 측정 자료를 비교하기 쉽게 기록표를 어떻게 구성하면 좋을까요?', '자료 기록 방법']
    ];
  }
  if (stage === '결과 분석 및 해석') {
    return [
      ['이 결과를 뒷받침하는 자료와 아직 확인되지 않은 점을 어떻게 구분할까요?', '결과와 근거 연결'],
      ['예상과 다른 결과가 나왔다면 어떤 다른 설명을 검토할 수 있을까요?', '다른 해석 살펴보기']
    ];
  }
  if (stage === '보고서 작성') {
    return [
      ['이 결론을 자료가 뒷받침하는 범위 안에서 어떻게 표현하면 좋을까요?', '결론 표현 다듬기'],
      ['연구 방법의 한계와 후속 탐구 방향을 어떤 근거로 정리할까요?', '한계와 후속 탐구']
    ];
  }
  if (/변인|통제/.test(reply)) return [['이 변인을 실제로 측정하거나 일정하게 유지하려면 어떻게 할까요?', '변인 측정 방법'], ['변인 조건이 달라졌을 때 결과 해석에 어떤 영향이 있을까요?', '변인 영향 확인']];
  if (/자료|측정|기록/.test(reply)) return [['자료를 어떤 표나 기준으로 정리하면 비교하기 쉬울까요?', '자료 정리 방법'], ['측정 기록에서 빠진 조건이 있는지 어떻게 확인할까요?', '기록 조건 점검']];
  if (/안전|윤리|출처/.test(reply)) return [['이 연구를 진행하기 전에 교사와 먼저 확인할 조건은 무엇인가요?', '사전 확인 항목'], ['관련 자료나 출처를 연구 기록에 어떻게 남기면 좋을까요?', '근거 기록 방법']];
  return [['이 방법을 우리 연구에 적용하려면 어떤 조건부터 확인해야 할까요?', '적용 조건 확인'], ['다음 탐구에서 관찰하거나 비교할 점을 어떻게 정하면 좋을까요?', '다음 탐구 정하기']];
}

function mentorFollowupPrompt(message, question) {
  const topic = String(data?.team?.topic || '').trim();
  const context = topic && topic !== '미정' ? `우리 팀의 연구 주제는 「${topic}」이고, 앞서 공유한 연구 내용에 이어 묻습니다.` : '앞서 공유한 우리 팀의 연구 내용에 이어 묻습니다.';
  return `${context} ${question}`;
}

function scienceFairOptionPrompts(message) {
  if (!message?.scienceFairOptions) return [];
  if (message.scienceFairOptions === 'select') return (message.scienceFairReferences || []).slice(0, 4).map((reference, index) => [
    `목록에서 ${index + 1}번으로 제시한 「${reference.title}」 작품을 선택합니다. 이 작품의 확인된 연구 접근을 바탕으로 저희 주제의 새로운 연구 질문과 일반고에서 가능한 발전 방향을 설명해 주세요.`,
    `${index + 1}. ${reference.title}`,
    reference.title
  ]);
  if (message.scienceFairOptions === 'develop') return [
    ['이 작품들의 연구 수준과 접근을 참고해 새로운 연구 질문 방향을 더 구체적으로 제안해 주세요. 그대로 재현하지 않고, 저희 주제만의 차별점을 만들고 싶어요.', '새 연구 질문 방향 자세히 보기'],
    ['이 출품작들의 접근에서 배울 점을 참고해 전분 필름 주제를 일반 고등학교의 재료와 환경에서 수행 가능한 정도로 발전시켜 주세요.', '일반고 수준 발전 방향 자세히 보기']
  ];
  return [
    ['네, 전국과학전람회 출품작 중 우리 팀의 연구 주제와 관련된 작품을 찾아 3~4개 소개해 주세요.', '관련 출품작 참고하기', ''],
    ['아니요, 출품작 검색은 하지 않고 현재 주제로 새로운 연구 질문을 구체화해 보고 싶어요.', '현재 주제로 계속 탐색하기', '']
  ];
}

function enhanceStudentMentorLayout() {
  const page = $('#viewRoot .student-mentor-page');
  if (!page || page.dataset.redesigned === 'true') return;
  page.dataset.redesigned = 'true';
  const team = data.team;
  const currentMember = team.members?.find((member) => member.id === team.currentMemberId);
  const heading = $('.student-mentor-heading', page);
  if (heading) {
    heading.innerHTML = `<div class="mentor-brand-lockup"><img src="/assets/robot-scientist.png" alt="탐구결 로봇 과학자"><div><span>탐구결 AI 연구 멘토</span><strong>${esc(data.project.name)}</strong><small>${esc(team.name)} · ${esc(currentMember?.name || team.currentMemberName || user.name)}${currentMember?.studentNumber ? ` · ${esc(currentMember.studentNumber)}` : ''}</small></div></div><div class="mentor-session-status"><span class="mentor-autosave"><i aria-hidden="true"></i>대화 자동 저장</span></div>`;
    heading.setAttribute('aria-label', 'AI 연구 멘토와 현재 연구팀');
    const logout = $('#topProfileButton');
    if (logout) $('.mentor-session-status', heading)?.append(logout);
  }
  const topicValue = $('.mentor-topic-value', page);
  if (topicValue) {
    const ready = Boolean(team.profileSetupCompleted && team.topic && team.topic !== '미정');
    topicValue.textContent = ready ? team.topic : '팀원 중 한 명이 연구 주제를 확정하면 여기에 표시됩니다.';
    topicValue.classList.toggle('is-unset', !ready);
  }
  const topicType = $('.mentor-topic-type', page);
  if (topicType) topicType.textContent = team.researchType || '유형 미정';
  const category = $('.mentor-topic-category strong', page);
  if (category) category.textContent = team.field || '분류 확인 중';
  const welcome = $('.chat-welcome-line', page);
  if (welcome) {
    const noSaveDemo = Boolean(data.demoNoSave || user.noSaveDemo);
    welcome.innerHTML = `<span class="chat-mentor-avatar"><img src="/assets/robot-scientist.png" alt=""></span><span class="chat-context-copy"><strong>탐구결 AI 멘토</strong><small><span>${noSaveDemo ? '파동 연구소 시연 대화입니다. 이 팀 대화는 종료 후 저장되지 않습니다.' : '이 대화는 팀원과 공유되며 자동 저장됩니다.'}</span><span class="chat-privacy-warning">개인정보나 연락처 등 민감한 정보는 입력하지 마세요.</span></small></span><div class="chat-display-tools"><button type="button" class="chat-font-control" data-chat-font="down" aria-label="대화 글씨 축소" title="글씨 축소">A−</button><button type="button" class="chat-font-control" data-chat-font="up" aria-label="대화 글씨 확대" title="글씨 확대">A＋</button>${noSaveDemo ? '' : '<button type="button" class="chat-save-button" data-chat-save aria-label="대화 내용을 파일로 저장" title="대화를 파일로 저장"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5v10m-4-4 4 4 4-4M3.5 13v3.5h13V13"/></svg></button>'}</div><span class="save-indicator"><i aria-hidden="true"></i>${noSaveDemo ? '시연 모드 · 저장 안 됨' : '기록 저장됨'}</span>`;
  }
  const input = $('#chatInput', page);
  if (input) { input.rows = 3; input.placeholder = '학생이 공유한 연구 내용과 자료를 바탕으로 탐구 방법을 점검하고 개선 방향을 제안합니다.'; }
  const composerNote = $('.composer-note', page);
  if (composerNote) composerNote.textContent = '파일 첨부 · Enter는 줄바꿈 · Ctrl+Enter로 전송';
  const form = $('#chatForm', page);
  const textarea = $('#chatInput', page);
  const attachment = $('.attach-control', page);
  const send = $('#sendButton', page);
  const count = $('#charCount', page);
  const tools = $('.composer-tools', page);
  const sendGroup = $('.send-group', page);
  if (form && textarea && attachment && send && !$('.chat-input-row', form)) {
    const row = document.createElement('div');
    row.className = 'chat-input-row';
    const actions = document.createElement('div');
    actions.className = 'chat-input-actions';
    row.append(textarea, actions);
    attachment.title = '파일 첨부';
    attachment.setAttribute('aria-label', '파일 첨부');
    actions.append(attachment, send);
    form.insertBefore(row, form.firstChild);
    if (count && tools && sendGroup) {
      tools.append(count);
      sendGroup.remove();
    }
  }
  const conversation = $('#conversation', page);
  if (conversation) {
    conversation.setAttribute('aria-label', `${team.name} 학생 질문과 AI 멘토 답변`);
    const fontStorageKey = `mentor-chat-font:${team.id}`;
    const storedSize = Number(localStorage.getItem(fontStorageKey));
    conversation.style.setProperty('--mentor-conversation-font-size', `${storedSize >= 14 && storedSize <= 22 ? storedSize : 16}px`);
    requestAnimationFrame(() => { conversation.scrollTop = 0; });
  }
  $$('[data-chat-font]', page).forEach((button) => button.addEventListener('click', () => {
    if (!conversation) return;
    const current = Number.parseFloat(getComputedStyle(conversation).getPropertyValue('--mentor-conversation-font-size')) || 16;
    const next = Math.max(14, Math.min(22, current + (button.dataset.chatFont === 'up' ? 1 : -1)));
    conversation.style.setProperty('--mentor-conversation-font-size', `${next}px`);
    localStorage.setItem(`mentor-chat-font:${team.id}`, String(next));
  }));
  $('[data-chat-save]', page)?.addEventListener('click', () => downloadStudentConversation(team));
}

function downloadStudentConversation(team) {
  const messages = (data?.messages || []).filter((message) => message.role === 'user' || message.authorId === 'mentor-coach');
  if (!messages.length) { toast('저장할 대화가 아직 없습니다.'); return; }
  const lines = [
    `탐구결 AI 연구 멘토 대화 기록`,
    `수업: ${data.project?.name || ''}`,
    `연구팀: ${team.name || ''}`,
    `연구 주제: ${team.topic && team.topic !== '미정' ? team.topic : '미정'}`,
    `저장한 날짜: ${new Date().toLocaleString('ko-KR')}`,
    '',
    ...messages.flatMap((message) => {
      const speaker = message.role === 'user' ? `${message.authorName || '학생'} · 학생 질문` : '탐구결 AI 멘토';
      const timestamp = message.createdAt ? new Date(message.createdAt).toLocaleString('ko-KR') : '';
      const attachments = (message.attachments || []).map((file) => `첨부 자료: ${file.filename}`).join('\n');
      return [`[${timestamp}] ${speaker}`, String(message.content || ''), attachments, ''].filter((line) => line !== undefined);
    })
  ].join('\n');
  const safeName = String(team.name || '연구팀').replace(/[\\/:*?"<>|]/g, '_');
  const file = new Blob(['\ufeff', lines], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = `${safeName}-AI멘토-대화기록.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  toast('현재 팀 대화 내용을 텍스트 파일로 저장했습니다.');
}

function closeStudentOrientation(markSeen = true) {
  const coachmark = $('#studentOrientationCoachmark');
  const target = studentOrientationState?.target;
  target?.classList.remove('student-orientation-target');
  coachmark?.remove();
  studentOrientationActive = false;
  studentOrientationState = null;
  if (markSeen && user?.teamId && user?.memberId && !user.noSaveDemo) localStorage.setItem(`student-orientation:${user.teamId}:${user.memberId}`, 'done');
}

function renderStudentOrientationStep() {
  const state = studentOrientationState;
  if (!state) return;
  const { step } = state;
  const team = data?.team;
  const followupLimit = Math.max(0, Number(data?.project?.settings?.followupLimit ?? 5));
  const canSetProfile = Boolean(team?.currentMemberId);
  const steps = [
    { title: canSetProfile ? '먼저 연구 주제를 입력해 주세요' : '팀원이 연구 주제를 입력해요', body: '팀원 중 한 명이 팀에서 정한 주제를 위 입력란에 적어주세요.\n주제는 연구 주제 탐색 단계에서 언제든 수정할 수 있습니다.' },
    { title: '연구 유형도 선택해 주세요', body: '연구 유형 선택 칸에서 실험연구·문헌연구·기타연구 중 팀 연구에 맞는 유형을 골라주세요.\n팀원 중 한 명이 주제와 유형을 확정하면 팀 전체에 반영됩니다.' },
    { title: '연구 내용과 궁금한 점을 공유해요', body: '진행한 연구나 자료를 채팅창에 공유해 주세요.\nAI 멘토가 연구 방법을 점검하고 다음 방향을 제안합니다.\n연구를 대신 수행하지는 않아요.', placement: 'above' },
    { title: '질문 사용량을 확인해요', body: `새로운 연구 질문은 단계별 배정 횟수에서 차감됩니다.\nAI가 확인 질문을 했을 때 그 질문에 답하는 내용은 꼬리질문으로 보고, 단계별·전체 질문 횟수에서 차감하지 않습니다.\n이런 꼬리질문은 한 대화 흐름에서 최대 ${followupLimit > 0 ? `${followupLimit}회` : '무제한'}까지 이어갈 수 있습니다.\n각 연구 단계를 누르면 그 단계에서 나눈 대화로 이동할 수 있어요.` }
  ];
  const current = steps[step];
  const setupForm = $('#topicSetupForm');
  const chatForm = $('#chatForm');
  if (step === 1 && setupForm?.hidden) {
    setupForm.hidden = false;
    const cancel = $('[data-topic-edit-cancel]', setupForm);
    if (cancel) cancel.hidden = false;
  }
  const target = step === 0
    ? (!setupForm?.hidden ? $('.topic-editor-topic', setupForm) : $('.mentor-topic-line'))
    : step === 1
      ? (!setupForm?.hidden ? $('.topic-editor-type', setupForm) : ($('[data-topic-edit-toggle]') || $('.mentor-topic-line')))
      : step === 2
      ? (!chatForm?.hidden ? $('#chatInput') : $('.mentor-chat-panel'))
      : $('.student-stage-card');
  if (!target) { closeStudentOrientation(false); return; }
  state.target?.classList.remove('student-orientation-target');
  target.classList.add('student-orientation-target');
  state.target = target;
  const coachmark = $('#studentOrientationCoachmark') || document.createElement('section');
  coachmark.id = 'studentOrientationCoachmark';
  coachmark.className = 'student-orientation-coachmark';
  coachmark.setAttribute('role', 'dialog');
  coachmark.setAttribute('aria-modal', 'false');
  coachmark.setAttribute('aria-labelledby', 'studentOrientationTitle');
  coachmark.innerHTML = `<div class="student-orientation-count">처음 이용 안내 · ${step + 1} / ${steps.length}</div><button type="button" class="student-orientation-close" data-orientation-close aria-label="안내 닫기">×</button><h2 id="studentOrientationTitle">${esc(current.title)}</h2><div class="student-orientation-body">${current.body.split('\n').map((line) => `<p>${esc(line)}</p>`).join('')}</div><div class="student-orientation-actions"><button type="button" class="student-orientation-skip" data-orientation-close>건너뛰기</button><button type="button" class="student-orientation-next" data-orientation-next>${step === steps.length - 1 ? '시작하기' : '다음'} <span aria-hidden="true">→</span></button></div>`;
  if (!coachmark.isConnected) document.body.append(coachmark);
  const rect = target.getBoundingClientRect();
  const width = Math.min(440, window.innerWidth - 28);
  coachmark.style.width = `${width}px`;
  const left = Math.max(14, Math.min(window.innerWidth - width - 14, rect.left + Math.min(20, Math.max(0, (rect.width - width) / 2))));
  const estimatedHeight = 270;
  const top = rect.bottom + estimatedHeight + 14 < window.innerHeight ? rect.bottom + 12 : Math.max(12, rect.top - estimatedHeight - 12);
  coachmark.style.left = `${left}px`;
  coachmark.style.top = `${top}px`;
  coachmark.classList.toggle('is-above-target', current.placement === 'above');
  coachmark.querySelectorAll('[data-orientation-close]').forEach((button) => button.addEventListener('click', () => closeStudentOrientation(true)));
  $('[data-orientation-next]', coachmark)?.addEventListener('click', () => {
    if (studentOrientationState.step >= steps.length - 1) { closeStudentOrientation(true); return; }
    studentOrientationState.step += 1;
    renderStudentOrientationStep();
  });
}

function maybeStartStudentOrientation() {
  if (!document.body.classList.contains('student-mode') || studentOrientationActive || !user?.teamId || !user?.memberId) return;
  const noSaveDemo = Boolean(data?.demoNoSave || user.noSaveDemo);
  const key = `student-orientation:${user.teamId}:${user.memberId}`;
  if (!noSaveDemo && localStorage.getItem(key) === 'done') return;
  studentOrientationActive = true;
  studentOrientationState = { step: 0, target: null };
  requestAnimationFrame(() => renderStudentOrientationStep());
}

document.addEventListener('keydown', (event) => {
  if (studentOrientationActive && event.key === 'Escape') closeStudentOrientation(true);
});

function renderMentorLegacy() {
  const team = data.team; const members = team.members || [];
  const currentMember = members.find((member) => member.id === team.currentMemberId);
  chatThreadId = `${team.id}-team-chat`;
  const threadIds = [...new Set(data.messages.map((message) => message.conversationId).filter(Boolean))];
  const activeMessages = data.messages;
  const initialMessages = activeMessages.length ? activeMessages : [{ id: 'welcome', role: 'assistant', authorName: '탐구결 멘토', content: '팀에서 정한 연구 주제와 유형을 먼저 저장해 주세요. 직접 작성한 계획, 관찰·측정 자료, 연구 중 발견한 문제를 공유하면 그 내용을 바탕으로 방법과 다음 확인 사항을 함께 검토할게요. 새로운 연구를 대신 만들어 주는 대신, 여러분이 준비한 탐구를 발전시키도록 도와드립니다.', createdAt: new Date().toISOString() }];
  const messagesHtml = initialMessages.map(messageHtml).join('');
  const needsProfile = !team.profileSetupCompleted || !researchTypeOptions.includes(team.researchType) || !team.topic || team.topic === '미정';
  return `<section class="student-mentor-page"><div class="student-mentor-heading"><div><span class="eyebrow"><span class="eyebrow-dot"></span>${esc(data.project.name)} · ${esc(team.name)}</span><h1>AI 연구 멘토</h1><p>${esc(team.field)} · ${esc(team.researchType)} · ${esc(team.topic)}</p></div><div class="mentor-heading-actions"><span class="author-auto">질문 작성자 · ${esc(currentMember?.name || data.team.currentMemberName || user.name)}${currentMember?.studentNumber ? ` · ${esc(currentMember.studentNumber)}` : ''} <small>계정 이름으로 자동 확인</small></span><button class="outline-button" id="newChat">＋ 새 대화</button></div></div>${needsProfile ? `<form id="topicSetupForm" class="topic-setup-inline"><strong>팀 대표 학생 · 연구 기본 정보</strong><label>연구 유형<select name="researchType" required><option value="" selected disabled>연구 유형을 선택해 주세요</option>${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select></label><label>연구 주제<input name="topic" maxlength="180" value="${team.topic === '미정' ? '' : esc(team.topic)}" placeholder="주제가 정해지지 않았다면 비워 두세요"></label><button class="small-outline">팀 연구 정보 저장</button><small>주제를 비우면 '미정'으로 저장됩니다.</small></form>` : ''}${renderStageTrack(team.stage)}<div class="chat-history-tools"><details class="history-details"><summary>이전 대화 기록 ${threadIds.length ? `(${threadIds.length}개 대화)` : ''}</summary><div class="history-list">${threadIds.length ? threadIds.map((threadId) => { const first = data.messages.find((message) => message.conversationId === threadId && message.role === 'user'); return `<button class="history-item" data-thread="${esc(threadId)}"><span>${esc(first?.content?.slice(0, 65) || '이전 대화')}</span><small>${fmt(first?.createdAt)}</small></button>`; }).join('') : '<p>아직 저장된 이전 대화가 없습니다.</p>'}</div></details><div class="project-guide"><details><summary>연구 지도 자료 ${data.materials.length ? `(${data.materials.length})` : ''}</summary><div class="guide-list">${data.materials.map((material) => `<a href="/api/materials/${esc(material.id)}/file"><span class="file-icon ${material.type === 'PDF' ? 'pdf' : 'doc'}">${esc(material.type)}</span><span><strong>${esc(material.name)}</strong><small>${material.scope === 'global' ? '전체 공통' : '현재 프로젝트'} · 학생 공개</small></span><span>↓</span></a>`).join('') || '<p>학생에게 공개된 자료가 없습니다.</p>'}</div></details></div></div><div class="mentor-chat-panel"><div class="chat-welcome-line"><span class="assistant-avatar">✳</span><span>담당 교사는 연구 지도를 위해 이 팀의 대화를 읽기 전용으로 실시간 확인할 수 있습니다.</span><span class="save-indicator">● 자동 저장</span></div><div class="conversation" id="conversation" aria-live="polite">${messagesHtml}</div><form class="composer" id="chatForm"><label class="sr-only" for="chatInput">연구 멘토에게 질문하기</label><textarea id="chatInput" rows="2" maxlength="6000" placeholder="우리 연구에 대해 편하게 질문해 보세요..."></textarea><div class="attached-file-list" id="attachedFiles"></div><div class="composer-bottom"><div class="composer-tools"><label class="tool-button attach-control" title="파일 첨부"><input id="fileInput" type="file" accept=".pdf,.docx,.txt,.csv,.md,.json" multiple hidden><svg viewBox="0 0 20 20"><path d="m7 10 5.5-5.5a3 3 0 0 1 4.2 4.2l-7.8 7.8a5 5 0 0 1-7.1-7.1l7-7"/></svg></label><span class="composer-note">PDF, DOCX, TXT, CSV · 각 2MB 이하</span></div><div class="send-group"><span class="char-count" id="charCount">0 / 6000</span><button class="send-button" id="sendButton" type="submit" aria-label="질문 보내기"><svg viewBox="0 0 20 20"><path d="M10 16V4m-5 5 5-5 5 5"/></svg></button></div></div></form></div></section>`;
}

function renderMentor() {
  const team = data.team;
  const member = team.members?.find((item) => item.id === team.currentMemberId);
  const profileReady = Boolean(researchTypeOptions.includes(team.researchType) && team.topic && team.topic !== '미정');
  const canEditTopic = Boolean(team.currentMemberId && team.members?.some((item) => item.id === team.currentMemberId));
  const threadIds = [...new Set((data.messages || []).map((message) => message.conversationId).filter(Boolean))];
  const messages = data.messages?.length ? data.messages.map(messageHtml).join('') : messageHtml({ id: 'welcome', role: 'assistant', authorName: '탐구결 AI 멘토', content: profileReady ? `「${team.topic}」 주제를 확인했어요. 팀에서 정한 연구 계획이나 관찰·측정한 내용, 지금 궁금한 점을 알려주시면 그 기록을 바탕으로 같이 살펴볼게요.` : '화면 위 ‘연구 주제’ 칸에 팀원 중 한 명이 팀에서 정한 주제를 입력해 주세요. 주제가 아직 확정되지 않았다면 관심 있는 문제와 그 이유부터 함께 정리해도 좋습니다.', createdAt: new Date().toISOString() });
  const topicForm = canEditTopic ? `<form id="topicSetupForm" class="topic-setup-inline" ${profileReady ? 'hidden' : ''}><div class="topic-editor-heading"><strong>${profileReady ? '연구 정보 수정' : '연구 주제 확정'}</strong><small>팀원 중 한 명이 팀에서 정한 내용을 입력해 주세요.</small></div><label class="topic-editor-topic">연구 주제<input name="topic" maxlength="180" minlength="5" required value="${team.topic === '미정' ? '' : esc(team.topic)}" placeholder="연구 주제를 입력해 주세요. 예: 빛의 각도에 따른 식물 생장"></label><label class="topic-editor-type">연구 유형<select name="researchType" required><option value="" disabled ${researchTypeOptions.includes(team.researchType) ? '' : 'selected'}>유형 선택</option>${researchTypeOptions.map((type) => `<option value="${esc(type)}" ${team.researchType === type ? 'selected' : ''}>${esc(type)}</option>`).join('')}</select></label><div class="topic-editor-actions"><button type="button" class="topic-editor-cancel" data-topic-edit-cancel ${profileReady ? '' : 'hidden'}>취소</button><button type="submit" class="primary-button">${profileReady ? '저장' : '주제 확정'}</button></div></form>` : '';
  const studyMaterials = (data.materials || []).map((material) => `<a class="mentor-material-link" href="/api/materials/${encodeURIComponent(material.id)}/file" target="_blank" rel="noopener"><span class="mentor-material-type">${esc(material.type || '자료')}</span><span><strong>${esc(material.name)}</strong><small>${material.scope === 'global' ? '공통 연구 자료' : '프로젝트 자료'}</small></span><span aria-hidden="true">↗</span></a>`).join('') || '<p class="mentor-material-empty">공개된 연구 지도 자료가 없습니다.</p>';
  const topicText = profileReady ? team.topic : '팀원 중 한 명이 연구 주제를 확정하면 여기에 표시됩니다.';
  const memberNames = (team.members || []).map((item) => [item.studentNumber, item.name].filter(Boolean).join(' ')).filter(Boolean);
  const memberList = memberNames.length ? memberNames.map((name) => `<span class="mentor-team-member-name">${esc(name)}</span>`).join('') : '<span class="mentor-team-member-name">팀원 정보 없음</span>';
  const usageGuide = '';
  return `<section class="student-mentor-page"><header class="student-mentor-heading"><div class="mentor-brand-lockup"><img src="/assets/robot-scientist.png" alt="탐구결 로봇 과학자"><div><span>탐구결 AI 연구 멘토</span><strong>${esc(team.name)}</strong><small>${esc(member?.name || team.currentMemberName || user.name)}${member?.studentNumber ? ` · ${esc(member.studentNumber)}` : ''}${user.demoAccount ? ' · 시연 계정' : ''}</small></div></div><div class="mentor-session-status"><span class="mentor-autosave"><i aria-hidden="true"></i>대화 자동 저장</span></div></header><section class="mentor-topic-line"><div class="mentor-topic-category"><span>주제 분류</span><strong>${esc(team.field || '분류 확인 중')}</strong></div><div class="mentor-topic-current"><span>연구 주제</span><strong class="mentor-topic-value ${profileReady ? '' : 'is-unset'}">${esc(topicText)}</strong></div><div class="mentor-topic-members"><span>팀원</span><div>${memberList}</div></div>${canEditTopic ? `<button type="button" class="mentor-topic-edit" data-topic-edit-toggle aria-label="연구 주제 편집" title="연구 주제 편집">✏️</button>` : ''}</section>${topicForm}<div class="mentor-workspace"><aside class="mentor-sidebar"><section class="mentor-material-panel"><h2>연구 지도 자료</h2><div class="mentor-material-list">${studyMaterials}</div></section>${renderStageTrack(team.stage)}${usageGuide}</aside><section class="mentor-chat-panel"><div class="chat-welcome-line"><span class="chat-mentor-avatar"><img src="/assets/robot-scientist.png" alt=""></span><span class="chat-context-copy"><strong>탐구결 AI 멘토</strong><small>질문과 자료는 팀 대화 기록으로 자동 저장됩니다.</small></span><span class="chat-privacy-warning">개인정보나 연락처 등 민감한 정보는 입력하지 마세요.</span><span class="save-indicator"><i aria-hidden="true"></i>기록 저장됨</span></div><div class="conversation" id="conversation" aria-label="${esc(team.name)} 질문과 AI 멘토 답변" aria-live="polite">${messages}</div><form class="chat-form" id="chatForm" ${profileReady ? '' : 'hidden'}><label class="sr-only" for="chatInput">연구 멘토에게 질문하기</label><textarea id="chatInput" rows="3" maxlength="6000" placeholder="학생이 공유한 연구 내용과 자료를 바탕으로 탐구 방법을 점검하고 개선 방향을 제안합니다."></textarea><div class="attached-file-list" id="attachedFiles"></div><div class="composer-bottom"><div class="composer-tools"><label class="tool-button attach-control" title="파일 첨부"><input id="fileInput" type="file" accept=".pdf,.docx,.txt,.csv,.md,.json" multiple hidden><svg viewBox="0 0 20 20"><path d="m7 10 5.5-5.5a3 3 0 0 1 4.2 4.2l-7.8 7.8a5 5 0 0 1-7.1-7.1l7-7"/></svg></label><span class="composer-note">파일 첨부 · Enter는 줄바꿈 · Ctrl+Enter로 전송</span></div><div class="send-group"><span class="char-count" id="charCount">0 / 6000</span><button class="send-button" id="sendButton" type="submit" aria-label="질문 보내기"><svg viewBox="0 0 20 20"><path d="M10 16V4m-5 5 5-5 5 5"/></svg></button></div></div></form></section></div></section>`;
}

function bindMentorTopicEditor() {
  const editor = $('#topicSetupForm');
  const open = $('[data-topic-edit-toggle]');
  const cancel = $('[data-topic-edit-cancel]');
  const topicCurrent = $('.mentor-topic-current');
  if (open && topicCurrent && open.parentElement !== topicCurrent) topicCurrent.append(open);
  const topicInput = $('input[name="topic"]', editor || document);
  const typeSelect = $('select[name="researchType"]', editor || document);
  open?.addEventListener('click', () => {
    if (!editor) return;
    editor.hidden = false;
    requestAnimationFrame(() => topicInput?.focus());
  });
  cancel?.addEventListener('click', () => {
    if (!editor) return;
    if (topicInput) topicInput.value = data.team.topic === '미정' ? '' : data.team.topic;
    if (typeSelect) typeSelect.value = data.team.researchType || '';
    editor.hidden = true;
  });
}

function messageHtml(message) {
  const linkedStages = message.stageKeys || (message.stage?.current ? [message.stage.current] : []);
  const evidence = message.sources?.length ? `<details class="answer-evidence"><summary>사용한 교사·팀 자료 ${message.sources.length}개</summary>${message.sources.map((source) => `<article><strong>${esc(source.documentName)}${source.page ? ` · ${source.page}쪽` : source.section ? ` · ${esc(source.section)}` : ''}</strong><p>${esc(source.excerpt || '')}</p></article>`).join('')}</details>` : '';
  const coach = message.coachingStep ? `<small class="coach-followup">다음 생각 · ${esc(message.coachingStep)}</small>` : '';
  const gateLabel = message.contextGate ? '<small class="student-attempt-gate-label">팀 연구 맥락을 먼저 확인해요</small>' : '';
  const stageLabels = document.body.classList.contains('student-mode') ? '' : linkedStages.map((stage) => `<small class="message-stage-note">${esc(stage)}</small>`).join('');
  const followups = document.body.classList.contains('student-mode') && message.role === 'assistant' && message.id !== 'welcome' && message.id !== 'loading' && !message.contextGate && message.authorId === 'mentor-coach'
    ? `<div class="mentor-followup-prompts"><span>${esc(mentorFollowupStage(message) || '현재 연구')} 이어서 물어보기</span>${mentorFollowupSuggestions(message).map(([question, label]) => `<button type="button" data-followup-question="${esc(mentorFollowupPrompt(message, question))}">${esc(label)}</button>`).join('')}</div>`
    : '';
  const scienceFairPrompts = document.body.classList.contains('student-mode') && message.role === 'assistant' && message.id !== 'welcome' && message.id !== 'loading' && !message.contextGate
    ? scienceFairOptionPrompts(message).length
      ? `<div class="science-fair-choice-prompts"><span>${message.scienceFairOptions === 'select' ? '관심 있는 작품 하나를 골라 주세요' : message.scienceFairOptions === 'develop' ? '다음 방향을 선택해 주세요' : '원하시면 주제의 수준을 더 높여 볼 수 있어요'}</span>${scienceFairOptionPrompts(message).map(([question, label, selectedTitle = '']) => `<button type="button" data-quick-research-question="${esc(mentorFollowupPrompt(message, question))}"${message.scienceFairOptions === 'explore' && label === '관련 출품작 참고하기' ? ' data-science-fair-consent="explore"' : ''}${message.scienceFairOptions === 'select' ? ` data-science-fair-consent="select" data-science-fair-title="${esc(selectedTitle)}"` : ''}>${esc(label)}</button>`).join('')}</div>`
      : ''
    : '';
  const userLabel = message.role === 'user' ? '' : '<strong>탐구결 AI 멘토</strong>';
  const content = message.role === 'assistant' ? formatMentorAnswer(message.content) : `<p>${esc(message.content).replace(/\n/g, '<br>')}</p>`;
  const bubbleAuthor = message.role === 'user' ? `<span class="message-author-inline">${esc(message.authorName || '학생')}</span>` : '';
  return `<article class="message ${message.role === 'user' ? 'user-message' : 'assistant-message'} ${message.contextGate ? 'coaching-gate-message' : ''}" data-message-id="${esc(message.id)}" data-stage-keys="${esc(JSON.stringify(linkedStages))}">${message.role === 'assistant' ? '<span class="assistant-avatar"><img src="/assets/robot-scientist.png" alt="탐구결 AI 멘토"></span>' : ''}<div class="message-body"><div class="message-meta">${userLabel}<time>${fmt(message.createdAt)}</time></div>${gateLabel}<div class="message-bubble">${bubbleAuthor}${content}${(message.attachments || []).map((file) => `<a class="message-attachment" href="/api/attachments/${encodeURIComponent(file.id)}">${esc(file.filename)}</a>`).join('')}</div>${evidence}${coach}${stageLabels}${followups}${scienceFairPrompts}</div>${message.role === 'user' ? `<span class="student-message-avatar" aria-label="${esc(message.authorName || '학생')} 질문 작성자">${esc((message.authorName || '학').slice(0, 1))}</span>` : ''}</article>`;
}

function appendStudentTeamMessage(message) {
  if (!message?.id || !$('#conversation')) return;
  if (data.messages.some((item) => item.id === message.id)) return;
  const conversation = $('#conversation');
  const atBottom = conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight < 100;
  $('[data-message-id="welcome"]', conversation)?.remove();
  data.messages.push(message);
  data.messages.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  refreshStudentStageQuotaLabels();
  conversation.insertAdjacentHTML('beforeend', messageHtml(message));
  if (atBottom || message.authorId === data.team.currentMemberId) conversation.scrollTop = conversation.scrollHeight;
}

function renderTeacherDashboardLegacy() {
  const metrics = data.metrics;
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>연구 현황 한눈에 보기</h1><p>수업·학급 등록과 연구 진행을 실제 기록에 기반해 확인합니다.</p></div></div><div class="dashboard-metrics"><article><span>수업 / 프로젝트</span><strong>${metrics.projects}<small>개</small></strong><small class="metric-foot">담당 수업</small></article><article><span>학급 및 연구팀</span><strong>${metrics.classes}<small>학급 · ${metrics.teams}팀</small></strong><small class="metric-foot">등록 및 승인된 연구팀</small></article><article class="metric-attention"><span>교사 확인 필요</span><strong>${metrics.pending}<small>팀</small></strong><small class="metric-foot">등록 승인 및 단계 확인</small></article><article><span>AI 멘토 대화</span><strong>${metrics.questions}<small>건</small></strong><small class="metric-foot">저장된 학생 질문</small></article></div><div class="dashboard-columns"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">CLASS REGISTRATION</span><h2>학급별 연구팀 등록 현황</h2></div><button class="filter-button" data-go="courses">학급 관리 →</button></div><div class="class-summary-list">${data.classes.map((item) => `<div class="class-summary"><div><strong>${esc(item.projectName)} · ${esc(item.name)}</strong><small>${esc(item.year)} ${esc(item.term)} · 팀 ${item.registeredTeams}/${item.expectedTeams} · 학생 등록 ${item.registeredStudents}명</small></div><div class="class-progress"><i style="width:${Math.min(100, item.expectedTeams ? item.registeredTeams / item.expectedTeams * 100 : 0)}%"></i></div><span class="state-badge ${item.pendingTeams ? 'state-review' : 'state-good'}">${item.pendingTeams ? `${item.pendingTeams}팀 확인` : '정상'}</span></div>`).join('') || '<p class="empty-state">수업 및 학급을 먼저 등록해 주세요.</p>'}</div></article><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">LATEST RESEARCH ACTIVITY</span><h2>최근 연구 활동</h2></div><button class="filter-button" data-go="process">전체 보기 →</button></div><div class="activity-list">${data.recentActivities.map((activity) => `<div class="activity-item"><span class="activity-dot"></span><span><strong>${esc(activity.message)}</strong><small>${fmt(activity.createdAt)}</small></span></div>`).join('') || '<p class="empty-state">아직 기록된 연구 활동이 없습니다.</p>'}</div></article></div><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">GUIDANCE PRIORITY</span><h2>교사 확인이 필요한 연구팀</h2></div><button class="filter-button" data-go="process">연구 과정 관리 →</button></div>${teamTable(data.teams.filter((team) => team.status === 'pending' || team.stage.current === '단계 확인 중' || team.unresolved).slice(0, 8), true)}</article></section>`;
}

function renderTeacherDashboardSampleLegacy() {
  const metrics = data.metrics;
  const questions = data.teams.filter((team) => team.lastQuestion).sort((a, b) => new Date(b.lastQuestion.createdAt) - new Date(a.lastQuestion.createdAt)).slice(0, 5);
  const needsAttention = data.teams.filter((team) => team.status === 'pending' || team.stage.current === '단계 확인 중' || team.unresolved).slice(0, 8);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>대시보드</h1><p>프로젝트와 학급별 연구 진행 및 최근 활동을 확인합니다.</p></div></div><div class="dashboard-metrics"><article><span>수업 / 프로젝트</span><strong>${metrics.projects}<small>개</small></strong><small class="metric-foot">담당 수업과 행사</small></article><article><span>학급 / 연구팀</span><strong>${metrics.classes}<small>학급 · ${metrics.teams}팀</small></strong><small class="metric-foot">배정 현황</small></article><article class="metric-attention"><span>교사 확인 필요</span><strong>${metrics.attention}<small>팀</small></strong><small class="metric-foot">등록·문제·단계 근거</small></article><article><span>학생 주요 질문</span><strong>${metrics.questions}<small>건</small></strong><small class="metric-foot">저장된 질문 · 대화 중 ${metrics.activeConversations || 0}팀</small></article></div><div class="dashboard-primary-grid"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">COURSE → CLASS → TEAM</span><h2>수업 및 프로젝트 분류</h2></div><button class="filter-button" data-go="courses">수업 관리 →</button></div>${hierarchyTree()}</article><div class="dashboard-side-stack"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT QUESTIONS</span><h2>최근 주요 질문</h2></div><button class="filter-button" data-go="process">대화 기록 →</button></div><div class="activity-list">${questions.map((team) => `<button class="recent-question" data-question-team="${esc(team.id)}"><strong>${team.lastQuestion.demo ? '예시 · ' : ''}${esc(team.lastQuestion.authorName || '학생')} · ${esc(team.name)}</strong><span>${esc(team.lastQuestion.content)}</span><small>${esc(team.projectName)} · ${fmt(team.lastQuestion.createdAt)}</small></button>`).join('') || '<p class="empty-state">아직 저장된 질문이 없습니다.</p>'}</div></article><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT ACTIVITY</span><h2>최근 연구 활동</h2></div><button class="filter-button" data-go="process">전체 보기 →</button></div><div class="activity-list">${data.recentActivities.slice(0, 6).map((activity) => `<div class="activity-item"><span class="activity-dot"></span><span><strong>${activity.demo ? '예시 · ' : ''}${esc(activity.message)}</strong><small>${fmt(activity.createdAt)}</small></span></div>`).join('') || '<p class="empty-state">아직 기록된 연구 활동이 없습니다.</p>'}</div></article></div></div><article class="dashboard-table-card priority-card"><div class="table-title"><div><span class="card-kicker">TEACHER ATTENTION</span><h2>교사가 확인할 연구팀</h2></div><button class="filter-button" data-go="process">연구 과정 관리 →</button></div>${teamTable(needsAttention)}</article></section>`;
}

function teamStatusPresentation(team) {
  const status = team.progressStatus || '확인 중';
  return ({ '양호': ['state-good', '✓', '양호'], '지원 필요': ['state-guide', '!', '지원 필요'], '활동 없음': ['state-unknown', '○', '활동 없음'], '확인 중': ['state-review', '?', '확인 중'] })[status] || ['state-unknown', '?', status];
}

function renderTeacherDashboard() {
  const metrics = data.metrics;
  const project = data.projects.find((item) => item.id === teacherSelection.projectId) || data.projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const classes = project?.classes || [];
  const classItem = teacherSelection.classId ? classes.find((item) => item.id === teacherSelection.classId) : null;
  const teams = data.teams.filter((team) => team.projectId === project?.id && (!classItem || team.classId === classItem.id));
  const questions = teams.filter((team) => team.lastQuestion).sort((a, b) => new Date(b.lastQuestion.createdAt) - new Date(a.lastQuestion.createdAt)).slice(0, 5);
  const attention = teams.filter((team) => ['지원 필요', '활동 없음', '확인 중'].includes(team.progressStatus)).slice(0, 6);
  const cards = teams.map((team) => { const [badgeClass, symbol, label] = teamStatusPresentation(team); return `<button class="dashboard-team-card" data-dashboard-team="${esc(team.id)}"><div class="team-card-top"><span class="field-tag">${team.demo ? '예시' : esc(team.field || '분야 미정')}</span><span class="state-badge ${badgeClass}"><span>${symbol}</span> ${label}</span></div><h3>${esc(team.name)}</h3><p class="team-card-topic">${esc(team.topic || '연구 주제 미정')}</p><div class="team-card-meta"><span>인원 <strong>${team.members.length}/${team.expectedCapacity || team.members.length}</strong></span><span>단계 <strong>${esc(team.stage.current)}</strong></span></div><div class="team-stage-mini">${stages.map((stage, index) => `<i class="${stageIndex(team.stage.current) >= index ? 'filled' : ''}" title="${esc(stage)}"></i>`).join('')}</div><p class="team-status-reason"><strong>판단 근거</strong> ${esc(team.progressReason || '기록이 부족해 확인 중입니다.')}</p><small class="team-last-activity">최근 활동 · ${fmt(team.lastActivity)}</small><span class="team-card-open">상세 보기 →</span></button>`; }).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>대시보드</h1><p>수업과 학급을 선택하면 해당 연구팀 현황만 표시됩니다.</p></div></div><div class="dashboard-metrics"><article><span>수업 / 프로젝트</span><strong>${metrics.projects}<small>개</small></strong><small class="metric-foot">담당 수업 및 행사</small></article><article><span>전체 연구팀</span><strong>${metrics.teams}<small>팀</small></strong><small class="metric-foot">전체 프로젝트 누적</small></article><article class="metric-attention"><span>확인 필요</span><strong>${metrics.attention}<small>팀</small></strong><small class="metric-foot">등록·문제·활동 근거 참고</small></article><article><span>현재 AI 대화 중</span><strong>${metrics.activeConversations || 0}<small>팀</small></strong><small class="metric-foot">학생 대화 실시간 현황</small></article></div><div class="dashboard-filter-bar"><label>수업 / 프로젝트<select id="dashboardProjectSelect">${data.projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>${project?.type !== 'event' ? `<label>학급<select id="dashboardClassSelect"><option value="">전체 학급</option>${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === classItem?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>` : `<span class="selected-class-label">${esc(project?.classes?.[0]?.name || '전체 연구팀')}</span>`}<span class="filter-result-count">${project?.name === '창의융합학술제' ? '프로젝트 전체 연구팀' : `${classItem?.name || '전체 학급'} · ${teams.length}팀`}</span></div><div class="dashboard-overview-row"><div><span class="card-kicker">${project?.type === 'event' ? 'EVENT TEAM OVERVIEW' : 'CLASS TEAM OVERVIEW'}</span><h2>${esc(project?.name || '')}${classItem ? ` · ${esc(classItem.name)}` : ''}</h2><p>${classItem ? `${classItem.studentAccounts}명 계정 · ${classItem.unassignedStudents}명 미배정 · 예상 ${classItem.expectedTeams}팀` : 'AI 진단은 실제 연구 기록에 근거한 지도 참고 정보입니다.'}</p></div><span class="state-badge state-unknown">질문 횟수는 역량 점수가 아닙니다</span></div><div class="dashboard-team-grid">${cards || '<div class="empty-state">선택한 범위에 연구팀이 없습니다. 수업 및 프로젝트에서 학급과 연구팀을 편성해 주세요.</div>'}</div><div class="dashboard-side-columns"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT QUESTIONS · SELECTED SCOPE</span><h2>최근 주요 질문</h2></div><button class="filter-button" data-go="process">대화 기록 →</button></div><div class="activity-list">${questions.map((team) => `<button class="recent-question" data-question-team="${esc(team.id)}"><strong>${team.demo ? '예시 · ' : ''}${esc(team.lastQuestion.authorName || '학생')} · ${esc(team.name)}</strong><span>${esc(team.lastQuestion.content)}</span><small>${esc(team.projectName)} · ${fmt(team.lastQuestion.createdAt)}</small></button>`).join('') || '<p class="empty-state">선택한 학급에 저장된 질문이 없습니다.</p>'}</div></article><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">TEACHER ATTENTION</span><h2>지원 또는 확인 필요</h2></div><button class="filter-button" data-go="process">연구 과정 →</button></div>${teamTable(attention)}</article></div><div id="teamDetail"></div></section>`;
}

function teamTable(teams, showRegistration = false) {
  if (!teams.length) return '<p class="empty-state table-empty">현재 우선 확인할 연구팀이 없습니다.</p>';
  return `<div class="team-table-wrap"><table><thead><tr><th>수업 / 학급</th><th>연구팀 · 분야</th><th>연구 주제</th><th>연구 단계</th><th>해결 필요 내용</th><th>등록 상태</th><th>상세</th></tr></thead><tbody>${teams.map((team) => `<tr><td>${esc(team.projectName || '')}<small class="table-sub">${esc(team.className || '')}</small></td><td>${esc(team.name)}<small class="table-sub">${esc(team.field || '')} · ${esc(team.members?.length || 0)}명</small></td><td>${esc(team.topic || '')}</td><td><span class="state-badge ${team.stage?.current === '단계 확인 중' ? 'state-unknown' : 'state-good'}">${esc(team.stage?.current || '')}</span><small class="table-sub">${team.stage?.confidence ? `신뢰도 ${Math.round(team.stage.confidence * 100)}%` : '근거 부족'}</small></td><td class="unresolved-cell">${esc(team.stage?.unresolved || team.unresolved || '기록된 문제 없음')}</td><td><span class="state-badge ${team.status === 'pending' ? 'state-review' : 'state-good'}">${team.status === 'pending' ? '승인 대기' : '등록 완료'}</span></td><td><button class="detail-button" data-team-details="${esc(team.id)}">기록 보기</button></td></tr>`).join('')}</tbody></table></div>`;
}

function renderStudentRoster(students) {
  if (!students.length) return '<article class="panel-card"><p class="empty-state">아직 발급된 학생 계정이 없습니다.</p></article>';
  const columns = [['studentNumber', '학번'], ['name', '이름'], ['className', '수업 운영 학급'], ['teamName', '연구팀'], ['loginStatus', '접속 상태']];
  const sorted = [...students].sort((a, b) => {
    const value = (student) => rosterSort.key === 'loginStatus' ? (student.disabled ? '사용 중지' : student.teamId ? '팀 연결됨' : '팀 대기') : student[rosterSort.key] || '';
    const result = String(value(a)).localeCompare(String(value(b)), 'ko-KR', { numeric: true, sensitivity: 'base' });
    return (rosterSort.direction === 'desc' ? -result : result) || String(a.studentNumber || '').localeCompare(String(b.studentNumber || ''), 'ko-KR', { numeric: true });
  });
  const headers = columns.map(([key, label]) => `<th><button type="button" class="roster-sort-button ${rosterSort.key === key ? 'active' : ''}" data-roster-sort="${key}" aria-label="${label} 기준 ${rosterSort.key === key && rosterSort.direction === 'asc' ? '내림차순' : '오름차순'} 정렬">${label}<span>${rosterSort.key === key ? rosterSort.direction === 'asc' ? '↑' : '↓' : '↕'}</span></button></th>`).join('');
   return `<article class="panel-card roster-card"><div class="roster-sort-hint">학번은 학년·반·번호가 합쳐진 5자리입니다. 열 제목을 눌러 정렬할 수 있습니다.</div><div class="roster-table-wrap"><table><thead><tr>${headers}<th>관리</th></tr></thead><tbody>${sorted.map((student) => `<tr><td>${esc(student.studentNumber || '학번 없음')}</td><td>${esc(student.name)}</td><td>${esc(student.projectName || '')}<small class="table-sub">${esc(student.className || '')}</small></td><td>${esc(student.teamName || '미배정')}</td><td><span class="state-badge ${student.disabled ? 'state-guide' : 'state-good'}">${student.disabled ? '사용 중지' : student.teamId ? '팀 연결됨' : '팀 대기'}</span></td><td><div class="roster-actions"><button type="button" class="icon-quiet" data-student-rename="${esc(student.id)}" aria-label="${esc(student.name)} 이름 수정">이름 수정</button><button type="button" class="icon-quiet ${student.disabled ? '' : 'delete-quiet'}" data-student-toggle="${esc(student.id)}" data-disabled="${student.disabled}" aria-label="${esc(student.name)} ${student.disabled ? '활성화' : '비활성화'}">${student.disabled ? '활성화' : '비활성화'}</button><button type="button" class="icon-quiet delete-quiet" data-student-delete="${esc(student.id)}" aria-label="${esc(student.name)} 삭제">삭제</button></div></td></tr>`).join('')}</tbody></table></div></article>`;
}

function openStudentRosterAction(action, student) {
  if (!student) return;
  $('#studentRosterActionDialog')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'studentRosterActionDialog';
  overlay.className = 'student-roster-action-overlay';
  const isRename = action === 'rename';
  const isToggle = action === 'toggle';
  const disabling = isToggle && !student.disabled;
  const title = isRename ? '학생 이름 수정' : isToggle ? (disabling ? '학생 접속 비활성화' : '학생 접속 활성화') : '학생 명단 삭제';
  const description = isRename
    ? '바꿀 이름을 입력해 주세요. 연구팀에 배정된 경우 팀 화면에도 함께 반영됩니다.'
    : isToggle
      ? (disabling ? '비활성화하면 이 학생의 팀 코드 접속이 중지됩니다.' : '이 학생 계정의 팀 코드 접속을 다시 허용합니다.')
      : '기록이 없는 학생은 명단에서 삭제할 수 있습니다. 연구팀 배정은 함께 해제됩니다. 대화·자료·성장 분석 기록이 있으면 보존을 위해 삭제가 제한되며, 이 경우 접속 비활성화를 이용해 주세요.';
  overlay.innerHTML = `<div class="student-roster-action-backdrop" data-roster-action-cancel></div><section class="student-roster-action-dialog" role="dialog" aria-modal="true" aria-labelledby="studentRosterActionTitle"><header><div><span>학생 명단 관리</span><h2 id="studentRosterActionTitle">${title}</h2></div><button type="button" class="student-roster-action-close" data-roster-action-cancel aria-label="닫기">×</button></header><p>${description}</p>${isRename ? `<label class="student-roster-rename-label">학생 이름<input id="studentRosterRenameInput" maxlength="60" value="${esc(student.name)}" required></label>` : `<div class="student-roster-action-student"><strong>${esc(student.name)}</strong><span>${esc(student.studentNumber || '학번 없음')} · ${esc(student.className || '')}</span></div>`}<footer><button type="button" class="student-roster-action-cancel" data-roster-action-cancel>취소</button><button type="button" class="student-roster-action-confirm ${action === 'delete' ? 'is-danger' : ''}" data-roster-action-confirm>${isRename ? '이름 저장' : isToggle ? (disabling ? '비활성화' : '활성화') : '삭제'}</button></footer></section>`;
  document.body.append(overlay);
  const close = () => overlay.remove();
  $$('[data-roster-action-cancel]', overlay).forEach((button) => button.addEventListener('click', close));
  overlay.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  const nameInput = $('#studentRosterRenameInput', overlay);
  if (nameInput) { nameInput.focus(); nameInput.select(); }
  $('[data-roster-action-confirm]', overlay)?.addEventListener('click', async (event) => {
    const confirmButton = event.currentTarget;
    const name = isRename ? nameInput?.value.trim() : '';
    if (isRename && !name) { nameInput?.focus(); return; }
    confirmButton.disabled = true;
    try {
      if (isRename) {
        await api(`/api/teacher/students/${encodeURIComponent(student.id)}`, { method: 'PATCH', body: JSON.stringify({ name }) });
      } else if (isToggle) {
        await api(`/api/teacher/students/${encodeURIComponent(student.id)}`, { method: 'PATCH', body: JSON.stringify({ disabled: disabling }) });
      } else {
        await api(`/api/teacher/students/${encodeURIComponent(student.id)}`, { method: 'DELETE' });
      }
      close();
      studentsData = await api('/api/teacher/students');
      renderView('students');
      toast(isRename ? '학생 이름을 수정했습니다.' : isToggle ? (disabling ? '학생 접속을 비활성화했습니다.' : '학생 접속을 다시 활성화했습니다.') : '학생 명단에서 삭제했습니다.');
    } catch (error) {
      close();
      toast(error.message || '요청을 처리하지 못했습니다.');
    }
  });
}

function renderStudentAccountsEmailLegacy() {
  return '';
  const projects = data.projects;
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('');
  const classOptions = (projectId) => projects.filter((project) => !projectId || project.id === projectId).flatMap((project) => project.classes.map((item) => `<option value="${esc(item.id)}">${esc(project.name)} · ${esc(item.name)}</option>`)).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / ACCOUNTS</div><h1>학생 계정 관리</h1><p>개인 계정을 만들고 명단을 한꺼번에 가져옵니다. 초기 비밀번호는 발급 직후에만 표시됩니다.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER IMPORT</span><h2>엑셀·명단 일괄 등록</h2><p class="muted-copy">지원 형식: .xlsx, CSV, 탭 구분 명단, Affine 데이터 JSON. 열 제목: 수업, 학급, 학번, 이름, 이메일, 초기 비밀번호.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projectOptions}</select></label><label>기본 학급<select name="classId">${classOptions(projects[0]?.id)}</select></label></div><label>엑셀 또는 CSV 업로드<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>또는 명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름,이메일,초기 비밀번호&#10;과학과제연구,3학년 7반,30701,학생A,student1@school.kr,자동 생성&#10;과학과제연구,3학년 7반,30702,학생B,student2@school.kr,자동 생성"></textarea></label><label class="checkbox-line"><input name="autoPassword" type="checkbox" checked> 비밀번호가 비어 있으면 자동 생성</label><button class="primary-button">중복 검사 후 한꺼번에 생성 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">SINGLE ACCOUNT</span><h2>학생 계정 개별 생성</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급<select name="classId">${classOptions(projects[0]?.id)}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>학생 이름<input name="name" required placeholder="학생 이름"></label></div><label>학생 이메일<input type="email" name="email" required placeholder="student@school.kr"></label><label>초기 비밀번호<input name="password" value="자동 생성" required></label><button class="primary-button">개인 계정 생성 <span>→</span></button></form><div id="singleAccountResult" class="issued-account">${issuedAccountInfo ? `${esc(issuedAccountInfo.email)} / 초기 비밀번호 ${esc(issuedAccountInfo.password)}` : ''}</div><div class="safe-note">학생은 첫 로그인에 개인 비밀번호를 변경합니다. 계정은 연구팀과 연결한 뒤 질문 이력을 학생별로 구분합니다.</div></article></div><div class="section-heading"><div><span class="card-kicker">STUDENT ROSTER · ${studentsData?.students?.length || 0}</span><h2>학생 명단 및 계정 상태</h2></div><button class="small-outline" id="exportAccounts">명단 CSV 내려받기</button></div>${renderStudentRoster(studentsData?.students || [])}</section>`;
}

function hierarchyTree(projects = data.projects, selected = teacherSelection, actionPrefix = 'tree') {
  return `<div class="hierarchy-tree">${projects.map((project) => `<section class="tree-project"><button class="tree-project-button ${selected.projectId === project.id ? 'selected' : ''}" data-${actionPrefix}-project="${esc(project.id)}"><span class="tree-chevron">⌄</span><span class="project-type-tag">${project.demo ? '예시' : project.type === 'event' ? '행사' : '수업'}</span><span><strong>${esc(project.name)}</strong><small>${esc(project.year)} · ${esc(project.term)}</small></span><span class="tree-total">${data.teams.filter((team) => team.projectId === project.id).length}팀</span></button><div class="tree-branches">${project.classes.map((classItem) => { const teams = data.teams.filter((team) => team.projectId === project.id && team.classId === classItem.id); return `<div class="tree-class-branch"><button class="tree-class-button ${selected.classId === classItem.id ? 'selected' : ''}" data-${actionPrefix}-class="${esc(classItem.id)}" data-project-id="${esc(project.id)}"><span>└</span><strong>${esc(classItem.name)}</strong><small>${classItem.studentAccounts ?? classItem.registeredStudents}명 계정 · ${classItem.unassignedStudents ?? 0}명 미배정 · ${teams.length}/${classItem.expectedTeams}팀</small></button><div class="tree-team-branches">${teams.map((team) => `<button class="tree-team-button ${selected.teamId === team.id ? 'selected' : ''}" data-${actionPrefix}-team="${esc(team.id)}" data-project-id="${esc(project.id)}" data-class-id="${esc(classItem.id)}"><span>└</span><span class="team-dot mint"></span><strong>${team.demo ? '예시 · ' : ''}${esc(team.name)}</strong><small>${team.activeConversation ? '● 학생 대화 중' : esc(team.stage.current)}</small></button>`).join('')}</div></div>`; }).join('')}</div></section>`).join('')}</div>`;
}

function renderCoursesLegacy() {
  return '';
  const projects = data.projects;
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / CLASSES</div><h1>수업 및 프로젝트 관리</h1><p>수업과 학급을 먼저 만들면 학생이 최초 로그인 때 연구팀을 등록합니다.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">CREATE COURSE / PROJECT</span><h2>수업 또는 프로젝트 추가</h2><form id="projectForm" class="stack-form"><label>수업·프로젝트명<input name="name" required placeholder="예: 과학과제연구"></label><div class="form-two"><label>학년도<input name="year" value="2026학년도" required></label><label>학기<select name="term"><option>1학기</option><option>2학기</option><option>연중</option></select></label></div><label>프로젝트별 AI 질문 횟수<input name="questionLimit" type="number" min="0" value="30"><small class="form-hint">0은 제한 없음. 프로젝트별로 독립 설정됩니다.</small></label><button class="primary-button">수업 만들기 <span>→</span></button></form></article><article class="panel-card"><span class="card-kicker">ADD CLASS</span><h2>선택한 수업에 학급 등록</h2><form id="classForm" class="stack-form"><label>수업 / 프로젝트<select name="projectId" required>${projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)} · ${esc(project.year)} ${esc(project.term)}</option>`).join('')}</select></label><div class="form-two"><label>학급명<input name="name" required placeholder="예: 3학년 7반"></label><label>학년<input name="grade" placeholder="예: 3학년"></label></div><div class="form-two"><label>예상 전체 연구팀 수<input name="expectedTeams" type="number" min="1" max="80" value="13" required></label><label>팀별 최대 인원<input name="membersAllowed" type="number" min="1" max="12" value="5" required></label></div><label>학생 등록 코드<input name="joinCode" placeholder="비우면 자동 생성"></label><button class="primary-button">학급 추가 <span>→</span></button></form></article></div><article class="panel-card account-provision-card"><span class="card-kicker">STUDENT ACCOUNT PROVISIONING</span><h2>학생 로그인 계정 발급</h2><form id="studentAccountForm" class="account-form"><label>수업<select name="projectId" required>${projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('')}</select></label><label>학급<select name="classId" required>${projects.flatMap((project) => project.classes.map((classItem) => `<option value="${esc(classItem.id)}">${esc(project.name)} · ${esc(classItem.name)}</option>`)).join('')}</select></label><label>학생 이름<input name="name" required placeholder="학생 이름"></label><label>로그인 이메일<input type="email" name="email" required placeholder="student@school.kr"></label><label>초기 비밀번호<input type="text" name="password" required minlength="6" value="student2026"></label><button class="primary-button">계정 발급 <span>→</span></button></form><p class="form-hint">학생은 발급된 계정으로 처음 로그인할 때 연구팀을 등록합니다.</p><div id="issuedAccount" class="issued-account">${issuedAccountInfo ? `발급 완료 · ${esc(issuedAccountInfo.email)} / 초기 비밀번호 ${esc(issuedAccountInfo.password)}` : ''}</div></article><div class="section-heading"><div><span class="card-kicker">STUDENT ACCOUNTS</span><h2>학생 계정 관리</h2></div></div>${renderStudentRoster(studentsData?.students || [])}<div class="section-heading"><div><span class="card-kicker">PROJECT SETTINGS</span><h2>프로젝트 정보와 이용 조건</h2></div></div>${projects.map((project) => `<article class="project-settings-card"><div><span class="card-kicker">${esc(project.year)} · ${esc(project.term)}</span><h3>${esc(project.name)}</h3><small>${project.classes.length}개 학급 · 질문 제한 ${project.settings.questionLimit || '없음'}</small></div><button class="small-outline" data-project-edit="${esc(project.id)}">정보·질문 제한 수정</button></article>`).join('')}<div class="section-heading"><div><span class="card-kicker">CLASSES & REGISTRATION</span><h2>학급별 등록 및 분야 분포</h2></div></div>${data.projects.map((project) => project.classes.map((classItem) => `<article class="class-management-card"><div class="class-management-head"><div><h3>${esc(project.name)} <span>/</span> ${esc(classItem.name)}</h3><p>${esc(project.year)} · ${esc(project.term)} · 참여 코드 <code>${esc(classItem.joinCode)}</code></p></div><button class="small-outline" data-class-edit="${esc(classItem.id)}" data-project-id="${esc(project.id)}">팀 수 수정</button></div><div class="class-stats"><span>전체 팀 기준 <strong>${classItem.expectedTeams}</strong></span><span>등록 완료 <strong>${classItem.registeredTeams}</strong></span><span>승인 대기 <strong>${classItem.pendingTeams}</strong></span><span>학생 등록 <strong>${classItem.registeredStudents}</strong></span><span>미등록 계정 <strong>${classItem.unregisteredStudents}</strong></span></div><div class="field-distribution">${Object.entries(classItem.fieldCounts || {}).map(([field, count]) => `<span>${esc(field)} <strong>${count}팀</strong></span>`).join('') || '<small>학생 등록 후 분야 분포가 표시됩니다.</small>'}</div></article>`).join('')).join('') || '<p class="empty-state">수업을 등록하면 학급 관리가 시작됩니다.</p>'}<div class="section-heading"><div><span class="card-kicker">STUDENT TEAM REGISTRATION</span><h2>학생 연구팀 등록 확인</h2></div></div>${teamTable(data.teams, true)}</section>`;
}

function renderStudentAccountsPreRoomLegacy() {
  return '';
  const projects = data.projects;
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('');
  const classOptions = projects.flatMap((project) => project.classes.map((item) => `<option value="${esc(item.id)}" data-project="${esc(project.id)}">${esc(project.name)} · ${esc(item.name)}</option>`)).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / ACCOUNTS</div><h1>학생 계정 관리</h1><p>학생 명단을 붙여넣거나 엑셀 파일로 한꺼번에 등록할 수 있습니다. 개인 계정은 연구팀 방과 별도로 관리됩니다.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER IMPORT</span><h2>명단 일괄 등록</h2><p class="muted-copy">엑셀(.xlsx), CSV, 탭 구분 명단, Affine 데이터 JSON을 지원합니다. 첫 줄은 수업, 학급, 학번, 이름, 이메일, 초기 비밀번호 열 제목으로 작성해 주세요.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projectOptions}</select></label><label>기본 학급<select name="classId">${classOptions}</select></label></div><label>엑셀 또는 CSV 파일<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름,이메일,초기 비밀번호&#10;과학과제연구,3학년 7반,30701,학생A,student1@school.kr,자동 생성"></textarea></label><label class="checkbox-line"><input name="autoPassword" type="checkbox" checked> 명단의 비밀번호가 비어 있으면 임시 비밀번호 자동 생성</label><button class="primary-button">명단 검증 후 계정 생성 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">SINGLE ACCOUNT</span><h2>학생 계정 하나씩 추가</h2><form id="singleStudentForm" class="stack-form"><div class="form-two"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급<select name="classId">${classOptions}</select></label></div><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>학생 이름<input name="name" required placeholder="학생 이름"></label></div><label>이메일<input type="email" name="email" required placeholder="student@school.kr"></label><label>초기 비밀번호<input name="password" value="자동 생성" required></label><button class="primary-button">학생 계정 생성 <span>→</span></button></form><div id="singleAccountResult" class="issued-account"></div><div class="safe-note">학생은 첫 로그인 때 개인 비밀번호를 설정합니다. 계정 생성 후 수업·학급과 연구팀을 연결할 수 있습니다.</div></article></div><div class="section-heading"><div><span class="card-kicker">STUDENT ROSTER · ${studentsData?.students?.length || 0}</span><h2>학생 계정 목록</h2></div><button class="small-outline" id="exportAccounts">계정 명단 CSV 내려받기</button></div>${renderStudentRoster(studentsData?.students || [])}</section>`;
}

function renderStudentAccountsPreRoomSignupLegacy() {
  return '';
  const projects = data.projects;
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('');
  const classOptions = (projectId) => projects.filter((project) => !projectId || project.id === projectId).flatMap((project) => project.classes.map((classItem) => `<option value="${esc(classItem.id)}">${esc(project.name)} · ${esc(classItem.name)}</option>`)).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENT ROSTER</div><h1>학생 명단 관리</h1><p>학생은 이메일이나 비밀번호 없이 팀 코드와 이름으로 입장합니다. 학번과 이름만 등록해 주세요.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER</span><h2>학번·이름 일괄 등록</h2><p class="muted-copy">CSV, 탭 구분 붙여넣기, .xlsx, Affine JSON을 지원합니다. 수업/학급/학번/이름 열을 사용하고 이메일·비밀번호는 입력하지 않아도 됩니다.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projectOptions}</select></label><label>기본 학급<select name="classId">${classOptions(projects[0]?.id)}</select></label></div><label>엑셀 또는 CSV 파일<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름&#10;과학과제연구,3학년 7반,30701,학생A&#10;과학과제연구,3학년 7반,30702,학생B"></textarea></label><button class="primary-button">중복 검사 후 학생 등록 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">ADD ONE STUDENT</span><h2>학생 한 명 등록</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급<select name="classId">${classOptions(projects[0]?.id)}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>이름<input name="name" required placeholder="학생 이름"></label></div><button class="primary-button">학생 명단에 추가 <span>→</span></button></form><div class="safe-note">학생 명단을 연구팀에 배정한 후 팀별 입장 코드를 전달하면 됩니다. 코드는 로그인 비밀번호가 아닙니다.</div></article></div><div class="section-heading"><div><span class="card-kicker">CLASS ROSTER · ${studentsData?.students?.length || 0}</span><h2>학생 및 팀 배정 현황</h2></div><button class="small-outline" id="exportAccounts">명단 CSV 내려받기</button></div>${renderStudentRoster(studentsData?.students || [])}</section>`;
}

function renderStudentAccountsLegacyCurrent() {
  const projects = data.projects;
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('');
  const classOptions = (projectId) => projects.filter((project) => !projectId || project.id === projectId).flatMap((project) => project.classes.map((item) => `<option value="${esc(item.id)}">${esc(project.name)} · ${esc(item.name)}</option>`)).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENT ROSTER</div><h1>학생 명단 관리</h1><p>학생 계정은 이메일·비밀번호 없이 학번과 이름만으로 등록합니다. 팀 방 코드에 이름을 연결해 접속합니다.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER IMPORT</span><h2>학급 명단 한꺼번에 등록</h2><p class="muted-copy">CSV, 탭 구분 붙여넣기, .xlsx, Affine JSON을 지원합니다. 필수 열은 수업, 학급, 학번, 이름입니다.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projectOptions}</select></label><label>기본 학급<select name="classId">${classOptions(projects[0]?.id)}</select></label></div><label>엑셀 또는 CSV 파일<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름&#10;과학과제연구,3학년 7반,30701,학생A&#10;과학과제연구,3학년 7반,30702,학생B"></textarea></label><button class="primary-button">중복 확인 후 학생 등록 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">ADD STUDENT</span><h2>학생 한 명 등록</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급<select name="classId">${classOptions(projects[0]?.id)}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>학생 이름<input name="name" required placeholder="학생 이름"></label></div><button class="primary-button">학생 명단에 추가 <span>→</span></button></form><div class="safe-note">학생은 입장 코드와 본인 이름을 선택해 접속합니다. 이메일과 초기 비밀번호는 요구하지 않습니다. 코드만으로 이름 확인이 이뤄지므로 배부 범위를 주의해 주세요.</div></article></div><div class="section-heading"><div><span class="card-kicker">STUDENT ROSTER · ${studentsData?.students?.length || 0}</span><h2>학생 및 연구팀 배정 현황</h2></div><button class="small-outline" id="exportAccounts">학번·이름 명단 CSV 내려받기</button></div>${renderStudentRoster(studentsData?.students || [])}</section>`;
}

function renderStudentAccountsRosterLegacy() {
  const projects = data.projects;
  const selectedProject = projects.find((project) => project.id === teacherSelection.projectId) || projects[0];
  if (selectedProject && !teacherSelection.projectId) teacherSelection.projectId = selectedProject.id;
  const classes = selectedProject?.classes || [];
  if (!teacherSelection.classId && classes[0]) teacherSelection.classId = classes[0].id;
  const selectedClass = classes.find((item) => item.id === teacherSelection.classId) || classes[0];
  const teams = data.teams.filter((team) => team.projectId === selectedProject?.id && team.classId === selectedClass?.id);
  const roster = `<div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER</span><h2>학급 명단 한꺼번에 등록</h2><p class="muted-copy">CSV, 탭 구분 붙여넣기, .xlsx, Affine JSON을 지원합니다. 필수 항목은 학번과 이름입니다. 이메일·비밀번호는 필요하지 않습니다.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}</select></label><label>기본 학급<select name="classId">${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label></div><label>엑셀 또는 CSV 파일<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름&#10;과학과제연구,3학년 7반,30701,학생A&#10;과학과제연구,3학년 7반,30702,학생B"></textarea></label><button class="primary-button">중복 검사 후 학생 등록 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">ADD ONE STUDENT</span><h2>학생 한 명 등록</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}</select></label><label>학급<select name="classId">${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>이름<input name="name" required placeholder="학생 이름"></label></div><button class="primary-button">학생 명단에 추가 <span>→</span></button></form><div class="safe-note">학생은 입장 코드와 본인 이름으로 로그인합니다. 개인 이메일과 비밀번호는 발급하지 않습니다.</div></article></div><div class="section-heading"><div><span class="card-kicker">${esc(selectedProject?.name || '')} · ${esc(selectedClass?.name || '')} · ${studentsData?.students?.filter((student) => student.projectId === selectedProject?.id && student.classId === selectedClass?.id).length || 0}</span><h2>학급 학생 명단</h2></div><button class="small-outline" id="exportAccounts">명단 CSV 내려받기</button></div>${renderStudentRoster((studentsData?.students || []).filter((student) => student.projectId === selectedProject?.id && student.classId === selectedClass?.id))}`;
  const teamSetup = `<div class="team-admin-toolbar"><label>수업<select id="teamProjectSelect">${projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}</select></label><label>학급<select id="teamClassSelect">${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><div class="class-roster-count">학생 ${selectedClass?.studentAccounts || 0}명 · 배정 완료 ${Math.max(0, (selectedClass?.studentAccounts || 0) - (selectedClass?.unassignedStudents || 0))}명 · 미배정 ${selectedClass?.unassignedStudents || 0}명</div></div><article class="panel-card team-create-panel"><span class="card-kicker">TEAM FORMATION & ROOM CODES</span><h2>${esc(selectedProject?.name || '')} · ${esc(selectedClass?.name || '')}</h2><p class="muted-copy">학급 명단에서 학생을 팀별로 직접 배정합니다. 학생은 발급된 방 코드와 이름으로 입장합니다.</p><details open class="team-create-details"><summary>＋ 연구팀 추가 · 입장 코드 자동 발급</summary><form class="team-create-form" data-team-form data-project-id="${esc(selectedProject?.id || '')}" data-class-id="${esc(selectedClass?.id || '')}"><input name="name" required placeholder="연구팀 이름 (예: 화학 1팀)"><select name="field">${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select><select name="researchType"><option>실험 연구</option><option>문헌 연구</option><option>제작·공학 연구</option><option>조사 연구</option></select><input name="capacity" type="number" min="1" max="${selectedClass?.membersAllowed || 12}" value="${Math.min(3, selectedClass?.membersAllowed || 3)}" aria-label="팀 설정 인원"><select name="studentIds" multiple size="5" aria-label="학급 학생 배정">${(studentsData?.students || []).filter((student) => student.projectId === selectedProject?.id && student.classId === selectedClass?.id && !student.teamId && !student.disabled).map((student) => `<option value="${esc(student.id)}">${esc(student.studentNumber)} · ${esc(student.name)}</option>`).join('')}</select><button class="primary-button">팀 방 생성하고 코드 발급 <span>→</span></button><small>팀 설정 인원보다 적은 학생만 배정할 수 있습니다. 팀 이름·분야는 교사가 정하고 연구 주제는 학생이 첫 입장에 입력합니다.</small></form></details></article><div class="section-heading"><div><span class="card-kicker">ROOMS · ${teams.length}</span><h2>연구팀 방 및 입장 코드</h2></div></div><div class="managed-team-list team-admin-list">${teams.map(roomTeamCard).join('') || '<p class="empty-state">이 학급에 연구팀 방이 없습니다.</p>'}</div>`;
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENTS</div><h1>학생 관리</h1><p>학생 명단과 연구팀 방 편성을 별도 탭에서 관리합니다.</p></div></div><div class="student-admin-tabs" role="tablist"><button class="student-admin-tab ${studentManagementTab === 'roster' ? 'active' : ''}" data-student-tab="roster">학생 등록 및 명단 관리</button><button class="student-admin-tab ${studentManagementTab === 'teams' ? 'active' : ''}" data-student-tab="teams">연구팀 편성 및 입장 코드 관리</button></div>${studentManagementTab === 'roster' ? roster : teamSetup}</section>`;
}

function renderStudentAccountsRoster() {
  const projects = data.projects;
  const scope = selectedScope();
  const selectedProject = scope.project || projects.find((item) => item.id === scope.selectedTeam?.projectId) || projects.find((item) => item.id === scope.classProjectId) || projects[0];
  const classes = selectedProject?.classes || [];
  const selectedClass = scope.selectedClass || (scope.selectedTeam ? classes.find((item) => item.id === scope.selectedTeam.classId) : null) || classes[0];
  const roster = filterStudentsBySelection(studentsData?.students || []);
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('');
  const classOptions = classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('');
  return `<div class="roster-workflow-note"><span>학생 명단 등록 순서</span><p>① 먼저 수업 운영 학급을 개설하고 ② 출석부나 개별 입력으로 학생을 등록해 주세요. 학급은 학생 등록의 학급 선택란에서 확인할 수 있습니다.</p></div><section class="class-setup-grid"><article class="panel-card"><span class="card-kicker">STEP 1 · ADD CLASS</span><h2>학급 개설</h2><form id="quickClassForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급명<input name="name" required placeholder="예: 3학년 7반" maxlength="80"></label><div class="form-two"><label>예상 연구팀 수<input name="expectedTeams" type="number" min="0" max="200" value="13"></label><label>팀별 최대 인원<input name="membersAllowed" type="number" min="1" max="30" value="5"></label></div><button class="primary-button">학급 개설</button><p id="classFormStatus" class="class-form-status" role="status" aria-live="polite"></p></form></article></section><div class="management-grid roster-enrollment-grid"><article class="panel-card"><span class="card-kicker">STEP 2 · ROSTER IMPORT</span><h2>출석부로 한번에 등록</h2><p class="muted-copy">나이스에서 과목 출석부(xlsx)를 업로드해주세요.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>등록할 수업<select name="projectId">${projectOptions}</select></label><label>기본 학급<select name="classId">${classOptions}</select></label></div><label>나이스 과목 출석부 (XLSX)<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>또는 명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름&#10;과학과제연구,3학년 7반,30701,학생A&#10;과학과제연구,3학년 7반,30702,학생B"></textarea></label><button class="primary-button">중복 검사 후 등록 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">ADD ONE STUDENT</span><h2>학생 한 명 등록</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><label>학급<select name="classId">${classOptions}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="예: 30701"></label><label>이름<input name="name" required placeholder="학생 이름"></label></div><button class="primary-button">학생 명단에 추가 <span>→</span></button></form><div class="safe-note">학생은 입장 코드와 이름으로 접속합니다. 등록 뒤 연구팀 편성 탭에서 팀에 배정해 주세요.</div></article></div><div class="section-heading"><div><span class="card-kicker">ALL STUDENTS · ${roster.length}</span><h2>전체 학생 명단</h2><p class="muted-copy">열 제목을 눌러 학번·이름·운영 학급·원반·연구팀·접속 상태 순으로 정렬할 수 있습니다.</p></div><button class="small-outline" id="exportAccounts">학번·이름 CSV 내려받기</button></div>${renderStudentRoster(roster)}`;
}

function renderRosterPreview() {
  const bulkForm = $('#bulkStudentForm'); const result = $('#bulkResult');
  if (!bulkForm || !result) return;
  let panel = $('#rosterPreviewPanel');
  if (!panel) { panel = document.createElement('section'); panel.id = 'rosterPreviewPanel'; panel.className = 'roster-preview-panel'; result.after(panel); }
  if (!rosterPreviewState) { panel.hidden = true; panel.innerHTML = ''; return; }
  const state = rosterPreviewState;
  const select = $('#rosterPreviewClass', panel);
  const choice = select?.value || state.selectedClassKey || state.classes.find((item) => item.selectable)?.classKey || '';
  state.selectedClassKey = choice;
  const group = state.classes.find((item) => item.classKey === choice);
  const rows = state.rows.filter((row) => row.classKey === choice);
  const matchedRows = rows.filter((row) => row.matched);
  panel.hidden = false;
  panel.innerHTML = `<div class="roster-preview-heading"><div><span class="card-kicker">XLSX PREVIEW · ${state.total}명 읽음</span><h3>${esc(state.filename)} · ${esc(state.project.name)}</h3><p>출석부의 모든 시트를 읽었습니다. 등록 대상 학급을 선택하고 이름·학년·반·번호를 확인해 주세요. 아직 학생 명단에는 등록되지 않았습니다.</p></div><button type="button" class="icon-quiet" id="cancelRosterPreview">취소</button></div><div class="roster-preview-summary"><span>파일 학생 행 ${state.total}명</span><span>학급 그룹 ${state.classes.length}개</span><span>선택 학급 ${matchedRows.length}명</span>${state.unmatched ? `<span class="roster-preview-warning">수업에 없는 학급 ${state.unmatched}명</span>` : ''}</div><label class="roster-preview-class-picker">등록할 학급<select id="rosterPreviewClass">${state.classes.map((item) => `<option value="${esc(item.classKey)}" ${item.classKey === choice ? 'selected' : ''} ${item.selectable ? '' : 'disabled'}>${item.selectable ? '' : '현재 수업에 미등록 · '}${esc(item.className)} · ${item.count}명</option>`).join('')}</select></label><div class="roster-preview-table-wrap"><table class="roster-preview-table"><thead><tr><th>원본 위치</th><th>이름</th><th>학년</th><th>반</th><th>번호</th><th>등록</th></tr></thead><tbody>${rows.slice(0,100).map((row) => `<tr class="${row.matched ? '' : 'unmatched'}"><td>${esc(row.sheet)} · ${row.row}행</td><td>${esc(row.name)}</td><td>${esc(row.grade || '—')}</td><td>${esc(row.className || row.classLabel || '미확인')}</td><td>${esc(row.studentNumber)}</td><td>${row.matched ? '등록 대상' : '수업에 해당 학급 없음'}</td></tr>`).join('') || '<tr><td colspan="6">선택한 학급에 학생이 없습니다.</td></tr>'}</tbody></table>${rows.length > 100 ? `<small>표에는 첫 100명을 표시합니다. 선택 학급의 전체 ${rows.length}명은 등록할 수 있습니다.</small>` : ''}</div><div class="roster-preview-footer"><span>${group ? `${esc(group.className)} · ${matchedRows.length}명 등록 예정` : '등록할 학급을 선택해 주세요.'}</span><button type="button" class="primary-button" id="confirmRosterImport" ${matchedRows.length ? '' : 'disabled'}>확인 후 ${matchedRows.length}명 등록</button></div>`;
  $('#rosterPreviewClass', panel)?.addEventListener('change', (event) => {
    state.selectedClassKey = event.target.value;
    const selectedGroup = state.classes.find((item) => item.classKey === state.selectedClassKey);
    const baseClass = $('[name="classId"]', bulkForm);
    if (baseClass && selectedGroup?.classId) baseClass.value = selectedGroup.classId;
    renderRosterPreview();
  });
  $('#cancelRosterPreview', panel)?.addEventListener('click', () => { rosterPreviewState = null; const file = $('#rosterFile'); if (file) file.value = ''; renderRosterPreview(); });
  $('#confirmRosterImport', panel)?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const rowsToImport = state.rows.filter((row) => row.classKey === state.selectedClassKey && row.classId && row.matched);
    if (!rowsToImport.length) return;
    button.disabled = true; button.textContent = '학생을 등록하고 있어요…';
    try {
      const rows = rowsToImport.map((row) => ({ project: state.project.id, class: row.classId, studentNumber: row.studentNumber, name: row.name, __row: row.row, __sheet: row.sheet }));
      const result = await api('/api/teacher/students/bulk', { method: 'POST', body: JSON.stringify({ rows }) });
      rosterPreviewState = null; await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast(`${result.count}명을 ${group?.className || '선택 학급'}에 등록했습니다.`);
    } catch (error) { button.disabled = false; button.textContent = `확인 후 ${rowsToImport.length}명 등록`; $('#bulkResult').innerHTML = `<div class="bulk-errors"><strong>${esc(error.message)}</strong>${(error.details || []).map((item) => `<div>${item.sheet ? `${esc(item.sheet)} · ` : ''}${item.row}행: ${item.errors.map(esc).join(' · ')}</div>`).join('')}</div>`; }
  });
}

function renderStudentAccountsRosterPrevious() {
  const projects = data.projects;
  const selectedProject = projects.find((project) => project.id === teacherSelection.projectId) || projects[0];
  const classes = selectedProject?.classes || [];
  const selectedClass = classes.find((item) => item.id === teacherSelection.classId) || classes[0];
  const roster = (studentsData?.students || []).filter((student) => student.projectId === selectedProject?.id && (!selectedClass || student.classId === selectedClass.id));
  return `<div class="project-class-tabs">${projects.map((project) => `<button class="project-selector-tab ${project.id === selectedProject?.id ? 'selected' : ''}" data-roster-project="${esc(project.id)}">${esc(project.name)}</button>`).join('')}</div><div class="project-class-tabs">${classes.map((item) => `<button class="class-selector-tab ${item.id === selectedClass?.id ? 'selected' : ''}" data-roster-class="${esc(item.id)}">${esc(item.name)} · ${item.studentAccounts}명</button>`).join('')}</div><div class="management-grid"><article class="panel-card"><span class="card-kicker">BULK ROSTER</span><h2>학급 명단 한꺼번에 등록</h2><p class="muted-copy">CSV, 탭 구분 붙여넣기, .xlsx, Affine JSON을 지원합니다. 필수 항목은 학번과 이름입니다. 이메일·비밀번호는 사용하지 않습니다.</p><form id="bulkStudentForm" class="stack-form"><div class="form-two"><label>기본 수업<select name="projectId">${projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}</select></label><label>기본 학급<select name="classId">${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label></div><label>엑셀 또는 CSV<input id="rosterFile" type="file" accept=".xlsx,.csv,.tsv,.txt,.json"></label><label>또는 명단 붙여넣기<textarea name="rosterText" class="roster-paste" placeholder="수업,학급,학번,이름&#10;과학과제연구,3학년 7반,30701,학생A&#10;과학과제연구,3학년 7반,30702,학생B"></textarea></label><button class="primary-button">중복 검사 후 등록 <span>→</span></button></form><div id="bulkResult" class="bulk-result"></div></article><article class="panel-card"><span class="card-kicker">SINGLE STUDENT</span><h2>학생 한 명 등록</h2><form id="singleStudentForm" class="stack-form"><label>수업<select name="projectId">${projects.map((project) => `<option value="${esc(project.id)}" ${project.id === selectedProject?.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}</select></label><label>학급<select name="classId">${classes.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedClass?.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><div class="form-two"><label>학번<input name="studentNumber" required placeholder="30701"></label><label>이름<input name="name" required placeholder="학생 이름"></label></div><button class="primary-button">명단에 추가 <span>→</span></button></form><p class="form-hint">학생은 팀 코드와 이름으로 입장하므로 이메일·비밀번호는 만들지 않습니다.</p></article></div><div class="section-heading"><div><span class="card-kicker">${esc(selectedProject?.name || '')} · ${esc(selectedClass?.name || '전체 학급')} · ${roster.length}명</span><h2>학생 명단</h2></div><button class="small-outline" id="exportAccounts">명단 CSV 내려받기</button></div>${renderStudentRoster(roster)}`;
}

function renderStudentTeamsManager() {
  const project = data.projects.find((item) => item.id === teacherSelection.projectId) || data.projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const classes = project?.classes || [];
  const classItem = classes.find((item) => item.id === teacherSelection.classId) || classes[0];
  if (classItem && !teacherSelection.classId) teacherSelection.classId = classItem.id;
  const teams = data.teams.filter((team) => team.projectId === project?.id && team.classId === classItem?.id);
  const unassigned = (studentsData?.students || []).filter((student) => student.projectId === project?.id && student.classId === classItem?.id && !student.teamId && !student.disabled);
  return `<section class="team-management-workspace"><div class="project-class-tabs">${data.projects.map((item) => `<button class="project-selector-tab ${item.id === project?.id ? 'selected' : ''}" data-team-project="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div><div class="project-class-tabs">${classes.map((item) => `<button class="class-selector-tab ${item.id === classItem?.id ? 'selected' : ''}" data-team-class="${esc(item.id)}">${esc(item.name)} · ${item.studentAccounts}명 · 미배정 ${item.unassignedStudents}명</button>`).join('')}</div><div class="class-detail-strip"><span>선택한 학급 <strong>${esc(classItem?.name || '—')}</strong></span><span>전체 명단 <strong>${classItem?.studentAccounts || 0}명</strong></span><span>미배정 <strong>${unassigned.length}명</strong></span><span>팀 목표 <strong>${classItem?.expectedTeams || 0}팀</strong></span></div><article class="panel-card team-create-panel"><span class="card-kicker">TEAM FORMATION</span><h2>연구팀 생성 및 학생 배정</h2><p class="muted-copy">팀명과 분야는 교사가 정합니다. 연구 주제·유형은 방에 입장한 학생이 확인하고, 팀원은 명단에서 직접 배정합니다.</p><details open class="team-create-details"><summary>＋ 연구팀 방 생성</summary><form class="team-create-form" data-team-form data-project-id="${esc(project?.id || '')}" data-class-id="${esc(classItem?.id || '')}"><input name="name" required placeholder="연구팀 이름 (예: 화학 1팀)"><select name="field">${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select><input name="capacity" type="number" min="1" max="${classItem?.membersAllowed || 8}" value="${Math.min(3, classItem?.membersAllowed || 3)}" aria-label="설정 팀 인원"><select name="studentIds" multiple size="6" aria-label="미배정 학생 선택">${unassigned.map((student) => `<option value="${esc(student.id)}">${esc(student.studentNumber)} · ${esc(student.name)}</option>`).join('')}</select><button class="primary-button">학생 배정 후 방 생성 <span>→</span></button><small>연구 유형은 학생이 방에 입장한 뒤 확인할 수 있습니다. 현재 미배정 학생 ${unassigned.length}명</small></form></details></article><div class="section-heading"><div><span class="card-kicker">TEAM ROOMS · ${teams.length}</span><h2>연구팀 입장 코드 및 접속 현황</h2></div></div>${teams.map(roomTeamCard).join('') || '<div class="empty-state">선택한 학급에 연구팀 방이 없습니다.</div>'}</section>`;
}

function renderStudentTeamsManagerUnifiedLegacy() {
  const scope = selectedScope();
  const teams = filterTeamsBySelection(data.teams);
  const students = filterStudentsBySelection(studentsData?.students || []);
  const teamTargetIsClass = Boolean(scope.project && scope.selectedClass && scope.project.type !== 'event');
  const classItem = scope.selectedClass;
  const targetProject = scope.project;
  const unassigned = students.filter((student) => !student.teamId && !student.disabled);
  const teamList = teams.map(roomTeamCard).join('') || '<p class="empty-state">선택한 범위에 연구팀이 없습니다.</p>';
  const create = teamTargetIsClass ? `<article class="panel-card team-create-panel"><span class="card-kicker">TEAM FORMATION</span><h2>${esc(targetProject.name)} · ${esc(classItem.name)} 연구팀 편성</h2><p class="muted-copy">등록된 학생 ${students.length}명 중 미배정 학생을 팀에 배정합니다. 연구팀을 만들면 팀 입장 코드가 발급됩니다.</p><div class="class-detail-strip"><span>학급 학생 <strong>${students.length}명</strong></span><span>미배정 <strong>${unassigned.length}명</strong></span><span>현재 연구팀 <strong>${teams.length}팀</strong></span><span>목표 연구팀 <strong>${classItem.expectedTeams || 0}팀</strong></span></div><details open class="team-create-details"><summary>＋ 연구팀 생성 및 학생 배정</summary><form class="team-create-form" data-team-form data-project-id="${esc(targetProject.id)}" data-class-id="${esc(classItem.id)}"><input name="name" required placeholder="연구팀 이름"><select name="field">${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select><input name="capacity" type="number" min="1" max="${classItem.membersAllowed || 12}" value="${Math.min(3, classItem.membersAllowed || 3)}" aria-label="팀 설정 인원"><select name="studentIds" multiple size="6" aria-label="미배정 학생 선택">${unassigned.map((student) => `<option value="${esc(student.id)}">${esc(student.studentNumber)} · ${esc(student.name)}</option>`).join('')}</select><button class="primary-button">학생 배정 후 팀 생성 <span>→</span></button><small>한 팀의 정원은 최대 ${classItem.membersAllowed || 12}명입니다.</small></form></details></article>` : `<div class="roster-workflow-note"><span>연구팀 편성</span><p>${scope.teamId ? '선택한 팀의 입장 코드와 팀원만 표시합니다.' : scope.allProjects ? '전체 프로젝트를 통합해 연구팀과 입장 코드를 표시합니다. 새 팀을 만들려면 먼저 수업과 학급을 선택하세요.' : scope.project?.type === 'event' ? '프로젝트형 행사는 연구팀 단위로 운영됩니다. 목록에서 관리할 팀을 선택하거나, 기존 프로젝트 팀을 확인하세요.' : '새 팀을 만들려면 먼저 학급을 선택하세요. 전체 학급 보기에서는 현재 팀 현황을 모아 볼 수 있습니다.'}</p></div>`;
  return `<section class="team-management-workspace">${create}<div class="section-heading"><div><span class="card-kicker">TEAM ROOMS · ${teams.length}</span><h2>${scope.teamId ? '선택한 연구팀' : scope.allProjects ? '전체 프로젝트 연구팀' : scope.project?.type === 'event' ? `${esc(scope.project.name)} 연구팀` : `${esc(scope.project?.name || '')} · ${esc(classItem?.name || '전체 학급')} 연구팀`}</h2><p class="muted-copy">선택 범위의 학생·팀 현황과 입장 코드를 관리합니다.</p></div><span class="student-count-pill">${teams.length}팀</span></div><div class="managed-team-list">${teamList}</div></section>`;
}

function renderStudentTeamsManagerUnified() {
  const scope = selectedScope();
  const teams = filterTeamsBySelection(data.teams);
  const students = filterStudentsBySelection(studentsData?.students || []);
  const targetProject = scope.project || data.projects.find((item) => item.id === scope.selectedTeam?.projectId) || data.projects.find((item) => item.id === scope.classProjectId) || null;
  const hasSelectedClass = Boolean(scope.selectedClass || scope.selectedTeam?.classId);
  const selectedClass = scope.selectedClass || (scope.selectedTeam?.classId ? targetProject?.classes.find((item) => item.id === scope.selectedTeam.classId) : null) || (targetProject?.type === 'event' ? { id: '', name: '전체 프로젝트', membersAllowed: 30, expectedTeams: 0 } : null);
  const canCreateTeam = canCreateTeamsInScope(targetProject, selectedClass, scope.teamId);
  const unassigned = students.filter((student) => !student.teamId && !student.disabled);
  const sortedTeams = [...teams].sort((a, b) => {
    const [left, right] = teamRoomSortMode === 'name' ? [a.name, b.name] : teamRoomSortMode === 'stage' ? [a.stage?.current, b.stage?.current] : [a.topic, b.topic];
    const byValue = String(left || '').localeCompare(String(right || ''), 'ko-KR', { numeric: true, sensitivity: 'base' });
    return (teamTopicSortDirection === 'desc' ? -byValue : byValue) || a.name.localeCompare(b.name, 'ko-KR', { numeric: true });
  });
  const summary = canCreateTeam
    ? `<div class="class-detail-strip">${hasSelectedClass ? `<span>학급 학생 <strong>${students.length}명</strong> · 미배정 <strong>${unassigned.length}명</strong></span><button type="button" class="primary-button team-unassign-class" data-unassign-class="${esc(selectedClass.id)}" ${students.length - unassigned.length ? '' : 'disabled'}>이 학급 자동 배정 모두 해제</button>` : '<span>학술제 프로젝트는 학급 없이 빈 팀을 편성합니다.</span>'}<span>현재 연구팀 <strong>${teams.length}팀</strong></span></div>`
    : `<p class="team-selection-guidance">${scope.teamId ? '선택 팀의 인원·입장 코드·배정 학생을 표시합니다.' : scope.allProjects ? '전체 프로젝트의 팀과 입장 코드를 통합해 표시합니다. 새 팀 편성은 상단에서 수업과 학급을 지정한 뒤 진행하세요.' : targetProject?.type === 'event' ? '학술제·프로젝트는 연구팀 단위로 운영됩니다. 팀을 선택하면 해당 팀 정보만 표시됩니다.' : '학급을 선택하면 학생 인원과 팀 편성 기능이 열립니다. 전체 학급 선택에서는 전체 팀 현황을 조회할 수 있습니다.'}</p>`;
  const batchFields = fieldOptions.map((field) => `<label class="team-batch-field"><span>${esc(field)}</span><span class="team-batch-count-control"><input type="number" name="teamCount_${esc(field)}" min="0" max="30" value="0" aria-label="${esc(field)} 팀 수"><small>팀</small></span></label>`).join('');
  const createPanel = canCreateTeam ? `<article class="panel-card team-create-panel"><span class="card-kicker">TEAM FORMATION</span><h2>${esc(targetProject.name)} · ${esc(selectedClass.name)} 연구팀 편성</h2><p class="muted-copy">분야별 팀 수와 팀당 정원을 지정해 빈 팀과 입장 코드만 먼저 개설합니다. 학생은 아래 팀 목록의 ‘팀원 편성’에서 따로 배정하고, 팀 이름은 나중에 수정할 수 있습니다.</p>${summary}<form class="team-batch-form" id="teamBatchForm" data-project-id="${esc(targetProject.id)}" data-class-id="${esc(selectedClass.id)}"><div class="team-batch-size-control"><label>팀당 최대 인원<input type="number" name="teamSize" min="1" max="${selectedClass.membersAllowed || 12}" value="${Math.min(3, selectedClass.membersAllowed || 3)}"></label><p>미배정 학생 ${unassigned.length}명 · 팀만 개설되며 학생은 자동 배정하지 않습니다.</p></div><div class="team-batch-fields">${batchFields}</div><p class="team-batch-total" id="teamBatchTotal">개설 팀 0팀 · 학생 배정 없음</p><button type="submit" class="primary-button">분야별 빈 팀 개설 및 코드 발급</button><p class="team-batch-status" id="teamBatchStatus" role="status" aria-live="polite"></p></form><details class="team-create-details team-create-manual"><summary>팀 하나씩 직접 편성</summary><form class="team-create-form" data-team-form data-project-id="${esc(targetProject.id)}" data-class-id="${esc(selectedClass.id)}"><label>팀명<input name="name" required placeholder="예: 화학 1팀"></label><label>연구 분야<select name="field">${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select></label><label>팀당 최대 인원<input name="capacity" type="number" min="1" max="${selectedClass.membersAllowed || 12}" value="${Math.min(3, selectedClass.membersAllowed || 3)}"></label><fieldset class="team-student-picker"><legend>팀원 선택 · 최대 ${selectedClass.membersAllowed || 12}명</legend><div class="team-student-checklist">${unassigned.map((student) => `<label class="team-student-option"><input type="checkbox" name="studentIds" value="${esc(student.id)}"><span><strong>${esc(student.studentNumber)} · ${esc(student.name)}</strong></span></label>`).join('') || '<p class="empty-state">미배정 학생이 없습니다.</p>'}</div><small class="team-student-selection-count" data-team-selection-count>아직 학생을 선택하지 않았습니다.</small></fieldset><button class="small-outline">팀 하나 개설</button></form></details></article>` : summary;
  const groupedTeams = groupTeamsByProjectClass(sortedTeams, data.projects);
  const groupedTeamCards = groupedTeams.map((group) => `<div class="team-room-group-heading"><span>${esc(group.projectName)}</span><strong>${esc(group.className)} · ${group.teams.length}팀</strong></div>${group.teams.map(roomTeamCard).join('')}`).join('');
  return `<section class="team-management-workspace">${createPanel}<div class="team-room-toolbar"><div><h2>${scope.teamId ? '선택한 연구팀' : scope.allProjects ? '전체 프로젝트 연구팀' : scope.project?.type === 'event' ? `${esc(scope.project.name)} · 등록 연구팀` : `${esc(scope.project?.name || '')}${selectedClass ? ` · ${esc(selectedClass.name)}` : ' · 전체 학급'} 연구팀`}</h2><p>${scope.allProjects ? '프로젝트별 팀 정보와 학생 입장 코드를 한곳에서 관리합니다.' : '연구팀 정보와 입장 코드를 확인하고 팀원을 편성합니다.'}</p></div><span class="student-count-pill team-result-count">${teams.length}팀</span>${selectedClass?.id ? `<button type="button" class="small-outline team-unassign-class team-unassign-toolbar" data-unassign-class="${esc(selectedClass.id)}" ${students.some((student) => student.classId === selectedClass.id && student.teamId) ? '' : 'disabled'}>학생 전체 미배정으로 변경</button>` : ''}<label class="team-room-search"><span>연구팀 찾기</span><input id="teamRoomSearch" type="search" value="${esc(teamRoomSearchValue)}" placeholder="팀명, 주제, 팀원 검색"></label><label class="team-room-sort"><span>정렬</span><select id="teamRoomSort"><option value="topic" ${teamRoomSortMode === 'topic' ? 'selected' : ''}>연구 주제순</option><option value="name" ${teamRoomSortMode === 'name' ? 'selected' : ''}>팀 이름순</option><option value="stage" ${teamRoomSortMode === 'stage' ? 'selected' : ''}>연구 단계순</option></select></label><button type="button" class="small-outline team-topic-sort" id="teamTopicSort" aria-label="정렬 방향 변경">${teamTopicSortDirection === 'desc' ? '내림차순 ↓' : '오름차순 ↑'}</button></div><div class="managed-team-list">${groupedTeamCards || '<p class="empty-state">선택한 범위에 연구팀이 없습니다.</p>'}</div></section>`;
}

function renderStudentAccounts() {
  const visibleProjectSelect = $('#studentsProjectSelect');
  const visibleClassSelect = $('#studentsClassSelect');
  const visibleTeamSelect = $('#studentsTeamSelect');
  if (visibleProjectSelect && visibleClassSelect && view === 'students') {
    teacherSelection.projectId = visibleProjectSelect.value || ALL_PROJECTS;
    const classValue = visibleClassSelect.value || '';
    if (classValue.startsWith('event::')) {
      teacherSelection.projectId = classValue.slice('event::'.length);
      teacherSelection.classId = '';
      teacherSelection.classProjectId = '';
    } else if (classValue.includes('::')) {
      const [classProjectId, classId] = classValue.split('::');
      teacherSelection.classProjectId = classProjectId;
      teacherSelection.classId = classId;
    } else {
      teacherSelection.classId = classValue;
      teacherSelection.classProjectId = teacherSelection.projectId === ALL_PROJECTS ? '' : teacherSelection.projectId;
    }
    teacherSelection.teamId = visibleTeamSelect?.value || '';
  }
  const count = studentsData?.students?.length || 0;
  if (!teacherSelection.projectId) teacherSelection.projectId = ALL_PROJECTS;
  const selectedStudentCount = filterStudentsBySelection(studentsData?.students || []).length;
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENT MANAGEMENT</div><h1>학생 관리</h1><p>전체 수업·프로젝트를 통합하거나 특정 수업, 학급, 연구팀만 골라 관리합니다.</p></div><span class="student-count-pill">선택 ${selectedStudentCount}명 · 전체 ${count}명</span></div>${renderUnifiedAnalyticsSelectors('students', data.teams)}<div class="student-admin-tabs" role="tablist"><button class="student-admin-tab ${studentManagementTab === 'roster' ? 'active' : ''}" data-student-tab="roster">학생 등록 및 명단 관리</button><button class="student-admin-tab ${studentManagementTab === 'teams' ? 'active' : ''}" data-student-tab="teams">연구팀 편성 및 입장 코드 관리</button></div>${studentManagementTab === 'teams' ? renderStudentTeamsManagerUnified() : renderStudentAccountsRoster()}</section>`;
}

function filterStudentsBySelection(students) {
  const scope = selectedScope();
  return (students || []).filter((student) => (scope.allProjects || student.projectId === scope.projectId)
    && (!scope.classId || (student.classId === scope.classId && (!scope.classProjectId || student.projectId === scope.classProjectId)))
    && (!scope.teamId || student.teamId === scope.teamId));
}

function projectMaterialsCard(project, global = false) {
  const items = data.materials.filter((item) => global ? item.scope === 'global' : item.scope === 'project' && item.projectId === project.id);
  const id = global ? 'global-material-form' : `project-material-form-${project.id}`;
  return `<div class="material-scope-section ${global ? 'global-material-section' : 'project-material-section'}"><div class="material-scope-heading"><div><span class="card-kicker">${global ? 'AI MATERIAL SCOPE' : 'PROJECT KNOWLEDGE'}</span><h4>${global ? '공통 자료 등록' : `${esc(project.name)} 자료 등록`}</h4></div><span class="scope-chip ${global ? 'global-scope' : 'project-scope'}">${global ? '모든 프로젝트 AI에 자동 적용' : '이 프로젝트 AI에만 적용'}</span></div><form id="${id}" class="material-upload-inline" data-material-scope="${global ? 'global' : 'project'}" data-project-id="${global ? '' : esc(project.id)}"><input name="name" required placeholder="자료 이름"><input name="file" type="file" accept=".pdf,.docx,.txt,.csv,.md,.json" required><select name="materialType" aria-label="자료 유형"><option value="research-guidance">기본 연구 지도</option><option value="field-knowledge">과학 분야 지식</option><option value="evaluation">평가·제출 지침</option><option value="project-guide">프로젝트 안내</option><option value="report-template">보고서 양식</option><option value="event-guidance">학술제 지침</option></select><label class="material-share-toggle"><input name="shareWithStudents" type="checkbox"> 학생에게도 공개</label><button class="small-outline">AI 자료 등록</button><small>업로드 자료는 AI가 항상 참고합니다. 체크하면 학생도 자료 원문을 열어볼 수 있습니다.</small></form>${materialList(items)}</div>`;
}

function teamMaterialsWorkspace(project, teams) {
  const teamIds = new Set(teams.map((team) => team.id));
  const materials = data.materials.filter((item) => item.scope === 'team' && teamIds.has(item.teamId));
  return `<section class="page-content team-materials-workspace"><div class="section-heading"><div><span class="card-kicker">TEAM RESEARCH EVIDENCE</span><h2>연구팀별 자료</h2><p class="muted-copy">현재 수업의 팀에만 적용됩니다. 다른 팀의 문서 검색에는 섞이지 않습니다.</p></div></div><form class="material-upload-inline team-material-upload" data-material-scope="team" data-project-id="${esc(project.id)}"><input name="name" required placeholder="자료 이름"><select name="teamId" required aria-label="적용 연구팀">${teams.map((team) => `<option value="${esc(team.id)}">${esc(team.className || '')} · ${esc(team.name)}</option>`).join('')}</select><input name="file" type="file" accept=".pdf,.docx,.txt,.csv,.md,.json" required><select name="materialType"><option value="team-research">연구팀 자료</option><option value="evaluation">팀별 평가 기준</option><option value="report-template">팀 보고서 양식</option><option value="project-guide">팀 추가 안내</option></select><label class="material-share-toggle"><input name="shareWithStudents" type="checkbox"> 학생에게도 공개</label><button class="small-outline">AI 자료 등록</button><small>AI가 항상 참고합니다. 학생 공개를 선택하면 해당 팀 학생도 파일을 열어볼 수 있습니다.</small></form>${materials.length ? materialList(materials) : '<p class="empty-materials">아직 등록된 팀별 자료가 없습니다.</p>'}</section>`;
}

function roomTeamCard(team) {
  const students = (studentsData?.students || []).filter((student) => student.projectId === team.projectId && (!team.classId || student.classId === team.classId) && !student.disabled);
  const recentJoin = team.roomEntries?.at(-1);
  const members = (team.members || []).map((member) => member.name).filter(Boolean);
  const searchable = [team.name, team.topic, team.field, team.researchType, team.stage?.current, ...members].join(' ').toLocaleLowerCase();
  const confirmedProfile = Boolean(team.profileSetupCompleted && team.topic && team.topic !== '미정');
  const topicLabel = confirmedProfile ? team.topic : '연구 주제는 팀원 중 한 명이 정한 뒤 여기에 표시됩니다.';
  return `<article class="managed-team-entry team-room-card" data-team-id="${esc(team.id)}" data-team-search="${esc(searchable)}"><header class="team-room-card-heading"><span class="field-tag">${esc(team.field || '분야 미정')}</span><span class="state-badge ${team.roomActive ? 'state-good' : 'state-guide'}">${team.roomActive ? '코드 활성' : '코드 중지'}</span></header><div class="team-room-identity"><h3>${team.demo ? '<span class="team-demo-label">예시 · </span>' : ''}${esc(team.name)}</h3><p data-team-topic class="${confirmedProfile ? '' : 'team-topic-not-set'}">${esc(topicLabel)}</p><small>${esc(team.projectName || '')} · ${esc(team.className || '')}</small></div><div class="team-room-facts"><div><span>팀원 ${team.members.length}명</span><p>${members.length ? members.map(esc).join(' · ') : '배정된 팀원이 없습니다.'}</p></div></div><section class="room-code-box"><div><span>학생 입장 코드</span><small>${team.roomCode ? '학생에게 이 코드를 전달해 주세요' : '아직 발급되지 않았습니다'}</small></div><div class="room-code-value"><code>${esc(team.roomCode || '미발급')}</code><button type="button" class="room-code-copy" data-copy-room="${esc(team.id)}" aria-label="${esc(team.name)} 입장 코드 복사">복사</button></div><small class="room-code-recent">${recentJoin ? `최근 입장 ${esc(recentJoin.studentName)} · ${fmt(recentJoin.joinedAt)}` : `입장 사용 ${team.roomJoinCount || 0}회`}</small></section><div class="team-room-card-actions"><button type="button" class="primary-button" data-team-members-open="${esc(team.id)}" aria-label="${esc(team.name)} 팀원 편성">팀원 편성</button><button type="button" class="small-outline" data-rotate-room="${esc(team.id)}" aria-label="${esc(team.name)} 코드 재발급">코드 재발급</button></div><details class="member-manage-details" data-team-members-panel="${esc(team.id)}"><summary>팀원 배정 관리 · ${team.members.length}명</summary><form data-team-member-form="${esc(team.id)}" class="member-manage-form">${students.map((student) => `<label><input type="checkbox" name="studentIds" value="${esc(student.id)}" ${student.teamId === team.id ? 'checked' : ''} ${student.teamId && student.teamId !== team.id ? 'disabled' : ''}> ${esc(student.studentNumber)} · ${esc(student.name)}${student.teamId && student.teamId !== team.id ? ` — ${esc(student.teamName)} 소속` : ''}</label>`).join('') || '<small>이 학급에 등록된 학생 계정이 없습니다.</small>'}<button class="primary-button">팀원 배정 저장</button><button type="button" class="team-room-secondary" data-room-toggle="${esc(team.id)}" data-active="${team.roomActive}">${team.roomActive ? '입장 코드 중지' : '입장 코드 활성화'}</button><button type="button" class="team-room-delete" data-delete-team="${esc(team.id)}">빈 연구팀 방 삭제</button></form></details></article>`;
}

const roomTeamCardBeforeDeleteControl = roomTeamCard;
roomTeamCard = (team) => roomTeamCardBeforeDeleteControl(team).replace('</header>', `<button type="button" class="team-room-delete-x" data-delete-team="${esc(team.id)}" aria-label="${esc(team.name)} 연구팀 삭제" title="${esc(team.name)} 연구팀 삭제">×</button></header>`);

function renderCoursesLegacyCurrent() {
  return '';
  const projects = data.projects;
  const projectOptions = projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)} · ${esc(project.year)} ${esc(project.term)}</option>`).join('');
  const classOptions = projects.flatMap((project) => project.classes.map((classItem) => `<option value="${esc(classItem.id)}" data-project="${esc(project.id)}">${esc(project.name)} · ${esc(classItem.name)}</option>`)).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / COURSE TREE</div><h1>수업 및 프로젝트</h1><p>수업 → 학급 → 연구팀 방 순서로 구성합니다. 연구팀을 만들면 고유 입장 코드가 발급됩니다.</p></div><button class="small-outline" id="clearDemoData">테스트 예시 데이터 숨기기</button></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">NEW COURSE / PROJECT</span><h2>수업 또는 프로젝트 추가</h2><form id="projectForm" class="stack-form"><label>수업·프로젝트명<input name="name" required placeholder="예: 과학과제연구"></label><div class="form-two"><label>학년도<input name="year" value="2026학년도" required></label><label>학기<select name="term"><option>1학기</option><option>2학기</option><option>연중</option></select></label></div><div class="form-two"><label>분류<select name="type"><option value="course">수업</option><option value="event">행사 / 학술제</option></select></label><label>AI 질문 횟수<input name="questionLimit" type="number" min="0" value="30"></label></div><button class="primary-button">수업 / 프로젝트 생성 <span>→</span></button></form></article><article class="panel-card"><span class="card-kicker">ADD CLASS</span><h2>수업에 학급 추가</h2><form id="classForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><div class="form-two"><label>학급명<input name="name" required placeholder="예: 3학년 7반"></label><label>학년<input name="grade" placeholder="예: 3학년"></label></div><div class="form-two"><label>예상 팀 수<input name="expectedTeams" type="number" min="1" value="13"></label><label>팀별 최대 인원<input name="membersAllowed" type="number" min="1" value="5"></label></div><button class="primary-button">학급 추가 <span>→</span></button></form></article></div><div class="section-heading"><div><span class="card-kicker">COMMON AI KNOWLEDGE</span><h2>전체 공통 자료</h2><p class="muted-copy">모든 프로젝트의 멘토가 자동으로 참고합니다. 열람 권한은 개별 설정할 수 있습니다.</p></div></div>${projectMaterialsCard(projects[0] || { id: '', name: '' }, true)}<div class="section-heading"><div><span class="card-kicker">COURSE → CLASS → TEAM ROOM</span><h2>프로젝트 상세와 연구팀 방</h2></div></div>${projects.map((project) => `<article class="course-tree-card ${teacherSelection.projectId === project.id ? 'selected-tree' : ''}" data-project-card="${esc(project.id)}"><div class="course-tree-head"><button class="tree-title-button" data-select-project="${esc(project.id)}"><span class="project-type-tag">${project.type === 'event' ? '행사' : '수업'}</span><span><strong>${esc(project.name)}</strong><small>${esc(project.year)} · ${esc(project.term)} · ${project.classes.length}개 학급 · ${data.teams.filter((team) => team.projectId === project.id).length}팀</small></span></button><button class="small-outline" data-edit-project="${esc(project.id)}">수정</button></div><div class="course-tree-classes">${project.classes.map((classItem) => { const teams = data.teams.filter((team) => team.projectId === project.id && team.classId === classItem.id); const eligible = (studentsData?.students || []).filter((student) => student.projectId === project.id && student.classId === classItem.id && !student.teamId && !student.disabled); return `<section class="class-tree-card ${teacherSelection.classId === classItem.id ? 'selected-tree' : ''}"><div class="class-tree-head"><button class="tree-title-button" data-select-class="${esc(classItem.id)}" data-project-id="${esc(project.id)}"><span class="class-tree-icon">▦</span><span><strong>${esc(classItem.name)}</strong><small>${classItem.studentAccounts ?? classItem.registeredStudents}명 계정 · ${classItem.unassignedStudents ?? 0}명 미배정 · ${classItem.registeredTeams}/${classItem.expectedTeams}팀 · ${classItem.pendingTeams}팀 대기</small></span></button><span class="field-distribution">${Object.entries(classItem.fieldCounts || {}).map(([field, count]) => `<span>${esc(field)} ${count}</span>`).join('')}</span></div><div class="managed-team-list">${teams.map(roomTeamCard).join('') || '<p class="empty-state">아직 배정된 연구팀이 없습니다.</p>'}</div><details class="team-create-details"><summary>＋ 연구팀 추가 · 학생 직접 배정</summary><form class="team-create-form" data-team-form data-project-id="${esc(project.id)}" data-class-id="${esc(classItem.id)}"><input name="name" required placeholder="연구팀 이름 (예: 화학 1팀)"><select name="field">${fieldOptions.map((field) => `<option>${field}</option>`).join('')}</select><select name="researchType"><option>실험 연구</option><option>문헌 연구</option><option>제작·공학 연구</option><option>조사 연구</option></select><select name="studentIds" multiple size="3" aria-label="팀원 선택">${eligible.map((student) => `<option value="${esc(student.id)}">${esc(student.studentNumber)} · ${esc(student.name)}</option>`).join('')}</select><button class="primary-button">연구팀 방 만들고 코드 발급 <span>→</span></button><small>Ctrl/⌘ 키를 누르고 여러 학생을 선택할 수 있습니다. 미배정 학생 ${eligible.length}명</small></form></details></section>`; }).join('') || '<p class="empty-state">학급이 없습니다. 위에서 학급을 추가해 주세요.</p>'}</div>${projectMaterialsCard(project)}</article>`).join('')}</section>`;
}

function renderCourses() {
  const projects = data.projects;
  const project = projects.find((item) => item.id === teacherSelection.projectId) || projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const classes = project?.classes || [];
  const classItem = teacherSelection.classId ? classes.find((item) => item.id === teacherSelection.classId) : null;
  const selectedTeamsList = data.teams.filter((team) => team.projectId === project?.id && (!classItem || team.classId === classItem.id));
  const projectOptions = projects.map((item) => `<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.year)} ${esc(item.term)}</option>`).join('');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / COURSES</div><h1>수업 및 프로젝트</h1><p>수업·학급과 연구팀 구성을 계획합니다. 학생 등록과 팀 방 코드는 학생 관리 메뉴에서 운영합니다.</p></div><button class="small-outline" id="clearDemoData">테스트 예시 데이터 정리</button></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">CREATE COURSE / PROJECT</span><h2>수업 또는 프로젝트 추가</h2><form id="projectForm" class="stack-form"><label>수업·프로젝트명<input name="name" required placeholder="예: 과학과제연구"></label><div class="form-two"><label>학년도<input name="year" value="2026학년도" required></label><label>학기<select name="term"><option>1학기</option><option>2학기</option><option>연중</option></select></label></div><div class="form-two"><label>분류<select name="type"><option value="course">수업</option><option value="event">행사 / 학술제</option></select></label><label>AI 신규 질문 횟수<input name="questionLimit" type="number" min="0" value="30"></label></div><button class="primary-button">프로젝트 생성 <span>→</span></button></form></article><article class="panel-card"><span class="card-kicker">ADD CLASS</span><h2>선택한 수업에 학급 추가</h2><form id="classForm" class="stack-form"><label>수업<select name="projectId">${projectOptions}</select></label><div class="form-two"><label>학급명<input name="name" required placeholder="예: 3학년 7반"></label><label>학년<input name="grade" placeholder="예: 3학년"></label></div><div class="form-two"><label>예상 연구팀 수<input name="expectedTeams" type="number" min="1" value="13"></label><label>팀별 최대 인원<input name="membersAllowed" type="number" min="1" value="5"></label></div><button class="primary-button">학급 등록 <span>→</span></button></form></article></div><div class="section-heading"><div><span class="card-kicker">COURSE / PROJECT SELECT</span><h2>수업 및 프로젝트 목록</h2></div></div><div class="project-selector-tabs">${projects.map((item) => `<button class="project-selector-tab ${item.id === project?.id ? 'selected' : ''}" data-project-select="${esc(item.id)}"><span class="project-type-tag">${item.demo ? '예시' : item.type === 'event' ? '행사' : '수업'}</span><strong>${esc(item.name)}</strong><small>${esc(item.year)} · ${esc(item.term)} · ${item.classes.length}개 학급</small></button>`).join('')}</div><article class="project-detail-card"><div class="project-detail-head"><div><span class="card-kicker">${project?.type === 'event' ? 'EVENT PROJECT' : 'CLASSROOM COURSE'} · ${esc(project?.year)} · ${esc(project?.term)}</span><h2>${esc(project?.name || '')}</h2><p>AI 질문 한도 ${project?.settings.questionLimit || '무제한'} · 전체 팀 ${data.teams.filter((team) => team.projectId === project?.id).length}팀</p></div><button class="small-outline" data-edit-project="${esc(project?.id || '')}">수업·이용 조건 수정</button></div><div class="project-class-tabs">${project?.type === 'event' ? `<button class="class-selector-tab selected">${esc(classes[0]?.name || '연구팀 전체')}</button>` : `<button class="class-selector-tab ${!classItem ? 'selected' : ''}" data-project-class-select="">전체 학급</button>${classes.map((item) => `<button class="class-selector-tab ${item.id === classItem?.id ? 'selected' : ''}" data-project-class-select="${esc(item.id)}">${esc(item.name)} · ${item.registeredTeams}/${item.expectedTeams}팀</button>`).join('')}`}</div>${classItem ? `<div class="class-detail-strip"><span>학생 계정 <strong>${classItem.studentAccounts}</strong></span><span>미배정 학생 <strong>${classItem.unassignedStudents}</strong></span><span>예상 팀 수 <strong>${classItem.expectedTeams}</strong></span><span>팀 인원 상한 <strong>${classItem.membersAllowed}</strong></span><span>등록 코드 <strong>${esc(classItem.joinCode)}</strong></span></div>` : `<div class="class-detail-list">${classes.map((item) => `<button class="class-detail-row" data-project-class-select="${esc(item.id)}"><strong>${esc(item.name)}</strong><span>${item.studentAccounts}명 · 미배정 ${item.unassignedStudents}명 · 팀 ${item.registeredTeams}/${item.expectedTeams}</span><small>${Object.entries(item.fieldCounts || {}).map(([field, count]) => `${esc(field)} ${count}팀`).join(' · ') || '분야 현황 없음'}</small></button>`).join('') || '<p class="empty-state">아직 등록된 학급이 없습니다.</p>'}</div>`}<div class="section-heading"><div><span class="card-kicker">${esc(project?.name || '')} · ${classItem ? esc(classItem.name) : '전체 학급'} · RESEARCH TEAMS</span><h3>학급별 연구팀 구성</h3></div><button class="small-outline" data-open-student-teams>팀 편성 및 입장 코드 관리 →</button></div>${selectedTeamsList.map((team) => `<div class="project-team-summary"><span class="field-tag">${esc(team.field || '')}</span><strong>${team.demo ? '예시 · ' : ''}${esc(team.name)}</strong><span>${team.members.length}명 · ${esc(team.topic || '미정')}</span><span>${esc(team.stage.current)}</span><span>${esc(team.progressStatus || '확인 중')}</span></div>`).join('') || '<p class="empty-state">선택한 프로젝트·학급의 연구팀이 없습니다.</p>'}</div><div class="section-heading"><div><span class="card-kicker">COMMON AI KNOWLEDGE</span><h2>전체 공통 자료</h2><p class="muted-copy">모든 프로젝트 AI가 참고합니다. 열람 권한은 자료별로 독립 설정할 수 있습니다.</p></div></div>${projectMaterialsCard(projects[0] || { id: '', name: '' }, true)}<div class="section-heading"><div><span class="card-kicker">PROJECT KNOWLEDGE</span><h2>${esc(project?.name || '')}의 프로젝트별 자료</h2><p class="muted-copy">선택된 프로젝트에만 AI 참고 자료를 전달합니다.</p></div></div>${projectMaterialsCard(project || { id: '', name: '' }, false)}</section>`;
}

function renderCoursesWorkspace() {
  const projects = data.projects;
  const project = projects.find((item) => item.id === teacherSelection.projectId) || projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const projectOptions = projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project?.id ? 'selected' : ''}>${esc(item.name)} · ${esc(item.year)} · ${esc(item.term)}</option>`).join('');
  const settings = project?.settings || {};
  return `<section class="page-content course-admin-page"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / COURSE SETTINGS</div><h1>수업 및 프로젝트</h1><p>수업을 개설하고 AI 연구 지도 환경과 자료를 설정합니다. 학생·학급·연구팀 편성은 학생 관리 메뉴에서 진행합니다.</p></div></div><div class="course-workflow-note"><span>업무 흐름</span><p>① 수업·AI 환경 설정 <i>→</i> ② 학생 관리에서 학급·명단 등록 <i>→</i> ③ 연구팀 편성 및 입장 코드 발급</p><button type="button" class="small-outline" data-go="students">학생·연구팀 관리 열기 →</button></div><div class="course-management-grid"><article class="panel-card course-create-card"><span class="card-kicker">CREATE COURSE / PROJECT</span><h2>수업 또는 프로젝트 개설</h2><form id="courseCreateForm" class="stack-form"><label>수업·프로젝트명<input name="name" required maxlength="100" placeholder="예: 과학과제연구"></label><div class="form-two"><label>학년도<input name="year" value="2026학년도" required></label><label>학기<select name="term"><option>1학기</option><option>2학기</option><option>연중</option></select></label></div><label>유형<select name="type"><option value="course">수업</option><option value="event">프로젝트 / 학술제</option></select></label><button class="primary-button">수업 개설 <span>→</span></button></form></article><article class="panel-card course-settings-card"><div class="course-settings-heading"><div><span class="card-kicker">COURSE-SCOPED AI</span><h2>수업별 AI 이용 조건</h2></div><span class="scope-chip project-scope">선택 수업에만 적용</span></div><label class="course-project-picker">설정할 수업<select id="courseProjectPicker">${projectOptions}</select></label>${project ? `<form id="courseSettingsForm" class="course-settings-form" data-project-id="${esc(project.id)}"><label class="setting-field"><span><strong>수업 기본 정보</strong><small>이름, 학년도, 학기, 유형을 수정합니다.</small></span></label><div class="form-two"><label>수업명<input name="name" value="${esc(project.name)}" required></label><label>학년도<input name="year" value="${esc(project.year)}" required></label></div><div class="form-two"><label>학기<input name="term" value="${esc(project.term)}" required></label><label>유형<select name="type"><option value="course" ${project.type !== 'event' ? 'selected' : ''}>수업</option><option value="event" ${project.type === 'event' ? 'selected' : ''}>프로젝트 / 학술제</option></select></label></div><label class="setting-field"><span><strong>AI 신규 질문 허용 횟수</strong><small>팀 기준 누적 횟수 · 0은 제한 없음</small></span><input name="questionLimit" type="number" min="0" max="1000" value="${Number(settings.questionLimit) || 0}"></label><label class="setting-field"><span><strong>후속 질문 허용 횟수</strong><small>대화 한 건에서 이어가는 질문 수 · 0은 제한 없음</small></span><input name="followupLimit" type="number" min="0" max="30" value="${Number(settings.followupLimit ?? 5)}"></label><label class="setting-field"><span><strong>비활동 확인 기준</strong><small>이 기간이 지나면 교사 확인 목록에 표시합니다.</small></span><span class="setting-inline-input"><input name="inactiveDays" type="number" min="1" max="90" value="${Number(settings.inactiveDays) || 7}">일</span></label><div class="course-setting-toggles"><label><input name="saveHistory" type="checkbox" ${settings.saveHistory !== false ? 'checked' : ''}><span><strong>대화 기록 저장</strong><small>대화·첨부를 기존 팀 기록에 보관합니다.</small></span></label><label><input name="autoStageAnalysis" type="checkbox" ${settings.autoStageAnalysis !== false ? 'checked' : ''}><span><strong>연구 단계 자동 분석</strong><small>학생 질문 뒤 연구 단계를 갱신합니다.</small></span></label><label><input name="teamMemory" type="checkbox" ${settings.teamMemory !== false ? 'checked' : ''}><span><strong>연구팀별 AI 기억</strong><small>팀의 결정·미해결·다음 단계를 이어서 참고합니다.</small></span></label></div><button class="primary-button">수업 정보와 AI 설정 저장 <span>✓</span></button></form>` : '<p class="empty-state">먼저 수업 또는 프로젝트를 개설해 주세요.</p>'}</article></div><section class="course-materials-section"><div class="section-heading"><div><span class="card-kicker">COMMON KNOWLEDGE</span><h2>전체 공통 자료</h2><p class="muted-copy">모든 수업·프로젝트에서 사용할 기본 연구 지도 자료입니다.</p></div></div>${projectMaterialsCard({ id: '', name: '' }, true)}</section><section class="course-materials-section project-materials-workspace"><div class="section-heading"><div><span class="card-kicker">PROJECT MATERIALS</span><h2>수업별 자료</h2><p class="muted-copy">선택한 수업에만 적용되는 평가 기준, 보고서 양식, 수업 안내 자료를 관리합니다.</p></div></div><label class="course-project-picker">자료를 관리할 수업<select id="projectMaterialPicker">${projectOptions}</select></label>${project ? projectMaterialsCard(project) : '<p class="empty-state">수업을 개설하면 자료를 등록할 수 있습니다.</p>'}</section></section>`;
}

function renderCourseTabs() {
  const projects = data.projects;
  const project = projects.find((item) => item.id === teacherSelection.projectId) || projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const projectOptions = projects.map((item) => `<option value="${esc(item.id)}" ${item.id === project?.id ? 'selected' : ''}>${esc(item.name)} · ${esc(item.year)} · ${esc(item.term)}</option>`).join('');
  const settings = project?.settings || {};
  const tabs = [['create', '수업 개설'], ['settings', '수업별 AI 이용 조건'], ['common', '공통 자료 탑재'], ['project-materials', '수업별 자료 탑재']];
  let panel = '';
  if (courseManagementTab === 'create') panel = `<div class="course-workflow-note"><span>업무 흐름</span><p>수업을 개설한 뒤 학생 관리에서 학급과 명단을 등록하고, 연구팀을 편성해 입장 코드를 발급합니다.</p><button type="button" class="small-outline" data-go="students">학생 관리 열기 →</button></div><article class="panel-card course-create-card course-tab-panel"><span class="card-kicker">CREATE COURSE / PROJECT</span><h2>수업 또는 프로젝트 개설</h2><form id="courseCreateForm" class="stack-form"><label>수업·프로젝트명<input name="name" required maxlength="100" placeholder="예: 과학과제연구"></label><div class="form-two"><label>학년도<input name="year" value="2026학년도" required></label><label>학기<select name="term"><option>1학기</option><option>2학기</option><option>연중</option></select></label></div><label>유형<select name="type"><option value="course">수업</option><option value="event">프로젝트 / 학술제</option></select></label><button class="primary-button">수업 개설 <span>→</span></button></form></article><section class="course-list-section course-tab-panel"><div class="section-heading"><div><span class="card-kicker">OPENED COURSES · ${projects.length}</span><h2>개설된 수업 목록</h2><p class="muted-copy">수업 기본 정보는 언제든 수정할 수 있습니다. 변경해도 학급·학생·연구팀 기록은 유지됩니다.</p></div></div>${projects.length ? `<div class="course-list-grid">${projects.map((item) => `<article class="course-list-card"><div class="course-list-card-head"><div><span class="scope-chip ${item.type === 'event' ? 'global-scope' : 'project-scope'}">${item.type === 'event' ? '프로젝트' : '수업'}</span><h3>${esc(item.name)}</h3><p>${esc(item.year || '')} · ${esc(item.term || '')}</p></div><button type="button" class="small-outline" data-course-edit-toggle="${esc(item.id)}">수정</button></div><div class="course-list-card-meta"><span>학급 <b>${item.classes?.length || 0}</b></span><span>연구팀 <b>${data.teams.filter((team) => team.projectId === item.id).length}</b></span></div><form class="course-list-edit-form" data-course-edit-form="${esc(item.id)}" hidden><div class="form-two"><label>수업명<input name="name" maxlength="100" required value="${esc(item.name)}"></label><label>학년도<input name="year" maxlength="30" required value="${esc(item.year || '')}"></label></div><div class="form-two"><label>학기<input name="term" maxlength="20" required value="${esc(item.term || '')}"></label><label>유형<select name="type"><option value="course" ${item.type !== 'event' ? 'selected' : ''}>수업</option><option value="event" ${item.type === 'event' ? 'selected' : ''}>프로젝트 / 학술제</option></select></label></div><div class="course-list-edit-actions"><button type="button" class="small-outline" data-course-edit-cancel="${esc(item.id)}">취소</button><button type="submit" class="primary-button">변경 저장</button></div></form></article>`).join('')}</div>` : '<p class="empty-state">아직 개설된 수업이 없습니다. 위에서 첫 수업을 만들어 주세요.</p>'}</section>`;
  if (courseManagementTab === 'settings') panel = `<article class="panel-card course-settings-card course-tab-panel"><div class="course-settings-heading"><div><span class="card-kicker">COURSE-SCOPED AI</span><h2>수업별 AI 이용 조건</h2></div><span class="scope-chip project-scope">선택 수업에만 적용</span></div><label class="course-project-picker">설정할 수업<select id="courseProjectPicker">${projectOptions}</select></label>${project ? `<form id="courseSettingsForm" class="course-settings-form" data-project-id="${esc(project.id)}"><label class="setting-field"><span><strong>수업 기본 정보</strong><small>이름, 학년도, 학기, 유형을 수정합니다.</small></span></label><div class="form-two"><label>수업명<input name="name" value="${esc(project.name)}" required></label><label>학년도<input name="year" value="${esc(project.year)}" required></label></div><div class="form-two"><label>학기<input name="term" value="${esc(project.term)}" required></label><label>유형<select name="type"><option value="course" ${project.type !== 'event' ? 'selected' : ''}>수업</option><option value="event" ${project.type === 'event' ? 'selected' : ''}>프로젝트 / 학술제</option></select></label></div><label class="setting-field"><span><strong>AI 신규 질문 허용 횟수</strong><small>팀 기준 누적 횟수 · 0은 제한 없음</small></span><input name="questionLimit" type="number" min="0" max="1000" value="${Number(settings.questionLimit) || 0}"></label><label class="setting-field"><span><strong>후속 질문 허용 횟수</strong><small>대화 한 건에서 이어가는 질문 수 · 0은 제한 없음</small></span><input name="followupLimit" type="number" min="0" max="30" value="${Number(settings.followupLimit ?? 5)}"></label><label class="setting-field"><span><strong>비활동 확인 기준</strong><small>이 기간이 지나면 교사 확인 목록에 표시합니다.</small></span><span class="setting-inline-input"><input name="inactiveDays" type="number" min="1" max="90" value="${Number(settings.inactiveDays) || 7}">일</span></label><div class="course-setting-toggles"><label><input name="saveHistory" type="checkbox" ${settings.saveHistory !== false ? 'checked' : ''}><span><strong>대화 기록 저장</strong><small>저장하지 않을 경우 설정 이후 새 대화·첨부는 디스크에 보관하지 않습니다.</small></span></label><label><input name="autoStageAnalysis" type="checkbox" ${settings.autoStageAnalysis !== false ? 'checked' : ''}><span><strong>연구 단계 자동 분석</strong><small>학생 질문 뒤 연구 단계를 갱신합니다.</small></span></label><label><input name="teamMemory" type="checkbox" ${settings.teamMemory !== false ? 'checked' : ''}><span><strong>연구팀별 AI 기억</strong><small>팀의 결정·미해결·다음 단계를 이어서 참고합니다.</small></span></label></div><button class="primary-button">수업 정보와 AI 설정 저장 <span>✓</span></button></form>` : '<p class="empty-state">먼저 수업을 개설해 주세요.</p>'}</article>`;
  if (courseManagementTab === 'common') panel = `<section class="course-tab-panel"><div class="section-heading"><div><span class="card-kicker">COMMON KNOWLEDGE</span><h2>전체 공통 자료</h2><p class="muted-copy">모든 수업·프로젝트에서 사용할 AI 연구 지도 자료입니다. 기본 연구 지도 PDF를 복구하거나, 삭제 후 다른 공통 지침을 등록할 수 있습니다.</p></div><button type="button" class="small-outline" id="restoreDefaultGuidance">기본 연구 지도 지침 추가·복구</button></div>${projectMaterialsCard({ id: '', name: '' }, true)}</section>`;
  if (courseManagementTab === 'project-materials') panel = `<section class="course-tab-panel"><div class="section-heading"><div><span class="card-kicker">PROJECT MATERIALS</span><h2>수업별 자료</h2><p class="muted-copy">선택한 수업에만 적용되는 평가 기준, 보고서 양식, 수업 안내 자료입니다.</p></div></div><label class="course-project-picker">자료를 관리할 수업<select id="projectMaterialPicker">${projectOptions}</select></label>${project ? projectMaterialsCard(project) : '<p class="empty-state">먼저 수업을 개설해 주세요.</p>'}</section>`;
  return `<section class="page-content course-admin-page"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / COURSE SETTINGS</div><h1>수업 및 프로젝트</h1><p>수업 개설과 AI 지도 환경, 자료를 한곳에서 관리합니다.</p></div></div><div class="student-admin-tabs course-admin-tabs" role="tablist" aria-label="수업 관리 영역">${tabs.map(([id, label]) => `<button type="button" class="student-admin-tab ${courseManagementTab === id ? 'active' : ''}" role="tab" aria-selected="${courseManagementTab === id}" data-course-tab="${id}">${label}</button>`).join('')}</div>${panel}</section>`;
}

function renderMaterials() {
  const projects = data.projects;
  const globalMaterials = data.materials.filter((item) => item.scope === 'global');
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / KNOWLEDGE</div><h1>연구 자료 관리</h1><p>적용 범위와 열람 권한을 독립적으로 설정합니다. 학생에게 비공개인 자료도 AI 참고 전용으로 쓸 수 있습니다.</p></div></div><div class="management-grid"><article class="panel-card"><span class="card-kicker">UPLOAD TEACHER MATERIAL</span><h2>연구 지도 자료 등록</h2><form id="materialForm" class="stack-form"><label>자료 이름<input name="name" required maxlength="120" placeholder="예: 실험 변인 통제 안내"></label><label>파일 선택<input name="file" type="file" accept=".pdf,.txt,.csv,.md,.json" required></label><label>적용 범위<select name="scope" id="materialScope"><option value="global">전체 공통 자료</option><option value="project">특정 프로젝트 자료</option></select><span class="form-hint">전체 공통은 모든 프로젝트 멘토에 적용됩니다. 프로젝트 자료는 선택한 프로젝트 학생에게만 반영됩니다.</span></label><label id="materialProjectRow" hidden>적용 프로젝트<select name="projectId">${projects.map((project) => `<option value="${esc(project.id)}">${esc(project.name)}</option>`).join('')}</select></label><label>열람 권한<select name="access"><option value="student">학생 공개</option><option value="ai">AI 참고 전용</option><option value="teacher">교사 전용</option></select></label><p class="form-hint">PDF, TXT, CSV, MD, JSON · 파일당 최대 2MB. 텍스트 추출이 가능한 파일은 AI 답변 근거에 포함됩니다.</p><button class="primary-button">자료 등록 <span>↑</span></button></form></article><article class="panel-card knowledge-principles"><span class="card-kicker">AI REFERENCE POLICY</span><h2>자료 적용 원칙</h2><div class="knowledge-rule"><span>01</span><div><strong>기본 연구 지도 지식</strong><small>탐구 설계·연구 윤리 등 공통 기준으로 모든 답변에 적용</small></div></div><div class="knowledge-rule"><span>02</span><div><strong>전체 공통 자료</strong><small>새 프로젝트에도 자동 적용되는 교사 제공 기준</small></div></div><div class="knowledge-rule"><span>03</span><div><strong>현재 프로젝트 자료</strong><small>로그인한 학생의 프로젝트 자료만 추가 참조</small></div></div><div class="safe-note">프로젝트 평가·제출 지침이 공통 자료와 다르면 프로젝트 출처를 구분해 우선 안내합니다. 다른 프로젝트 자료는 AI 문맥에서 제외합니다.</div></article></div><div class="materials-library"><div class="section-heading"><div><span class="card-kicker">GLOBAL LIBRARY · ${globalMaterials.length}</span><h2>전체 공통 자료</h2></div><span class="scope-chip global-scope">모든 프로젝트 자동 적용</span></div>${materialList(globalMaterials)}${projects.map((project) => { const items = data.materials.filter((item) => item.scope === 'project' && item.projectId === project.id); return `<div class="section-heading project-material-heading"><div><span class="card-kicker">PROJECT LIBRARY · ${items.length}</span><h2>${esc(project.name)}</h2></div><span class="scope-chip project-scope">이 프로젝트에만 적용</span></div>${materialList(items)}`; }).join('')}</div></section>`;
}

function accessLabel(access) { return access === 'student' ? '학생 공개 + AI 참고' : 'AI 참고 전용'; }

function bindStageQuestionLimits(form, settings) {
  if (!form || $('.stage-question-limit-grid', form)) return;
  $('.course-setting-toggles', form)?.remove();
  const stageLimits = settings.stageQuestionLimits || {};
  const controls = stages.map((stage) => `<label><span>${esc(stage)}</span><input class="stage-question-limit" type="number" min="0" max="1000" step="1" data-stage="${esc(stage)}" value="${Number(stageLimits[stage] ?? 0)}" aria-label="${esc(stage)} 단계 질문 허용 횟수"></label>`).join('');
  const section = document.createElement('section'); section.className = 'stage-question-settings';
  section.innerHTML = `<p class="course-settings-always-on">대화 기록 저장 · 연구 단계 자동 분석 · 연구팀별 AI 기억은 모든 수업에서 기본으로 제공됩니다.</p><div class="stage-question-heading"><div><strong>연구 단계별 질문 분배</strong><small>총 신규 질문 허용 횟수를 각 단계에 나누어 배정합니다. 합계가 총 횟수와 일치해야 저장할 수 있습니다. 총 횟수 0은 무제한이며 단계별 배분도 모두 0이어야 합니다.</small></div><button type="button" class="stage-auto-distribute" data-stage-auto-distribute>자동 균등 분배</button></div><div class="stage-question-limit-grid">${controls}</div><div class="stage-allocation-status" id="stageAllocationStatus" role="status" aria-live="polite"></div>`;
  const card = form.closest('.course-settings-card');
  const oldSubmit = $('button.primary-button', card);
  oldSubmit?.remove();
  const submit = document.createElement('button');
  submit.type = 'submit'; submit.className = 'primary-button'; submit.innerHTML = '수업 정보와 AI 설정 저장 <span>✓</span>';
  form.append(section);
  form.append(submit);
  const totalInput = $('[name="questionLimit"]', form);
  const updateAllocationStatus = () => {
    const total = Math.max(0, Number(totalInput?.value) || 0);
    const allocation = $$('.stage-question-limit', form).reduce((sum, input) => sum + Math.max(0, Number(input.value) || 0), 0);
    const remaining = total - allocation;
    const valid = total === 0 ? allocation === 0 : remaining === 0;
    const status = $('#stageAllocationStatus', form);
    if (status) {
      if (total === 0 && allocation === 0) { status.className = 'stage-allocation-status valid'; status.textContent = '신규 질문 제한 없음 · 단계별 배분도 제한 없음'; }
      else if (remaining > 0) { status.className = 'stage-allocation-status warning'; status.textContent = `단계별 배분 ${allocation} / ${total}회 · ${remaining}회 남음`; }
      else if (remaining < 0) { status.className = 'stage-allocation-status warning'; status.textContent = `단계별 배분 ${allocation} / ${total}회 · ${Math.abs(remaining)}회 초과`; }
      else { status.className = 'stage-allocation-status valid'; status.textContent = `단계별 배분 합계 ${allocation} / ${total}회 · 배분 완료`; }
    }
    if (submit) { submit.disabled = !valid; submit.title = valid ? '' : '총 질문 허용 횟수와 연구 단계별 배분 합계를 맞춰 주세요.'; }
    form.dataset.stageAllocationValid = String(valid);
  };
  totalInput?.addEventListener('input', updateAllocationStatus);
  $$('.stage-question-limit', form).forEach((input) => input.addEventListener('input', updateAllocationStatus));
  $('[data-stage-auto-distribute]', section)?.addEventListener('click', () => {
    const total = Math.max(0, Math.min(1000, Math.floor(Number(totalInput?.value) || 0)));
    const each = Math.floor(total / stages.length);
    const remainder = total % stages.length;
    $$('.stage-question-limit', section).forEach((input, index) => {
      input.value = String(total === 0 ? 0 : each + (index < remainder ? 1 : 0));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    updateAllocationStatus();
  });
  updateAllocationStatus();
}
function materialList(items) {
  if (!items.length) return '<div class="empty-materials">등록된 자료가 없습니다.</div>';
  return `<div class="material-table">${items.map((item) => `<div class="material-row"><span class="file-icon ${item.type === 'PDF' ? 'pdf' : 'doc'}">${esc(item.type)}</span><div class="material-name"><strong>${esc(item.name)} ${item.builtInKey ? '<span class="built-in-guidance-badge">기본 지침 · 삭제 가능</span>' : ''}</strong><small>${esc(item.filename)} · ${esc(item.size)} · ${esc(item.materialType || '자료')}</small></div><span class="scope-chip ${item.scope === 'global' ? 'global-scope' : 'project-scope'}">${item.scope === 'global' ? '전체 공통' : item.scope === 'team' ? esc(item.teamName || '연구팀') : esc(item.projectName || '프로젝트')}</span><span class="ai-reference-fixed">AI 참고</span><label class="material-share-toggle"><input type="checkbox" data-material-public="${esc(item.id)}" ${item.access === 'student' ? 'checked' : ''}> 학생 공개</label><a class="material-download-link" href="${esc(item.downloadUrl || `/api/materials/${item.id}/file`)}" target="_blank" rel="noopener">원본 열기</a><span class="material-date">수정 ${fmt(item.updatedAt)}</span>${item.builtInKey ? '' : `<button class="icon-quiet" data-material-edit="${esc(item.id)}" aria-label="자료 수정">수정</button>`}<button class="icon-quiet delete-quiet" data-material-delete="${esc(item.id)}" aria-label="자료 삭제">삭제</button></div>`).join('')}</div>`;
}

function renderProcessLegacy() {
  const search = processSearchValue;
  const teams = data.teams.filter((team) => `${team.name} ${team.projectName} ${team.className} ${team.topic} ${team.field}`.toLowerCase().includes(search.toLowerCase()));
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / PROCESS</div><h1>연구 과정 관리</h1><p>대화, 첨부 자료, 단계 분석과 판단 근거를 연구팀 단위로 확인합니다.</p></div><label class="process-search"><span>⌕</span><input id="processSearch" value="${esc(search)}" placeholder="팀, 학급, 주제 검색"></label></div><div class="process-overview"><span>대상 팀 <strong>${teams.length}</strong></span><span>단계 확인 중 <strong>${teams.filter((team) => team.stage.current === '단계 확인 중').length}</strong></span><span>해결 필요 기록 <strong>${teams.filter((team) => team.stage.unresolved || team.unresolved).length}</strong></span></div><div class="process-team-grid">${teams.map((team) => `<article class="process-team-card"><div class="process-team-top"><span class="field-tag">${esc(team.field || '분야 미정')}</span><span class="team-context">${esc(team.projectName)} · ${esc(team.className)}</span></div><h2>${esc(team.name)}</h2><p class="process-topic">${esc(team.topic || '주제 미정')}</p><div class="process-stage"><div><small>AI 판단 현재 단계</small><strong>${esc(team.stage.current)}</strong></div><span class="confidence-pill ${team.stage.current === '단계 확인 중' ? 'uncertain' : ''}">${team.stage.confidence ? `${Math.round(team.stage.confidence * 100)}%` : '근거 부족'}</span></div><div class="process-progress">${stages.map((stage, index) => `<i class="${stageIndex(team.stage.current) >= index ? 'filled' : ''}" title="${esc(stage)}"></i>`).join('')}</div><div class="process-evidence"><span>판단 근거</span><p>${esc(team.stage.reason || '기록 부족 · 단계 확인 중')}</p></div><div class="process-issue"><span>미해결 문제</span><p>${esc(team.stage.unresolved || team.unresolved || '기록된 문제 없음')}</p></div><div class="process-card-bottom"><span>질문 ${team.questionCount}건 · ${fmt(team.lastActivity)}</span><button class="detail-button" data-team-details="${esc(team.id)}">과정 상세 보기</button></div></article>`).join('') || '<p class="empty-state">조건에 맞는 연구팀이 없습니다.</p>'}</div><div id="teamDetail"></div></section>`;
}

function renderGrowthLegacy() {
  const teams = (growthData?.teams || []).filter((team) => team.members.length);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENT GROWTH</div><h1>학생 성장 분석</h1><p>저장된 질문·첨부·단계 이력에 근거한 초안을 생성합니다. 모든 결과는 교사 검토가 필요합니다.</p></div></div><div class="growth-warning">AI가 기록에 없는 행동이나 역량을 추측하지 않도록 설계했습니다. 초안은 생활기록부에 바로 제출하지 말고 실제 수업 관찰과 대조해 주세요.</div><div class="growth-team-list">${teams.map((team) => `<article class="growth-team-card"><div class="growth-team-heading"><div><span class="field-tag">${esc(team.field || '')}</span><h2>${esc(team.name)}</h2><p>${esc(team.projectName)} · ${esc(team.className)} · ${esc(team.topic)}</p></div><span class="question-total">팀 질문 ${team.questionCount}건</span></div><div class="growth-member-list">${team.members.map((member) => { const draft = member.draft; return `<div class="growth-member"><span class="avatar student-avatar">${esc(member.name.slice(0, 1))}</span><div class="growth-member-info"><strong>${esc(member.name)} <small>${esc(member.studentNumber || '')}${member.representative ? ' · 대표' : ''}</small></strong><span>개인 질문 ${member.questionCount}건 · 최근 활동 ${fmt(member.lastActive)}</span></div><button class="small-outline generate-growth" data-team-id="${esc(team.id)}" data-member-id="${esc(member.id)}">${draft ? '새 분석 만들기' : '성장 분석 생성'}</button></div>${draft ? `<details class="growth-draft" open><summary>검토용 초안 · ${fmt(draft.updatedAt || draft.createdAt)} · ${draft.status === 'teacher-reviewed' ? '교사 수정 저장됨' : '교사 검토 필요'}</summary><textarea class="growth-draft-editor" data-draft-id="${esc(draft.id)}">${esc(draft.content)}</textarea><button class="small-outline save-growth-draft" data-draft-id="${esc(draft.id)}">교사 수정 내용 저장</button></details>` : ''}`; }).join('')}</div></article>`).join('') || '<p class="empty-state">승인된 연구팀이 없습니다.</p>'}</div></section>`;
}

function renderTeacherDashboardLegacyCurrent() {
  const { metrics } = data;
  const latestQuestions = [...data.teams].filter((team) => team.lastQuestion).sort((a, b) => new Date(b.lastQuestion.createdAt) - new Date(a.lastQuestion.createdAt)).slice(0, 5);
  const attention = data.teams.filter((team) => team.status === 'pending' || team.stage.current === '단계 확인 중' || team.unresolved).slice(0, 6);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / OVERVIEW</div><h1>대시보드</h1><p>수업·학급·연구팀의 최신 상태를 함께 확인합니다.</p></div></div><div class="dashboard-metrics"><article><span>수업 / 프로젝트</span><strong>${metrics.projects}<small>개</small></strong><small class="metric-foot">담당 수업 및 행사</small></article><article><span>학급 / 연구팀</span><strong>${metrics.classes}<small>학급 · ${metrics.teams}팀</small></strong><small class="metric-foot">계정 배정 및 팀 방</small></article><article class="metric-attention"><span>확인 필요</span><strong>${metrics.attention}<small>팀</small></strong><small class="metric-foot">등록·문제·단계 근거 확인</small></article><article><span>학생 주요 질문</span><strong>${metrics.questions}<small>건</small></strong><small class="metric-foot">저장된 질문 기록</small></article></div><div class="dashboard-primary-grid"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">COURSE → CLASS → TEAM</span><h2>수업 및 프로젝트 분류</h2></div><button class="filter-button" data-go="courses">수업 관리 →</button></div>${hierarchyTree()}</article><div class="dashboard-side-stack"><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT QUESTIONS</span><h2>최근 주요 질문</h2></div><button class="filter-button" data-go="process">대화 기록 →</button></div><div class="activity-list">${latestQuestions.map((team) => `<button class="recent-question" data-question-team="${esc(team.id)}"><strong>${esc(team.lastQuestion.authorName || '학생')} · ${esc(team.name)}</strong><span>${esc(team.lastQuestion.content)}</span><small>${esc(team.projectName)} · ${fmt(team.lastQuestion.createdAt)}</small></button>`).join('') || '<p class="empty-state">아직 저장된 질문이 없습니다.</p>'}</div></article><article class="dashboard-table-card"><div class="table-title"><div><span class="card-kicker">RECENT ACTIVITY</span><h2>최근 활동 및 단계 변경</h2></div><button class="filter-button" data-go="process">전체 보기 →</button></div><div class="activity-list">${data.recentActivities.slice(0, 5).map((activity) => `<div class="activity-item"><span class="activity-dot"></span><span><strong>${esc(activity.message)}</strong><small>${fmt(activity.createdAt)}</small></span></div>`).join('') || '<p class="empty-state">아직 기록된 활동이 없습니다.</p>'}</div></article></div></div><article class="dashboard-table-card priority-card"><div class="table-title"><div><span class="card-kicker">TEACHER ATTENTION</span><h2>확인할 연구팀</h2></div><button class="filter-button" data-go="process">연구 과정 관리 →</button></div>${teamTable(attention)}</article></section>`;
}

function selectedTeams() {
  return filterTeamsBySelection(data.teams);
}

function selectedScope() {
  const normalized = normalizeTeamScope(teacherSelection);
  const { projectId, classId, classProjectId, allProjects, teamId } = normalized;
  const project = !allProjects ? data.projects.find((item) => item.id === projectId) : null;
  const selectedTeam = teamId ? data.teams.find((team) => team.id === teamId) : null;
  const selectedClass = classId ? data.projects.find((item) => item.id === classProjectId)?.classes.find((item) => item.id === classId) : null;
  return { projectId, allProjects, classProjectId, classId, project, selectedClass, selectedTeam, teamId };
}

function analyticsSelectionForProject(projectId, classId = '') {
  return { projectId: projectId || ALL_PROJECTS, classId: classId || '', classProjectId: '', teamId: '' };
}

function filterTeamsBySelection(teams) {
  return filterTeamsToScope(teams, teacherSelection);
}

function renderUnifiedAnalyticsSelectors(kind, sourceTeams = data.teams, visibleCount = null) {
  const scope = selectedScope();
  const scopedProjects = scope.allProjects ? data.projects : data.projects.filter((item) => item.id === scope.projectId);
  const classes = scopedProjects.flatMap((project) => project.classes.map((classItem) => ({ ...classItem, projectId: project.id, projectName: project.name, projectType: project.type })));
  const eventProjects = scopedProjects.filter((project) => project.type === 'event');
  const eventGroups = scope.allProjects ? eventProjects.map((project) => ({ projectId: project.id, projectName: project.name, id: `event::${project.id}`, name: '등록 연구팀 전체', projectType: 'event-group' })) : [];
  const classChoices = [...classes, ...eventGroups];
  const teams = sourceTeams.filter((team) => (!scope.allProjects ? team.projectId === scope.projectId : true)
    && (!scope.classId || (team.classId === scope.classId && (!scope.classProjectId || team.projectId === scope.classProjectId))));
  const selectedClassValue = scope.classId ? (scope.allProjects ? `${scope.classProjectId}::${scope.classId}` : scope.classId) : scope.allProjects && scope.classProjectId && data.projects.find((item) => item.id === scope.classProjectId)?.type === 'event' ? `event::${scope.classProjectId}` : '';
  const projectOptions = `<option value="${ALL_PROJECTS}" ${scope.allProjects ? 'selected' : ''}>전체 수업 및 프로젝트</option>${data.projects.map((item) => `<option value="${esc(item.id)}" ${item.id === scope.projectId ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}`;
  const classOptions = classChoices.map((item) => {
    const value = item.projectType === 'event-group' ? `event::${item.projectId}` : scope.allProjects ? `${item.projectId}::${item.id}` : item.id;
    return `<option value="${esc(value)}" ${value === selectedClassValue ? 'selected' : ''}>${scope.allProjects ? `${esc(item.projectName)} · ` : ''}${esc(item.name)}</option>`;
  }).join('');
  const scopedEvent = scope.project?.type === 'event';
  const scopedEventHasClasses = scopedEvent && classes.some((item) => item.projectId === scope.projectId);
  const growthStudents = kind === 'growth' ? filterTeamsBySelection((growthData?.teams || []).filter((team) => team.members?.length)).flatMap((team) => team.members.map((member) => ({ ...member, teamId: team.id, teamName: team.name }))) : [];
  const growthStudentFilter = kind === 'growth' ? `<label>학생<select id="growthStudentSelect"><option value="">선택 범위의 전체 학생</option>${growthStudents.map((student) => { const value = `${student.teamId}::${student.id}`; return `<option value="${esc(value)}" ${value === growthSelectedStudentId ? 'selected' : ''}>${esc(student.name)}${student.studentNumber ? ` · ${esc(student.studentNumber)}` : ''} · ${esc(student.teamName)}</option>`; }).join('')}</select></label>` : '';
  return `<div class="dashboard-filter-bar unified-analytics-filter" data-unified-filter="${kind}"><label>수업 / 프로젝트<select id="${kind}ProjectSelect">${projectOptions}</select></label><label>${scope.allProjects ? '학급 / 프로젝트 연구팀' : scopedEvent ? '학술제 학급 / 연구팀' : '학급'}<select id="${kind}ClassSelect"><option value="">${scope.allProjects ? '전체 프로젝트 · 모든 학급 / 등록 연구팀' : scopedEvent ? (scopedEventHasClasses ? '학술제 전체 학급 / 연구팀' : '프로젝트에 등록된 전체 연구팀') : '전체 학급 · 모든 연구 주제'}</option>${classOptions}</select></label><label>연구팀<select id="${kind}TeamSelect"><option value="">선택 범위의 전체 연구팀</option>${teams.map((team) => `<option value="${esc(team.id)}" ${team.id === scope.teamId ? 'selected' : ''}>${scope.allProjects ? `${esc(team.projectName)} · ` : ''}${esc(team.className || classes.find((item) => item.id === team.classId)?.name || '')} · ${esc(team.name)} · ${esc(team.topic || '주제 미정')}</option>`).join('')}</select></label>${growthStudentFilter}<span class="filter-result-count">표시 ${visibleCount ?? filterTeamsBySelection(sourceTeams).length}팀</span></div>`;
}

function renderScopeTabs() {
  const project = data.projects.find((item) => item.id === teacherSelection.projectId) || data.projects[0];
  if (project && !teacherSelection.projectId) teacherSelection.projectId = project.id;
  const classTabs = project?.classes || [];
  return `<div class="scope-tab-shell"><div class="scope-project-tabs" role="tablist" aria-label="수업 및 프로젝트">${data.projects.map((item) => `<button type="button" role="tab" aria-selected="${item.id === project?.id}" class="scope-project-tab ${item.id === project?.id ? 'selected' : ''}" data-scope-project="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>${project?.type !== 'event' ? `<div class="scope-class-tabs" role="tablist" aria-label="학급"><button type="button" role="tab" aria-selected="${!teacherSelection.classId}" class="scope-class-tab ${!teacherSelection.classId ? 'selected' : ''}" data-scope-class="">전체 학급</button>${classTabs.map((item) => `<button type="button" role="tab" aria-selected="${teacherSelection.classId === item.id}" class="scope-class-tab ${teacherSelection.classId === item.id ? 'selected' : ''}" data-scope-class="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>` : `<div class="scope-class-tabs"><span class="scope-class-tab event-scope-tab">${esc(classTabs[0]?.name || '전체 연구팀')}</span></div>`}</div>`;
}

async function loadProcessDiagnostics() {
  const requestSequence = ++processDiagnosticRequestSequence;
  const scope = selectedScope();
  let targetProjects = scope.allProjects ? data.projects : data.projects.filter((item) => item.id === scope.projectId);
  if (scope.classId && scope.classProjectId) targetProjects = targetProjects.filter((item) => item.id === scope.classProjectId);
  if (scope.teamId) {
    const chosenTeam = data.teams.find((item) => item.id === scope.teamId);
    targetProjects = targetProjects.filter((item) => item.id === chosenTeam?.projectId);
  }
  const requests = targetProjects.map((project) => {
    const classId = scope.classId && (!scope.classProjectId || scope.classProjectId === project.id) ? scope.classId : '';
    const teamId = scope.teamId && data.teams.find((team) => team.id === scope.teamId)?.projectId === project.id ? scope.teamId : '';
    const query = new URLSearchParams({ projectId: project.id, classId, ...(teamId ? { teamId } : {}) });
    return api(`/api/teacher/research-diagnostics?${query}`);
  });
  const bundles = await Promise.all(requests);
  const teams = bundles.flatMap((bundle) => bundle.teams || []);
  const metrics = {
    totalTeams: teams.length,
    progressing: teams.filter((team) => team.diagnostic?.progress?.status === '기록상 진행').length,
    supportNeeded: teams.filter((team) => ['지도 확인 권장', '정체 가능성 확인', '기록 부족'].includes(team.diagnostic?.progress?.status) || team.diagnostic?.difficulties?.length).length,
    ethicsReview: teams.filter((team) => team.diagnostic?.ethics?.length).length,
    safetyReview: teams.filter((team) => team.diagnostic?.safety?.length).length,
    stalledTeams: teams.filter((team) => team.diagnostic?.progress?.stalledStage).length
  };
  const grouped = new Map();
  for (const bundle of bundles) for (const group of bundle.comparison || []) {
    const comparisonKey = scope.allProjects ? `${bundle.project?.name || '프로젝트'} · ${group.methodType}` : group.methodType;
    const existing = grouped.get(comparisonKey) || { methodType: comparisonKey, teams: [], leaders: [], needsSupport: [] };
    existing.teams.push(...group.teams);
    grouped.set(comparisonKey, existing);
  }
  const comparison = [...grouped.values()].map((group) => {
    group.teams.sort((a, b) => b.score - a.score);
    const maxScore = group.teams[0]?.score;
    group.leaders = group.teams.filter((team) => team.score === maxScore).map((team) => team.id);
    group.needsSupport = group.teams.filter((team) => team.score <= 2).map((team) => team.id);
    return group;
  });
  const result = { project: scope.allProjects ? { id: ALL_PROJECTS, name: '전체 수업 및 프로젝트' } : bundles[0]?.project, class: scope.selectedClass || null, selectedTeam: scope.teamId ? data.teams.find((team) => team.id === scope.teamId) || null : null, teams, metrics, comparison, comparisonNote: scope.allProjects ? '전체 수업 및 프로젝트 통합 범위입니다. 비교 점수는 같은 연구 방법 유형끼리만 묶었습니다.' : bundles[0]?.comparisonNote || '비교 근거가 있는 팀이 부족합니다.' };
  return requestSequence === processDiagnosticRequestSequence ? result : processDiagnostics;
}

async function refreshProjectDiagnosticScope(projectIds) {
  const requestSequence = ++processDiagnosticRequestSequence;
  const scope = selectedScope();
  const targetProjects = [...new Set(projectIds)];
  const bundles = await Promise.all(targetProjects.map((projectId) => {
    const project = data.projects.find((item) => item.id === projectId);
    const classId = scope.classId && (!scope.classProjectId || scope.classProjectId === projectId) ? scope.classId : '';
    const teamId = scope.teamId && data.teams.find((team) => team.id === scope.teamId)?.projectId === projectId ? scope.teamId : '';
    return api(`/api/teacher/research-diagnostics?${new URLSearchParams({ projectId, classId, ...(teamId ? { teamId } : {}) })}`);
  }));
  const teams = bundles.flatMap((bundle) => bundle.teams || []);
  const metrics = {
    totalTeams: teams.length,
    progressing: teams.filter((team) => team.diagnostic?.progress?.status === '기록상 진행').length,
    supportNeeded: teams.filter((team) => ['지도 확인 권장', '정체 가능성 확인', '기록 부족'].includes(team.diagnostic?.progress?.status) || team.diagnostic?.difficulties?.length).length,
    ethicsReview: teams.filter((team) => team.diagnostic?.ethics?.length).length,
    safetyReview: teams.filter((team) => team.diagnostic?.safety?.length).length,
    stalledTeams: teams.filter((team) => team.diagnostic?.progress?.stalledStage).length
  };
  const grouped = new Map();
  for (const bundle of bundles) for (const group of bundle.comparison || []) {
    const key = scope.allProjects ? `${bundle.project?.name || '프로젝트'} · ${group.methodType}` : group.methodType;
    const aggregate = grouped.get(key) || { methodType: key, teams: [], leaders: [], needsSupport: [] };
    aggregate.teams.push(...group.teams); grouped.set(key, aggregate);
  }
  const comparison = [...grouped.values()].map((group) => {
    group.teams.sort((a, b) => b.score - a.score);
    const highest = group.teams[0]?.score;
    group.leaders = group.teams.filter((team) => team.score === highest).map((team) => team.id);
    group.needsSupport = group.teams.filter((team) => team.score <= 2).map((team) => team.id);
    return group;
  });
  const merged = { project: scope.allProjects ? { id: ALL_PROJECTS, name: '전체 수업 및 프로젝트' } : bundles[0]?.project, class: scope.selectedClass || null, teams, metrics, comparison, comparisonNote: scope.allProjects ? '전체 수업 및 프로젝트를 통합해 봅니다. 그래프는 수업별·같은 연구 방법 유형 안에서 비교합니다.' : bundles[0]?.comparisonNote || '' };
  if (requestSequence === processDiagnosticRequestSequence) processDiagnostics = merged;
  return merged;
}

function processEvidenceLinks(team) {
  const messages = team.evidenceMessages || [];
  const files = team.evidenceFiles || [];
  return `<div class="diagnostic-evidence-links">${messages.slice(0, 3).map((message) => `<button type="button" class="diagnostic-evidence-message" data-evidence-team="${esc(team.id)}" data-evidence-message="${esc(message.id)}"><span>${message.role === 'user' ? '학생 질문 원문' : 'AI 피드백 원문'} · ${esc(message.authorName || (message.role === 'user' ? '학생' : 'AI 멘토'))} · ${fmt(message.createdAt)}</span><strong>${esc(message.content)}</strong></button>`).join('')}${files.slice(0, 3).map((file) => `<a class="diagnostic-evidence-file" href="${esc(file.href)}" target="_blank" rel="noopener"><span>첨부 원문 · ${fmt(file.createdAt)}</span><strong>${esc(file.filename)}</strong></a>`).join('')}${!messages.length && !files.length ? '<small class="evidence-not-available">연결된 원문 근거가 없습니다. 진단 요약을 사실로 확정하지 말고 기록을 추가해 주세요.</small>' : ''}</div>`;
}

function renderDiagnosticFlags(team) {
  const diagnostic = team.diagnostic || {};
  const flags = [
    ...(diagnostic.teacherInterventions || []).map((item) => ({ ...item, flagType: 'difficulty', status: item.priority, category: item.topic, summary: item.recommendation })),
    ...(diagnostic.safety || []).map((item) => ({ ...item, flagType: 'safety' })),
    ...(diagnostic.ethics || []).map((item) => ({ ...item, flagType: 'ethics' })),
    ...(diagnostic.difficulties || []).map((item) => ({ ...item, flagType: 'difficulty' }))
  ];
  return flags.map((item) => {
    const priority = item.severity === '높음' || item.priority === '우선 확인' || item.flagType === 'safety' || /안전/.test(String(item.category || item.topic || ''));
    return `<article class="diagnostic-flag ${item.flagType} ${priority ? 'review-priority' : ''} ${item.severity === '높음' ? 'urgent' : ''}"><div><span class="diagnostic-flag-type">${item.flagType === 'safety' ? '안전 확인' : item.flagType === 'ethics' ? '윤리 확인 정황' : '지도 필요'}</span><strong>${esc(item.category || item.hazard || item.level || '확인 항목')}</strong></div><p>${esc(item.summary)}</p>${processEvidenceLinks({ ...team, evidenceMessages: (team.evidenceMessages || []).filter((message) => (item.evidenceMessageIds || []).includes(message.id)), evidenceFiles: (team.evidenceFiles || []).filter((file) => (item.evidenceAttachmentIds || []).includes(file.id))})}</article>`;
  }).join('');
}

function renderProcessWorkspace() {
  const search = processSearchValue;
  const bundle = processDiagnostics || { teams: [], metrics: {}, comparison: [], comparisonNote: '범위를 선택해 연구 기록을 불러오세요.' };
  const projects = data.projects;
  const project = projects.find((item) => item.id === teacherSelection.projectId) || projects[0];
  const classes = project?.classes || [];
  const teams = (bundle.teams || []).filter((team) => `${team.name} ${team.className} ${team.topic} ${team.field} ${team.researchType}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const metrics = bundle.metrics || {};
  const attention = teams.flatMap((team) => [
    ...(team.diagnostic?.teacherInterventions || []).map((item) => ({ team, item: { ...item, summary: item.recommendation, category: item.topic, level: item.priority }, kind: '교사 개입', urgent: item.priority === '우선 확인' })),
    ...(team.diagnostic?.safety || []).map((item) => ({ team, item, kind: '안전', urgent: item.severity === '높음' })),
    ...(team.diagnostic?.ethics || []).map((item) => ({ team, item, kind: '윤리 정황', urgent: false })),
    ...(team.diagnostic?.difficulties || []).filter((item) => item.level === '교사 우선 확인' || item.level === '지도 권장' || item.level === '확인 필요').map((item) => ({ team, item, kind: '지도 필요', urgent: item.level === '교사 우선 확인' }))
  ]).sort((a, b) => Number(b.urgent) - Number(a.urgent)).slice(0, 10);
  const comparisons = (bundle.comparison || []).map((group) => `<article class="comparison-method-card"><header><strong>${esc(group.methodType)}</strong><span>${group.teams.length}개 팀 · 같은 연구 방법끼리 비교</span></header><div class="comparison-team-list">${group.teams.map((item) => { const record = teams.find((team) => team.id === item.id); return `<div class="comparison-team-row"><button type="button" data-team-conversation="${esc(item.id)}">${esc(item.name)}</button><span class="comparison-score">${item.score}/5</span><small>${esc(item.summary || record?.diagnostic?.quality?.summary || '')}</small></div>`; }).join('')}</div>${group.leaders?.length ? `<p class="comparison-result">상대적으로 강점이 확인된 팀: ${group.leaders.map((id) => esc(teams.find((team) => team.id === id)?.name || '')).join(' · ')} · ${esc(group.teams.find((item) => item.id === group.leaders[0])?.summary || '')}</p>` : ''}${group.needsSupport?.length ? `<p class="comparison-result support-result">보완 참고 팀: ${group.needsSupport.map((id) => esc(teams.find((team) => team.id === id)?.name || '')).join(' · ')}</p>` : ''}</article>`).join('') || '<div class="comparison-empty">아직 비교 가능한 진단이 없습니다. AI 진단 후에도 연구 자료와 대화 근거가 충분한 같은 유형의 팀만 비교합니다.</div>';
  const cards = teams.map((team) => {
    const diagnostic = team.diagnostic || {};
    const current = team.stage?.current || '단계 확인 중';
    const flags = renderDiagnosticFlags(team);
    return `<article class="process-team-card diagnostic-team-card"><div class="process-team-top"><span class="field-tag">${esc(team.researchType)} · ${esc(team.field)}</span><span class="team-context">${esc(team.className)}${team.demo ? ' · 예시 기록' : ''}</span></div><div class="diagnostic-team-title"><div><h2>${esc(team.name)}</h2><p class="process-topic">${esc(team.topic)}</p></div><span class="confidence-pill ${current === '단계 확인 중' ? 'uncertain' : ''}">${esc(current)} · ${team.stage?.confidence ? `${Math.round(team.stage.confidence * 100)}%` : '근거 확인 중'}</span></div><div class="diagnostic-team-summary"><strong>${esc(diagnostic.progress?.status || '기록 부족')}</strong><p>${esc(diagnostic.progress?.summary || team.stage?.reason || '분석할 근거가 아직 충분하지 않습니다.')}</p>${diagnostic.progress?.planExecutionGap ? `<small>계획 ↔ 수행 · ${esc(diagnostic.progress.planExecutionGap)}</small>` : ''}${diagnostic.progress?.stalledStage ? `<small class="stalled-stage-note">정체 가능 단계 · ${esc(diagnostic.progress.stalledStage)}</small>` : ''}</div><div class="process-progress">${stages.map((stage, index) => `<i class="${stageIndex(current) >= index ? 'filled' : ''}" title="${esc(stage)}"></i>`).join('')}</div><div class="diagnostic-team-meta"><span>질문 ${team.questionCount}건</span><span>첨부 ${team.attachmentCount}개</span><span>수준 비교 ${esc(diagnostic.quality?.status || '비교 근거 부족')}</span></div>${flags ? `<div class="diagnostic-flags">${flags}</div>` : '<p class="no-flags-note">저장된 자료에서 우선 확인할 위험·윤리 정황이 감지되지 않았습니다. 기록이 안전함을 보장하는 것은 아닙니다.</p>'}<div class="diagnostic-strengths">${(diagnostic.strengths || []).slice(0, 3).map((item) => `<span class="strength-chip">강점 · ${esc(item)}</span>`).join('')}${(diagnostic.improvements || []).slice(0, 3).map((item) => `<span class="improvement-chip">보완 · ${esc(item)}</span>`).join('')}</div><div class="process-card-bottom"><span>대화 ${team.questionCount}건 · ${fmt(team.lastActivity)}</span><button class="detail-button" data-team-conversation="${esc(team.id)}">대화 내용 확인</button></div></article>`;
  }).join('');
  return `<section class="page-content process-page"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / RESEARCH DIAGNOSTICS</div><h1>연구 과정 관리</h1><p>연구팀의 진행, 어려움, 안전·윤리 확인 사항과 실제 근거를 함께 살펴봅니다.</p></div><div class="process-heading-actions"><label class="process-search"><span>⌕</span><input id="processSearch" value="${esc(search)}" placeholder="팀, 학급, 주제 검색"></label><button type="button" class="small-outline run-research-diagnostics" id="runResearchDiagnostics" ${processDiagnosticBusy ? 'disabled' : ''}>${processDiagnosticBusy ? '진단 중…' : 'AI 진단 업데이트'}</button></div></div><div class="process-scope-sticky"><div class="process-scope-caption">연구 범위 <span>${esc(project?.name || '')}${teacherSelection.classId ? ` · ${esc(classes.find((item) => item.id === teacherSelection.classId)?.name || '')}` : ' · 전체 학급'}</span></div><div class="scope-project-tabs" role="tablist" aria-label="수업 및 프로젝트">${projects.map((item) => `<button type="button" role="tab" aria-selected="${item.id === project?.id}" class="scope-project-tab ${item.id === project?.id ? 'selected' : ''}" data-process-project="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>${project?.type !== 'event' ? `<div class="scope-class-tabs" role="tablist" aria-label="학급"><button type="button" role="tab" aria-selected="${!teacherSelection.classId}" class="scope-class-tab ${!teacherSelection.classId ? 'selected' : ''}" data-process-class="">전체 학급</button>${classes.map((item) => `<button type="button" role="tab" aria-selected="${teacherSelection.classId === item.id}" class="scope-class-tab ${teacherSelection.classId === item.id ? 'selected' : ''}" data-process-class="${esc(item.id)}">${esc(item.name)}</button>`).join('')}</div>` : '<div class="scope-class-tabs"><span class="scope-class-tab selected">전체 연구팀</span></div>'}</div><div class="diagnostic-trust-note">AI 진단은 교사의 지도 참고용입니다. 질문만으로 이해도·위반 여부를 확정하지 않으며, 윤리·안전 정황은 원문과 실험 계획을 교사가 확인해야 합니다.</div><div class="diagnostic-metrics"><article><span>전체 팀</span><strong>${metrics.totalTeams || teams.length}</strong></article><article><span>기록상 진행</span><strong>${metrics.progressing || 0}</strong></article><article class="metric-support"><span>지도 필요</span><strong>${metrics.supportNeeded || 0}</strong></article><article class="metric-ethics"><span>윤리 확인 정황</span><strong>${metrics.ethicsReview || 0}</strong></article><article class="metric-safety"><span>안전 우선 확인</span><strong>${metrics.safetyReview || 0}</strong></article><article class="metric-stalled"><span>정체 가능</span><strong>${metrics.stalledTeams || 0}</strong></article></div><section class="diagnostic-priority-section"><div class="section-heading"><div><span class="card-kicker">TEACHER ATTENTION FIRST</span><h2>교사의 확인이 필요한 사항</h2><p class="muted-copy">안전은 우선 확인, 윤리는 정황 확인으로 표시합니다. 판단마다 대화 또는 파일 근거를 열어볼 수 있습니다.</p></div></div><div class="diagnostic-priority-list">${attention.map(({ team, item, kind, urgent }) => `<article class="priority-row ${urgent ? 'urgent' : ''}"><div class="priority-row-head"><span class="priority-kind">${urgent ? '우선 확인' : kind}</span><button type="button" data-team-conversation="${esc(team.id)}">${esc(team.name)} · ${esc(team.className)}</button></div><strong>${esc(item.category || item.hazard || item.level || kind)}</strong><p>${esc(item.summary)}</p>${processEvidenceLinks({ ...team, evidenceMessages: (team.evidenceMessages || []).filter((message) => (item.evidenceMessageIds || []).includes(message.id)), evidenceFiles: (team.evidenceFiles || []).filter((file) => (item.evidenceAttachmentIds || []).includes(file.id))})}</article>`).join('') || '<div class="comparison-empty">현재 기록에서 우선 표시할 항목이 없습니다. 이는 위반·위험이 없다는 확인이 아니라 저장 기록에서 정황이 발견되지 않았다는 뜻입니다.</div>'}</div></section><section class="diagnostic-comparison-section"><div class="section-heading"><div><span class="card-kicker">RESEARCH QUALITY · TYPE-MATCHED</span><h2>연구 수준 비교</h2><p class="muted-copy">실험·문헌·조사 등 같은 방법 유형의 팀끼리만 비교합니다. 윤리·안전은 점수와 분리합니다.</p></div></div><div class="diagnostic-comparison-grid">${comparisons}</div><p class="comparison-caveat">${esc(bundle.comparisonNote || '')} 점수와 우수/보완 분류는 실제 자료가 충분한 경우에만 참고로 표시되며 교사의 평가를 대체하지 않습니다.</p></section><div class="diagnostic-team-grid">${cards || '<p class="empty-state">선택한 범위에 연구팀이 없습니다.</p>'}</div><div id="teamDetail" class="student-team-detail"></div></section>`;
}

function renderProcess() {
  const search = processSearchValue;
  const teams = selectedTeams().filter((team) => `${team.name} ${team.projectName} ${team.className} ${team.topic} ${team.field}`.toLowerCase().includes(search.toLowerCase()));
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / PROCESS</div><h1>연구 과정 관리</h1><p>수업과 학급을 선택하고 연구팀별 대화·첨부·AI 단계 근거를 확인합니다.</p></div><label class="process-search"><span>⌕</span><input id="processSearch" value="${esc(search)}" placeholder="팀, 학급, 주제 검색"></label></div><div class="hierarchy-workspace"><aside class="hierarchy-sidebar"><span class="card-kicker">수업 / 학급 / 연구팀</span>${hierarchyTree()}</aside><div class="hierarchy-content"><div class="process-overview"><span>대상 팀 <strong>${teams.length}</strong></span><span>단계 확인 중 <strong>${teams.filter((team) => team.stage.current === '단계 확인 중').length}</strong></span><span>미해결 문제 <strong>${teams.filter((team) => team.stage.unresolved || team.unresolved).length}</strong></span></div><div class="process-team-grid">${teams.map((team) => `<article class="process-team-card"><div class="process-team-top"><span class="field-tag">${esc(team.field || '분야 미정')}</span><span class="team-context">${esc(team.projectName)} · ${esc(team.className)}</span></div><h2>${esc(team.name)}</h2><p class="process-topic">${esc(team.topic || '주제 미정')}</p><div class="process-stage"><div><small>AI 판단 현재 단계</small><strong>${esc(team.stage.current)}</strong></div><span class="confidence-pill ${team.stage.current === '단계 확인 중' ? 'uncertain' : ''}">${team.stage.confidence ? `${Math.round(team.stage.confidence * 100)}%` : '근거 부족'}</span></div><div class="process-progress">${stages.map((stage, index) => `<i class="${stageIndex(team.stage.current) >= index ? 'filled' : ''}" title="${esc(stage)}"></i>`).join('')}</div><div class="process-evidence"><span>판단 근거</span><p>${esc(team.stage.reason || '기록 부족 · 단계 확인 중')}</p></div><div class="process-issue"><span>미해결 문제</span><p>${esc(team.stage.unresolved || team.unresolved || '기록된 문제 없음')}</p></div><div class="process-card-bottom"><span>질문 ${team.questionCount}건 · ${fmt(team.lastActivity)}</span><button class="detail-button" data-team-details="${esc(team.id)}">대화·단계 이력</button></div></article>`).join('') || '<p class="empty-state">선택한 범위에 연구팀이 없습니다.</p>'}</div><div id="teamDetail"></div></div></div></section>`;
}

function renderGrowth() {
  const selectedIds = new Set(selectedTeams().map((team) => team.id));
  const teams = (growthData?.teams || []).filter((team) => selectedIds.has(team.id) && team.members.length);
  return `<section class="page-content"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / STUDENT GROWTH</div><h1>학생 성장 분석</h1><p>수업·학급·팀을 선택하면 실제 기록에 근거한 학생별 성장 초안을 확인할 수 있습니다.</p></div></div><div class="growth-warning">AI 초안은 질문·첨부·연구 단계 기록에 나타난 사실만 사용합니다. 확인되지 않은 행동이나 역량을 추정하지 않으며, 최종 기록은 교사가 실제 관찰과 대조해 수정해야 합니다.</div><div class="hierarchy-workspace"><aside class="hierarchy-sidebar"><span class="card-kicker">분석할 수업 / 학급 / 팀</span>${hierarchyTree()}</aside><div class="hierarchy-content"><div class="growth-team-list">${teams.map((team) => `<article class="growth-team-card"><div class="growth-team-heading"><div><span class="field-tag">${esc(team.projectName)}</span><h2>${esc(team.name)}</h2><p>${esc(team.className)} · ${esc(team.topic)}</p></div><span class="question-total">팀 질문 ${team.questionCount}건</span></div><div class="growth-member-list">${team.members.map((member) => { const draft = member.draft; return `<div class="growth-member"><span class="avatar student-avatar">${esc(member.name.slice(0, 1))}</span><div class="growth-member-info"><strong>${esc(member.name)} <small>${esc(member.studentNumber || '')}${member.representative ? ' · 대표' : ''}</small></strong><span>개인 질문 ${member.questionCount}건 · 최근 활동 ${fmt(member.lastActive)}</span></div><button class="small-outline generate-growth" data-team-id="${esc(team.id)}" data-member-id="${esc(member.id)}">${draft ? '새 분석 만들기' : '성장 분석 생성'}</button></div>${draft ? `<details class="growth-draft" open><summary>검토용 초안 · ${fmt(draft.updatedAt || draft.createdAt)} · ${draft.status === 'teacher-reviewed' ? '교사 수정 저장됨' : '교사 검토 필요'}</summary><textarea class="growth-draft-editor" data-draft-id="${esc(draft.id)}">${esc(draft.content)}</textarea><button class="small-outline save-growth-draft" data-draft-id="${esc(draft.id)}">교사 수정 내용 저장</button></details>` : ''}`; }).join('')}</div></article>`).join('') || '<p class="empty-state">선택한 범위에 학생 기록이 있는 승인 팀이 없습니다.</p>'}</div></div></div></section>`;
}

function renderAnalyticsSelectors(kind, visibleTeams = []) { return renderUnifiedAnalyticsSelectors(kind, data.teams, visibleTeams.length); }

function enhanceProcessReviewLayout() {
  const page = $('#viewRoot .process-page');
  if (!page) return;
  const metrics = $('.diagnostic-metrics', page);
  if (metrics && !$('.review-metrics-heading', page)) {
    const heading = document.createElement('header');
    heading.className = 'review-section-heading review-metrics-heading';
    heading.innerHTML = '<div><h2>연구팀 현황</h2><p>선택한 범위의 기록 상태를 간단히 살펴봅니다.</p></div>';
    metrics.before(heading);
    [...metrics.children].forEach((card, index) => { card.dataset.metricIndex = String(index); card.classList.add('review-metric-card'); });
  }
  const list = $('.diagnostic-priority-list', page);
  if (list && !$('.review-queue-heading', page)) {
    list.classList.add('review-queue-list');
    const heading = document.createElement('header');
    heading.className = 'review-section-heading review-queue-heading';
    heading.innerHTML = `<div><h2>교사 확인이 필요한 항목</h2><p>안전·윤리 확인과 연구 지도 참고를 구분해 표시합니다.</p></div><span class="review-queue-count">${$$('.priority-row', list).length}건</span>`;
    list.before(heading);
    $$('.priority-row', list).forEach((card) => {
      const type = $('.priority-kind', card)?.textContent?.trim() || '';
      const isUrgent = card.classList.contains('urgent') || type.includes('우선');
      const category = type.includes('안전') ? 'is-safety' : type.includes('윤리') ? 'is-ethics' : type.includes('개입') ? 'is-intervention' : type.includes('지도') ? 'is-guidance' : '';
      const badge = document.createElement('span');
      badge.className = `review-status-badge ${isUrgent ? 'is-priority' : category}`;
      badge.textContent = isUrgent ? '우선 확인' : type || '확인 항목';
      badge.setAttribute('role', 'status');
      const teamButton = $('button[data-select-analytics-team]', card);
      const teamHeading = document.createElement('header');
      teamHeading.className = 'review-card-heading';
      teamHeading.append(badge);
      if (teamButton) {
        teamButton.classList.add('review-team-link');
        teamHeading.append(teamButton);
      }
      card.insertBefore(teamHeading, card.firstChild);
      $('.priority-kind', card)?.remove();
      const title = $(':scope > strong', card);
      title?.classList.add('review-card-title');
      const reason = $(':scope > p', card);
      reason?.classList.add('review-card-reason');
      card.classList.remove('urgent', 'safety', 'ethics', 'intervention');
      card.classList.add('review-clean-card');
      const evidence = $('.diagnostic-evidence-links', card);
      if (evidence && evidence.children.length && !$('.review-evidence', card)) {
        const count = $$('button.diagnostic-evidence-message, a.diagnostic-evidence-file', evidence).length;
        const details = document.createElement('details');
        details.className = 'review-evidence';
        const summary = document.createElement('summary');
        summary.textContent = `관련 학생 질문·자료 보기 · ${count}건`;
        details.append(summary, evidence);
        card.append(details);
      }
      if (teamButton && !$('.review-open-record', card)) {
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'review-open-record';
        open.dataset.teamDetails = teamButton.dataset.selectAnalyticsTeam;
        open.textContent = '연구팀 상세 기록';
        card.append(open);
      }
    });
  }
  const teamSource = (processDiagnostics?.teams || []).filter((team) => (!teacherSelection.teamId || team.id === teacherSelection.teamId) && `${team.name} ${team.className} ${team.topic} ${team.field} ${team.researchType}`.toLocaleLowerCase().includes(processSearchValue.toLocaleLowerCase()));
  $$('.diagnostic-team-card', page).forEach((card, index) => {
    const team = teamSource[index];
    if (!team) return;
    card.dataset.teamId = team.id;
    card.classList.add('process-overview-card');
    const title = $('.diagnostic-team-title', card) || $('.process-topic', card);
    if (title && !$('.process-stage-block', card)) {
      const stage = document.createElement('div');
      stage.className = 'process-stage-block';
      stage.innerHTML = `<div class="process-stage-title"><span>현재 연구 단계</span><strong>${esc(team.stage?.current || '단계 확인 중')}</strong></div><div class="process-progress" aria-label="연구 단계 진행">${stages.map((label, step) => `<i class="${stageIndex(team.stage?.current) >= step ? 'filled' : ''}" title="${esc(label)}"></i>`).join('')}</div>`;
      title.after(stage);
    }
    const actions = document.createElement('div');
    actions.className = 'process-team-actions';
    actions.innerHTML = `<button type="button" class="primary-button" data-team-details="${esc(team.id)}">단계·상세 기록 보기</button><button type="button" class="small-outline" data-team-conversation="${esc(team.id)}">학생 질문·AI 답변</button>`;
    const oldActions = $('.process-card-bottom', card);
    if (oldActions) oldActions.replaceWith(actions);
    else if (!$('.process-team-actions', card)) {
      $('button[data-team-conversation]', card)?.remove();
      card.append(actions);
    }
  });
}

function enhanceGrowthDetailLayout() {
  const page = $('#viewRoot .growth-page');
  if (!page) return;
  $('.unified-analytics-filter', page)?.classList.add('growth-filter-panel');
  if (growthSelectedStudentId && $('.growth-detail-modal', page)) {
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => $('.growth-detail-close', page)?.focus({ preventScroll: true }));
  } else if (!growthSelectedStudentId) {
    document.body.style.overflow = growthModalPreviousOverflow;
  }
}

function renderStageMentorEvaluation(team) {
  const diagnostic = team.diagnostic;
  const evaluations = new Map((diagnostic?.stageEvaluations || []).map((item) => [item.stage, item]));
  const rows = stages.map((stage) => {
    const item = evaluations.get(stage);
    const strengths = item?.strengths || [];
    const weaknesses = item?.weaknesses || [];
    const hasContent = Boolean(item && item.status !== '기록 부족' && (strengths.length || weaknesses.length || item.summary));
    const status = hasContent ? '평가 참고' : '기록 부족';
    return `<article class="stage-mentor-row ${hasContent ? '' : 'is-insufficient'}"><h4>${esc(stage)}</h4><div class="stage-mentor-assessment">${hasContent ? `<span class="stage-mentor-status">${status}</span>${item.summary ? `<p class="stage-mentor-summary">${esc(item.summary)}</p>` : ''}<div class="stage-mentor-sections">${strengths.length ? `<section class="stage-mentor-strength"><strong>강점</strong><ul>${strengths.map((point) => `<li>${esc(point.summary || point)}</li>`).join('')}</ul></section>` : ''}${weaknesses.length ? `<section class="stage-mentor-weakness"><strong>보완할 점</strong><ul>${weaknesses.map((point) => `<li>${esc(point.summary || point)}</li>`).join('')}</ul></section>` : ''}${!strengths.length && !weaknesses.length ? '<p class="stage-mentor-insufficient">이 단계에 대해 평가할 만한 기록이 충분하지 않습니다.</p>' : ''}</div>` : `<span class="stage-mentor-status">기록 부족</span><p class="stage-mentor-insufficient">이 단계에 연결된 대화나 자료가 없어 강점과 보완점을 판단하지 않았습니다.</p>`}</div></article>`;
  }).join('');
  const state = diagnostic?.source?.includes('AI') ? `AI 분석 · ${fmt(diagnostic.generatedAt)}` : '아직 AI 멘토 진단을 실행하지 않았습니다.';
  return `<section class="stage-mentor-evaluation" aria-label="${esc(team.name)} 단계별 AI 멘토 진단"><header><div><h3>단계별 연구 평가</h3><p>${esc(state)} · 단계별 기록을 바탕으로 강점과 보완할 점을 정리합니다.</p></div><span>AI 참고 · 교사 검토</span></header><div class="stage-mentor-table">${rows}</div></section>`;
}

function renderStageMentorModal(team) {
  if (!team) return '';
  const busy = processDiagnosisBusyTeamId === team.id;
  const error = processDiagnosisError;
  return `<div class="stage-mentor-modal" data-stage-mentor-modal><button type="button" class="stage-mentor-backdrop" data-close-stage-mentor aria-label="AI 멘토 진단 닫기"></button><section class="stage-mentor-dialog" role="dialog" aria-modal="true" aria-labelledby="stageMentorDialogTitle"><header><div><span>${esc(team.projectName || '')} · ${esc(team.className || '')} · ${esc(team.field || '')}</span><h2 id="stageMentorDialogTitle">${esc(team.name)} · 단계별 AI 멘토 진단</h2><p>${esc(team.topic || '주제 미정')} · 연구 기록에 근거한 지도 참고용 평가입니다.</p></div><button type="button" class="stage-mentor-close" data-close-stage-mentor aria-label="AI 멘토 진단 닫기">×</button></header><div class="stage-mentor-dialog-content">${busy ? '<div class="stage-mentor-loading" role="status"><i></i><strong>연구 기록을 단계별로 살펴보고 있습니다</strong><span>기록이 부족한 단계는 평가하지 않고 표시합니다.</span></div>' : error ? `<div class="stage-mentor-error" role="alert">${esc(error)}</div>${renderStageMentorEvaluation(team)}` : renderStageMentorEvaluation(team)}</div></section></div>`;
}

function renderProcessDetailCard(team) {
  const diagnosisBusy = processDiagnosisBusyTeamId === team.id;
  return `<article class="process-team-card diagnostic-team-card" data-process-team="${esc(team.id)}"><header class="process-card-context"><span>${esc(team.projectName || '')} · ${esc(team.className || '')}</span><span class="field-tag">${esc(team.field || '분야 미정')} · ${esc(team.researchType || '연구 유형 미정')}</span></header><div class="process-team-identity"><h2>${esc(team.name)}</h2><p>${esc(team.topic || '주제 미정')}</p></div><div class="process-team-meta"><span><strong>${team.memberCount || 0}</strong>명</span><span><strong>${team.questionCount || 0}</strong>개 질문</span><span><strong>${team.attachmentCount || 0}</strong>개 자료</span></div><div class="process-team-actions"><button type="button" class="primary-button" data-team-diagnose="${esc(team.id)}" ${diagnosisBusy ? 'disabled' : ''}>${diagnosisBusy ? '진단 중…' : 'AI 멘토 진단'}</button><button type="button" class="small-outline" data-team-conversation="${esc(team.id)}" aria-label="${esc(team.name)} 연구팀 상세 기록 및 질문·AI 답변 원문 보기">연구팀 상세 기록</button></div></article>`;
}

function renderProcessWorkspaceRefined() {
  const bundle = processDiagnostics || { teams: [], metrics: {}, comparison: [], comparisonNote: '' };
  const projectId = teacherSelection.projectId || data.projects[0]?.id;
  const project = data.projects.find((item) => item.id === projectId);
  const teams = (bundle.teams || []).filter((team) => (!teacherSelection.teamId || team.id === teacherSelection.teamId) && `${team.name} ${team.className} ${team.topic} ${team.field} ${team.researchType}`.toLocaleLowerCase().includes(processSearchValue.toLocaleLowerCase()));
  const metrics = bundle.metrics || {};
  const tabs = [['attention', '교사 확인 사항'], ['comparison', '연구 수준 비교'], ['details', '상세 내용 확인']];
  const priorityCandidates = teams.flatMap((team) => [
    ...(team.diagnostic?.teacherInterventions || []).map((item) => ({ team, item: { ...item, category: item.topic, summary: item.recommendation, level: item.priority }, type: '교사 개입', urgent: item.priority === '우선 확인' })),
    ...(team.diagnostic?.safety || []).map((item) => ({ team, item, type: '안전 확인', urgent: item.severity === '높음' })),
    ...(team.diagnostic?.ethics || []).map((item) => ({ team, item, type: '윤리 확인 정황', urgent: false })),
    ...(team.diagnostic?.difficulties || []).filter((item) => ['교사 우선 확인', '지도 권장', '확인 필요'].includes(item.level)).map((item) => ({ team, item, type: '지도 필요', urgent: item.level === '교사 우선 확인' }))
  ]);
  const reviewSeen = new Set();
  const priority = priorityCandidates.filter(({ team, item }) => {
    const summary = String(item.recommendation || item.summary || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    const refs = [...(item.evidenceMessageIds || []), ...(item.evidenceAttachmentIds || [])].sort().join(',');
    const key = `${team.id}|${summary}|${refs}`;
    if (reviewSeen.has(key)) return false;
    reviewSeen.add(key);
    return true;
  }).sort((a, b) => {
    const rank = ({ type, urgent }) => type === '안전 확인' ? urgent ? 0 : 2 : type === '윤리 확인 정황' ? 1 : urgent ? 3 : type === '교사 개입' ? 4 : 5;
    return rank(a) - rank(b);
  });
  const reviewGroups = [...priority.reduce((groups, entry) => {
    if (!groups.has(entry.team.id)) groups.set(entry.team.id, { team: entry.team, items: [] });
    groups.get(entry.team.id).items.push(entry);
    return groups;
  }, new Map()).values()];
  const reviewQueueHtml = reviewGroups.map(({ team, items }) => {
    const issues = items.map(({ item, type, urgent }) => {
      const tone = type === '안전 확인' ? 'safety' : type === '윤리 확인 정황' ? 'ethics' : type === '교사 개입' ? 'intervention' : type === '지도 필요' ? 'guidance' : 'neutral';
      const label = urgent ? `${type} · 우선 확인` : type;
      const title = item.category || item.hazard || item.topic || type;
      const reason = item.recommendation || item.summary || '';
      const evidenceHtml = processEvidenceLinks({
        ...team,
        evidenceMessages: (team.evidenceMessages || []).filter((message) => (item.evidenceMessageIds || []).includes(message.id)),
        evidenceFiles: (team.evidenceFiles || []).filter((file) => (item.evidenceAttachmentIds || []).includes(file.id))
      });
      const hasEvidence = Boolean((item.evidenceMessageIds || []).length || (item.evidenceAttachmentIds || []).length);
      return `<article class="review-team-issue"><header><span class="review-status-badge ${tone} ${urgent ? 'is-priority' : ''}"><i aria-hidden="true"></i>${esc(label)}</span><h4>${esc(title)}</h4></header><p>${esc(reason)}</p>${hasEvidence ? `<details class="review-evidence"><summary>관련 학생 질문·자료 보기</summary>${evidenceHtml}</details>` : ''}</article>`;
    }).join('');
    return `<article class="priority-row review-team-card"><header class="review-team-card-heading"><div><span>${esc(team.projectName || '')} · ${esc(team.className || '')}</span><h3>${esc(team.name)}</h3></div><span class="review-team-issue-count">${items.length}건</span></header><div class="review-team-issues">${issues}</div><button type="button" class="review-open-record" data-team-review-record="${esc(team.id)}">질문·AI 답변 원문 보기</button></article>`;
  }).join('');
  const comparisonScores = (bundle.comparison || []).flatMap((group) => group.teams
    .filter((team) => typeof team.score === 'number' && Number.isFinite(team.score))
    .map((team) => ({ ...team, methodType: group.methodType }))
  ).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ko-KR'));
  const selectedParticipationTeam = teacherSelection.teamId ? bundle.teams.find((team) => team.id === teacherSelection.teamId) : null;
  const participation = selectedParticipationTeam ? (() => {
    const members = selectedParticipationTeam.memberParticipation || [];
    const maxQuestions = Math.max(1, ...members.map((member) => member.questionCount || 0));
    return `<section class="team-participation-panel"><div class="team-participation-heading"><div><span class="card-kicker">TEAM PARTICIPATION</span><h3>${esc(selectedParticipationTeam.name)} · 구성원별 참여 기록</h3><p>${esc(selectedParticipationTeam.className)} · ${esc(selectedParticipationTeam.researchType)} · ${esc(selectedParticipationTeam.topic)}</p></div><span>${members.length}명</span></div><p class="team-participation-note">질문·첨부 기록과 AI의 질문별 탐구 수준 참고를 함께 봅니다. 질문 수준 점수는 학생 능력이나 기여도 점수가 아닙니다. 말투·문장 길이가 아니라 연구 주제 연결, 구체성, 근거와 탐구를 돕는 정도를 살펴봅니다. 판단 근거가 부족한 질문은 점수를 매기지 않으며, 대면 활동과 역할 분담도 함께 확인해 주세요.</p><div class="team-participation-list">${members.map((member) => { const assessments = member.questionAssessments || []; const scored = assessments.filter((item) => Number.isFinite(item.score)); const average = scored.length ? (scored.reduce((sum, item) => sum + item.score, 0) / scored.length).toFixed(1) : null; const assessmentDetail = assessments.length ? `<details class="question-level-details"><summary>AI 질문 수준 근거 ${scored.length}건 평가${assessments.length > scored.length ? ` · ${assessments.length - scored.length}건은 근거 부족` : ''}</summary><ul>${assessments.map((item) => `<li><span class="question-level-score">${Number.isFinite(item.score) ? `${item.score}/5점` : '평가 근거 부족'}</span><p>${esc(item.question || '')}</p><small>${esc(item.evidence || '질문 원문에서 판단 근거를 충분히 찾지 못했습니다.')}</small></li>`).join('')}</ul></details>` : '<small class="question-level-pending">AI 진단 업데이트 후 근거가 있는 질문의 탐구 수준을 확인할 수 있습니다.</small>'; return `<article class="team-participation-member"><div class="team-participation-member-head"><strong>${esc(member.name)}${member.representative ? ' · 대표' : ''}</strong><span>${esc(member.studentNumber || '학번 기록 없음')}</span></div><div class="team-participation-meter" role="img" aria-label="질문 ${member.questionCount}건"><i style="width:${member.questionCount ? Math.max(5, member.questionCount / maxQuestions * 100) : 0}%"></i></div><div class="team-participation-stats"><span>질문 ${member.questionCount}건 · 팀 질문의 ${member.questionShare}%</span><span>첨부 ${member.attachmentCount}개 · 최근 활동 ${fmt(member.lastActive)}</span></div><div class="member-question-level"><div><strong>AI 질문 탐구 수준</strong><span>${average ? `${average}/5점 평균 · ${scored.length}개 질문` : '평가 근거 없음'}</span></div>${average ? `<div class="member-question-level-meter" role="img" aria-label="평균 ${average}점"><i style="width:${Number(average) / 5 * 100}%"></i></div>` : ''}${assessmentDetail}</div></article>`; }).join('') || '<p class="empty-state">등록된 구성원이 없습니다.</p>'}</div></section>`;
  })() : '';
  const comparison = comparisonScores.length ? `<article class="comparison-method-card graph-comparison-card"><header><strong>연구팀 수준 한눈에 비교</strong><span>${comparisonScores.length}개 팀 · 5점 만점</span></header><div class="quality-graph" role="group" aria-label="비교 가능한 연구팀 전체의 5점 만점 수준 비교"><div class="quality-graph-scale" aria-hidden="true"><span>연구팀</span><span>연구 유형</span><div class="quality-graph-ticks"><span>1점</span><span>2점</span><span>3점</span><span>4점</span><span>5점</span></div><span>점수</span></div>${comparisonScores.map((item) => { const score = Math.max(1, Math.min(5, Number(item.score))); const position = (score - 1) / 4 * 100; return `<div class="quality-graph-row"><button type="button" data-select-analytics-team="${esc(item.id)}">${esc(item.name)}</button><span class="quality-graph-type">${esc(item.methodType)}</span><div class="quality-graph-plot" role="img" aria-label="${esc(item.name)} ${score}점, 5점 만점"><div class="quality-graph-track"><i style="left:${position}%"></i></div></div><strong>${score}<small>/ 5</small></strong><small class="quality-graph-summary">${esc(item.summary || '')}</small></div>`; }).join('')}</div><div class="quality-graph-legend"><span>모든 비교 가능한 연구가 한 차트에 표시됩니다. 팀 이름을 누르면 해당 팀으로 범위를 좁힙니다.</span><span>점수는 유형별 기준에 따라 산정된 참고값입니다. 유형이 다른 연구끼리는 단순 순위로 해석하지 마세요. 윤리·안전은 별도로 확인합니다.</span></div></article>` : '<div class="comparison-empty">비교 가능한 연구 기록이 부족합니다. 점수가 없는 팀의 수준은 임의로 추정하지 않습니다.</div>';
  const detailCards = teams.map(renderProcessDetailCard).join('') || '<p class="empty-state">선택한 범위에 연구팀이 없습니다.</p>';
  let content = '';
  if (processManagementTab === 'attention') content = `<div class="diagnostic-metrics"><article><span>전체 연구팀</span><strong>${metrics.totalTeams || teams.length}</strong></article><article><span>기록상 진행</span><strong>${metrics.progressing || 0}</strong></article><article class="metric-support"><span>지도 필요</span><strong>${metrics.supportNeeded || 0}</strong></article><article class="metric-ethics"><span>윤리 확인 정황</span><strong>${metrics.ethicsReview || 0}</strong></article><article class="metric-safety"><span>안전 우선 확인</span><strong>${metrics.safetyReview || 0}</strong></article><article class="metric-stalled"><span>정체 가능</span><strong>${metrics.stalledTeams || 0}</strong></article></div><header class="review-section-heading review-queue-heading"><div><h2>교사 확인이 필요한 항목</h2><p>같은 팀의 안전·윤리·지도 확인 사항을 한 카드 안에 모았습니다.</p></div><span>${reviewGroups.length}개 팀</span></header><div class="diagnostic-priority-list review-queue-list">${reviewQueueHtml || '<div class="comparison-empty">선택한 범위에는 현재 기록에서 표시할 교사 확인 항목이 없습니다. 이는 위험이나 어려움이 없다고 확정하는 뜻은 아닙니다.</div>'}</div>`;
  if (processManagementTab === 'comparison') content = `<div class="diagnostic-comparison-grid single-comparison-chart">${comparison}</div>${participation}<p class="comparison-caveat">${esc(bundle.comparisonNote || '')} 모든 점수는 충분한 기록이 있는 팀에만 표시합니다. 연구 유형마다 적절한 평가 기준이 다르므로 유형 표기를 확인하고 해석해 주세요. 윤리·안전 항목은 연구 수준 점수와 분리됩니다.</p>`;
  if (processManagementTab === 'details') content = `<div class="diagnostic-team-grid">${detailCards}</div><div id="teamDetail" class="student-team-detail"></div>`;
  const diagnosisTeam = processDiagnosisTeamId ? (bundle.teams || []).find((team) => team.id === processDiagnosisTeamId) : null;
  return `<section class="page-content process-page"><div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> TEACHER WORKSPACE / RESEARCH REVIEW</div><h1>연구 과정 관리</h1><p>프로젝트·학급·팀을 고르고, 교사 확인 항목과 연구 비교·대화를 살펴봅니다.</p></div><div class="process-heading-actions"><label class="process-search"><span>⌕</span><input id="processSearch" value="${esc(processSearchValue)}" placeholder="팀, 주제 검색"></label>${processManagementTab !== 'details' ? `<button type="button" class="small-outline run-research-diagnostics" id="runResearchDiagnostics" ${processDiagnosticBusy ? 'disabled' : ''}>${processDiagnosticBusy ? '진단 중…' : 'AI 진단 업데이트'}</button>` : ''}</div></div>${renderAnalyticsSelectors('process', teams)}<div class="diagnostic-trust-note">진단은 실제 기록에 근거한 지도 참고입니다. 학생의 수행·윤리·안전 판단은 교사가 기록과 맥락을 함께 살펴주세요.</div><div class="student-admin-tabs analytics-tabs" role="tablist" aria-label="연구 과정 내용">${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${processManagementTab === id}" class="student-admin-tab ${processManagementTab === id ? 'active' : ''}" data-process-tab="${id}">${label}</button>`).join('')}</div><section class="process-tab-content">${content}</section>${diagnosisTeam ? renderStageMentorModal(diagnosisTeam) : ''}</section>`;
}

function growthEvidenceMarkup(ids, analysis, label = '근거 보기', teamId = '') {
  const sources = analysis?.evidenceCatalog || {};
  const entries = (ids || []).map((id) => sources[id]).filter(Boolean);
  if (!entries.length) return '';
  return `<details class="growth-evidence"><summary>${esc(label)} · ${entries.length}건</summary><ul>${entries.map((source) => `<li><div class="growth-evidence-head"><span class="growth-evidence-label">${esc(source.label || '연구 기록')}</span>${source.createdAt ? `<time>${fmt(source.createdAt)}</time>` : ''}</div>${source.excerpt ? `<p>${esc(source.excerpt)}</p>` : ''}${source.kind?.includes('file') ? `<a class="growth-source-link" href="/api/attachments/${encodeURIComponent(source.id)}" target="_blank" rel="noopener">제출 자료 열기</a>` : `<button type="button" class="growth-source-link" data-growth-evidence-team="${esc(teamId)}" data-growth-evidence-id="${esc(source.id)}">원본 대화 보기</button>`}</li>`).join('')}</ul></details>`;
}

function growthStatusBadge(status = '근거 부족') {
  const className = status === '확인됨' || status === '적용 확인' ? 'confirmed' : status === '추가 확인 필요' || status === '일부 적용 확인' ? 'review' : 'limited';
  return `<span class="growth-status ${className}">${esc(status)}</span>`;
}

function renderStructuredGrowthDraft(draft, memberName) {
  const analysis = draft.analysis;
  const activities = (analysis.activities || []).slice(0, 5).map((item, index) => `<article class="growth-activity-card"><div class="growth-activity-title"><span>${index + 1}</span><strong>${esc(item.problem || '탐구 활동')}</strong><span class="growth-action-level">${esc(item.actionLevel || '문제 인식')}</span></div>${item.studentContribution ? `<div class="growth-activity-line"><strong>학생의 행동</strong><p>${esc(item.studentContribution)}</p></div>` : ''}${item.resolution ? `<div class="growth-activity-line"><strong>해결 과정</strong><p>${esc(item.resolution)}</p></div>` : ''}${item.outcome ? `<div class="growth-activity-line"><strong>결과</strong><p>${esc(item.outcome)}</p></div>` : ''}${item.growthMeaning ? `<div class="growth-activity-meaning"><strong>탐구 과정에서 드러난 점</strong><p>${esc(item.growthMeaning)}</p></div>` : ''}${item.aiSuggestion ? `<div class="growth-ai-distinction"><strong>AI 제안</strong><p>${esc(item.aiSuggestion)}</p><small>학생의 실제 실행으로 기록하지 않았습니다.</small></div>` : ''}${growthEvidenceMarkup(item.evidenceIds, analysis, '학생 개인 근거')}${growthEvidenceMarkup(item.aiEvidenceIds, analysis, 'AI 제안 근거')}${growthEvidenceMarkup(item.teamContextIds, analysis, '팀 맥락')}</article>`).join('') || '<p class="growth-empty-note">학생 개인의 실제 행동을 확인할 수 있는 근거가 아직 없습니다.</p>';
  const questions = (analysis.teacherQuestions || []).map((item) => `<li><strong>${esc(item.question)}</strong>${item.knownSoFar ? `<p>이미 확인된 점: ${esc(item.knownSoFar)}</p>` : ''}${growthEvidenceMarkup(item.evidenceIds, analysis, '관련 근거')}</li>`).join('');
  const status = analysis.recordDraftEvidenceIds?.length ? '확인된 학생 근거 기반 · 교사 검토용' : '학생 개인 행동 근거가 부족해 문장을 생성하지 않았습니다.';
  return `<div class="growth-analysis-structured"><section class="growth-summary-block"><div class="growth-section-title"><span>1</span><div><h4>핵심 성장 요약</h4><small>문제 인식 · 실제 행동 · 드러난 탐구 역량</small></div>${growthStatusBadge(analysis.summaryEvidenceIds?.length ? '확인됨' : '근거 부족')}</div><p>${esc(analysis.summary || '학생 개인의 성장을 요약할 충분한 근거가 아직 없습니다.')}</p>${growthEvidenceMarkup(analysis.summaryEvidenceIds, analysis, '요약 근거')}</section><section class="growth-analysis-section growth-activities-section"><div class="growth-simple-section-title"><span>2</span><div><h4>주요 탐구 활동 및 개별 기여</h4><small>의미 있는 활동 최대 5개 · 학생의 실제 행동 수준을 구분</small></div></div><div class="growth-section-content">${activities}${questions ? `<details class="growth-confirm-questions"><summary>교사 추가 확인 · ${analysis.teacherQuestions.length}개</summary><ul>${questions}</ul></details>` : ''}</div></section><section class="growth-analysis-section growth-record-section"><div class="growth-simple-section-title"><span>3</span><div><h4>생활기록부 작성 참고 문장</h4><small>${esc(status)}</small></div></div><div class="growth-section-content"><div class="growth-record-highlight"><p>${esc(analysis.recordDraft || '학생 개인의 구체적인 수행을 뒷받침하는 근거가 부족하여 참고 문장을 작성하지 않았습니다. 학생의 실제 활동이나 제출 자료가 추가되면 다시 분석해 주세요.')}</p><div class="growth-record-actions"><button type="button" class="small-outline copy-growth-record" data-draft-id="${esc(draft.id)}" ${analysis.recordDraft ? '' : 'disabled'}>문장 복사</button><span>문장을 복사한 뒤 교사가 사실과 표현을 검토해 주세요.</span></div></div><label class="growth-record-editor-label">교사가 검토·수정할 참고 문장<textarea class="growth-record-draft" data-draft-id="${esc(draft.id)}" placeholder="확인된 학생 행동을 근거와 함께 다듬어 주세요.">${esc(analysis.recordDraft || '')}</textarea></label><div class="growth-record-footer"><span>${esc(memberName)} · 교사 검토용</span><button class="small-outline save-growth-record" data-draft-id="${esc(draft.id)}">수정 문장 저장</button></div>${growthEvidenceMarkup(analysis.recordDraftEvidenceIds, analysis, '문장 근거')}</div></section>${analysis.teamContextNotice ? `<p class="growth-team-context-notice">${esc(analysis.teamContextNotice)}</p>` : ''}</div>`;
}

function growthEvidenceCount(member) {
  const analysis = member?.draft?.analysis;
  if (!analysis) return 0;
  const ids = [
    ...(analysis.summaryEvidenceIds || []),
    ...(analysis.recordDraftEvidenceIds || []),
    ...(analysis.activities || []).flatMap((item) => [...(item.evidenceIds || []), ...(item.aiEvidenceIds || []), ...(item.teamContextIds || [])]),
    ...(analysis.changeProcess || []).flatMap((item) => [...(item.problemEvidenceIds || []), ...(item.attemptEvidenceIds || []), ...(item.feedbackEvidenceIds || []), ...(item.applicationEvidenceIds || []), ...(item.changeEvidenceIds || [])])
  ];
  return new Set(ids).size;
}

function growthActivityPreview(member) {
  const activity = member?.draft?.analysis?.activities?.find((item) => item.studentContribution || item.problem || item.outcome);
  if (!activity) {
    const record = (member?.activityTimeline || []).find((item) => item.type === 'question' || item.type === 'attachment');
    if (record?.type === 'attachment') return `제출 자료 · ${record.filename || '파일'}${record.content ? ` · ${record.content}` : ''}`;
    if (record?.content) return `학생 질문 · ${record.content}`;
    return member?.recordCount ? `학생 기록 ${member.recordCount}건 · 근거 분석 전` : '분석할 학생 개인 기록이 없습니다.';
  }
  return activity.studentContribution || activity.problem || activity.outcome;
}

function growthChangePreview(member) {
  const analysis = member?.draft?.analysis;
  const verified = analysis?.version >= 4
    ? (analysis.changeProcess || []).find((item) => item.applicationEvidenceIds?.length && item.changeEvidenceIds?.length && item.actualApplication && item.observedChange)
    : null;
  if (verified) return verified.observedChange || verified.actualApplication;
  const activity = (analysis?.activities || []).find((item) => item.evidenceIds?.length && ['실제 수행', '결과 분석·개선'].includes(item.actionLevel) && item.outcome);
  return activity?.outcome || '실제 반영 또는 변화는 확인되지 않았습니다.';
}

function renderStructuredGrowthDraftV4(draft, memberName, teamId) {
  const analysis = draft.analysis;
  const activities = (analysis.activities || []).slice(0, 5).map((item, index) => {
    const lines = [['학생이 실제로 한 행동', item.studentContribution], ['해결 시도', item.resolution], ['확인된 결과', item.outcome], ['탐구 과정에서 드러난 점', item.growthMeaning]].filter(([, value]) => value);
    return `<article class="growth-activity-card"><div class="growth-activity-title"><span>${index + 1}</span><strong>${esc(item.problem || '탐구 활동')}</strong><span class="growth-action-level">${esc(item.actionLevel || '문제 인식')}</span></div>${lines.map(([label, value]) => `<div class="growth-activity-line"><strong>${label}</strong><p>${esc(value)}</p></div>`).join('')}${item.aiSuggestion ? `<div class="growth-ai-distinction"><strong>AI가 제안한 내용 · 학생의 수행과 구분</strong><p>${esc(item.aiSuggestion)}</p></div>` : ''}${growthEvidenceMarkup(item.evidenceIds, analysis, '학생 개인 근거', teamId)}${growthEvidenceMarkup(item.aiEvidenceIds, analysis, 'AI 피드백 근거', teamId)}${growthEvidenceMarkup(item.teamContextIds, analysis, '팀 맥락 · 개인 수행 아님', teamId)}</article>`;
  }).join('') || '<p class="growth-empty-note">학생 개인의 실제 행동을 확인할 수 있는 근거가 아직 없습니다.</p>';
  const timeline = (analysis.changeProcess || []).map((item, index) => {
    const steps = [['문제 발견', item.problem, item.problemEvidenceIds, '학생 기록'], ['학생의 시도', item.studentAttempt, item.attemptEvidenceIds, '학생 기록'], ['AI 피드백', item.aiFeedback, item.feedbackEvidenceIds, 'AI 피드백'], ['실제 반영', item.actualApplication, item.applicationEvidenceIds, '학생 기록'], ['이후 변화', item.observedChange, item.changeEvidenceIds, '학생 기록']];
    return `<article class="growth-change-card"><h5>변화 과정 ${index + 1}</h5><ol>${steps.map(([label, value, ids, sourceLabel]) => `<li class="${value ? 'has-evidence' : 'not-recorded'}"><span>${label}</span><p>${value ? esc(value) : '기록에서 확인되지 않음'}</p>${value ? growthEvidenceMarkup(ids, analysis, sourceLabel, teamId) : ''}</li>`).join('')}</ol></article>`;
  }).join('');
  const questions = (analysis.teacherQuestions || []).map((item) => `<li><strong>${esc(item.question)}</strong>${item.knownSoFar ? `<p>이미 확인된 점: ${esc(item.knownSoFar)}</p>` : ''}${growthEvidenceMarkup(item.evidenceIds, analysis, '관련 근거', teamId)}</li>`).join('');
  const recordStatus = analysis.recordDraftEvidenceIds?.length ? '학생 개인 근거가 연결됨 · 교사 검토용' : '개인 행동 근거가 부족해 문장을 생성하지 않았습니다.';
  return `<div class="growth-analysis-structured"><section class="growth-summary-block"><div class="growth-section-title"><span>1</span><div><h4>핵심 성장 요약</h4><small>문제의식 · 실제 행동 · 확인된 변화</small></div>${growthStatusBadge(analysis.summaryEvidenceIds?.length ? '확인됨' : '근거 부족')}</div><p>${esc(analysis.summary || '학생 개인의 성장을 요약할 충분한 근거가 아직 없습니다.')}</p>${growthEvidenceMarkup(analysis.summaryEvidenceIds, analysis, '요약 근거', teamId)}</section><section class="growth-analysis-section growth-activities-section"><div class="growth-simple-section-title"><span>2</span><div><h4>주요 탐구 활동 및 개별 기여</h4><small>학생이 실제로 한 행동과 관련 근거</small></div></div><div class="growth-section-content">${activities}</div></section><section class="growth-analysis-section growth-change-section"><div class="growth-simple-section-title"><span>3</span><div><h4>문제 해결 및 변화 과정</h4><small>발견 → 시도 → 피드백 → 실제 반영 → 이후 변화</small></div></div><div class="growth-section-content">${timeline || '<p class="growth-empty-note">기록에서 문제 해결과 변화의 연결 과정을 확인할 수 없습니다.</p>'}</div></section><section class="growth-analysis-section growth-record-section"><div class="growth-simple-section-title"><span>4</span><div><h4>생활기록부 작성 참고 문장</h4><small>${recordStatus}</small></div></div><div class="growth-section-content"><div class="growth-record-highlight"><p>${esc(analysis.recordDraft || '확인된 개인 수행 근거가 부족하여 참고 문장을 생성하지 않았습니다.')}</p><div class="growth-record-actions"><button type="button" class="small-outline copy-growth-record" data-draft-id="${esc(draft.id)}" ${analysis.recordDraft ? '' : 'disabled'}>문장 복사</button><span>실제 관찰과 대조해 최종 표현을 검토해 주세요.</span></div></div><label class="growth-record-editor-label">교사가 검토·수정할 참고 문장<textarea class="growth-record-draft" data-draft-id="${esc(draft.id)}" placeholder="확인된 학생 행동을 근거와 함께 다듬어 주세요.">${esc(analysis.recordDraft || '')}</textarea></label><div class="growth-record-footer"><span>${esc(memberName)} · 교사 검토용</span><button class="small-outline save-growth-record" data-draft-id="${esc(draft.id)}">수정 문장 저장</button></div>${growthEvidenceMarkup(analysis.recordDraftEvidenceIds, analysis, '문장 근거', teamId)}</div></section>${analysis.teacherQuestions?.length ? `<details class="growth-teacher-questions-block"><summary>교사가 추가로 확인할 점 · ${analysis.teacherQuestions.length}개</summary><ul>${questions}</ul></details>` : ''}</div>`;
}

function renderGrowthRefined() {
  const scope = selectedScope();
  const teams = filterTeamsBySelection((growthData?.teams || []).filter((team) => team.members.length));
  const allStudents = teams.flatMap((team) => team.members.map((member) => ({ ...member, teamId: team.id, teamName: team.name, projectName: team.projectName, className: team.className })));
  const availableIds = new Set(allStudents.map((member) => `${member.teamId}::${member.id}`));
  if (!availableIds.has(growthSelectedStudentId)) {
    growthSelectedStudentId = '';
    document.body.style.overflow = growthModalPreviousOverflow;
  }
  const students = allStudents;
  const recordTotal = students.reduce((sum, member) => sum + (member.recordCount ?? (member.questionCount || 0) + (member.attachmentCount || 0)), 0);
  const changeTotal = students.reduce((sum, member) => sum + (member.verifiedChangeCount || 0), 0);
  const selectedMember = students.find((member) => `${member.teamId}::${member.id}` === growthSelectedStudentId);
  const selectedModal = selectedMember ? renderGrowthStudentDetailModal(selectedMember) : '';
  const studentCards = students.map((member) => {
    if (`${member.teamId}::${member.id}` === growthSelectedStudentId) return '';
    const draft = member.draft;
    const evidenceCount = draft ? (member.evidenceRecordCount ?? growthEvidenceCount(member)) : (member.recordCount || 0);
    const evidenceCountLabel = draft ? '연결 근거' : '학생 기록';
    return `<article class="student-growth-card"><div class="student-growth-card-top"><span class="student-growth-avatar" aria-hidden="true">${esc(member.name.slice(0, 1))}</span><div><h3>${esc(member.name)}${member.representative ? '<small>대표</small>' : ''}${member.demoAccount ? '<small class="demo-student-badge">시연</small>' : ''}</h3><p>${esc(member.studentNumber || '학번 기록 없음')} · ${esc(member.teamName)}</p></div><span class="growth-evidence-count">${evidenceCountLabel} ${evidenceCount}건</span></div><dl class="student-growth-summary"><div><dt>주요 탐구 활동</dt><dd>${esc(growthActivityPreview(member))}</dd></div><div><dt>확인된 문제 해결·변화</dt><dd>${esc(growthChangePreview(member))}</dd></div></dl><div class="student-growth-card-actions"><button type="button" class="small-outline" data-growth-select-student="${esc(member.teamId)}::${esc(member.id)}">상세 분석 보기</button>${draft ? '' : `<button type="button" class="primary-button generate-growth" data-team-id="${esc(member.teamId)}" data-member-id="${esc(member.id)}" ${member.recordCount ? '' : 'disabled'}>${member.recordCount ? '근거 분석 만들기' : '학생 기록 없음'}</button>`}</div></article>`;
  }).join('');
  const scopeLabel = scope.allProjects ? '전체 수업 및 프로젝트' : `${scope.project?.name || ''}${scope.selectedClass ? ` · ${scope.selectedClass.name}` : scope.project?.type === 'event' ? ' · 등록 연구팀' : ' · 모든 학급'}`;
  return `<section class="page-content growth-page"><div class="page-heading"><div><h1>학생 성장 분석</h1><p>연구 중 발견한 문제와 실제 행동, 방법의 수정과 변화를 근거 기록으로 살펴봅니다. 질문 횟수나 AI 피드백만으로 성장을 판단하지 않으며, 실제 적용과 변화가 근거에서 확인될 때만 표시합니다.</p></div></div>${renderAnalyticsSelectors('growth', teams)}<div class="growth-metric-grid"><article><span>분석 대상 학생</span><strong>${students.length}<small>명</small></strong><p>${esc(scopeLabel)}</p></article><article><span>축적된 탐구 기록</span><strong>${recordTotal}<small>건</small></strong><p>학생 질문과 제출 자료 · 활동량은 평가 점수가 아닙니다</p></article><article class="growth-metric-confirmed"><span>실제 변화가 확인된 기록</span><strong>${changeTotal}<small>건</small></strong><p>학생 개인 근거에 실제 반영과 변화가 함께 기록된 경우</p></article></div><div class="growth-roster-heading"><div><h2>학생별 탐구 활동</h2><p>학생 간 순위가 아니라 각 학생의 근거와 변화 여부를 따로 보여줍니다.</p></div><span>${students.length}명</span></div><div class="student-growth-list">${studentCards || '<p class="empty-state">선택 범위에 승인된 연구팀 학생이 없습니다.</p>'}</div>${selectedModal}</section>`;
}

function renderGrowthStudentDetailModal(member) {
  const draft = member.draft;
  const analysis = draft?.analysis;
  const detailContent = draft
    ? analysis?.version >= 3
      ? `${analysis.version < 4 ? '<div class="growth-legacy-note">이전 분석 기록은 보존되어 있습니다. 과거 분석에는 문제 해결 단계별 연결 자료가 없을 수 있습니다.</div>' : ''}${renderStructuredGrowthDraftV4(draft, member.name, member.teamId)}<div class="growth-reanalysis-action"><button type="button" class="primary-button generate-growth" data-team-id="${esc(member.teamId)}" data-member-id="${esc(member.id)}">새 근거로 다시 분석</button></div>`
      : `<div class="growth-legacy-note">이전 형식의 분석 기록을 보존했습니다. 새 분석을 만들면 근거에 연결된 내용을 확인할 수 있습니다.</div><details class="growth-legacy-details"><summary>이전 분석 원문</summary><textarea class="growth-draft-editor" data-draft-id="${esc(draft.id)}">${esc(cleanGrowthDraftText(draft.content))}</textarea><button class="small-outline save-growth-draft" data-draft-id="${esc(draft.id)}">이전 초안 수정 저장</button></details><button type="button" class="primary-button generate-growth" data-team-id="${esc(member.teamId)}" data-member-id="${esc(member.id)}">새 근거로 다시 분석</button>`
    : `<div class="growth-detail-empty"><p>${member.recordCount ? '이 학생의 상세 분석은 아직 생성되지 않았습니다.' : '분석에 사용할 학생 개인 기록이 아직 없습니다.'}</p><button type="button" class="primary-button generate-growth" data-team-id="${esc(member.teamId)}" data-member-id="${esc(member.id)}" ${member.recordCount ? '' : 'disabled'}>${member.recordCount ? '근거 분석 만들기' : '학생 기록 없음'}</button></div>`;
  return `<div class="growth-detail-modal" data-growth-modal><button type="button" class="growth-detail-backdrop" data-growth-close aria-label="상세 분석 닫기"></button><section class="growth-student-detail" role="dialog" aria-modal="true" aria-labelledby="growthDetailTitle"><header><div><span class="growth-detail-context">${esc(member.projectName)} · ${esc(member.className)} · ${esc(member.teamName)}</span><h3 id="growthDetailTitle">${esc(member.name)}의 탐구 성장 분석</h3><p>확인된 근거를 연결합니다. AI 제안과 학생의 실제 행동을 구분합니다.</p></div><div class="growth-detail-header-actions"><span class="growth-review-badge">${draft ? draft.status === 'teacher-reviewed' ? '교사 검토 완료' : '교사 검토 필요' : '아직 분석하지 않음'}</span><button type="button" class="growth-detail-close" data-growth-close aria-label="상세 분석 닫기">×</button></div></header><div class="growth-student-detail-content">${detailContent}</div></section></div>`;
}

function cleanGrowthDraftText(value) {
  return String(value || '')
    .replace(/(?:단계 이력:\s*)?demo-stage-[a-z0-9-]+,\s*reason\s*[“"]([^”"]+)[”"]/gi, '단계 이력 사유: “$1”')
    .replace(/(?:단계 이력|학생 메시지|메시지|AI 피드백|피드백|근거)\s+(?:team-demo-[a-z0-9]+(?:-[a-z0-9]+)*|demo-(?:stage|question|answer|activity|history|team)-[a-z0-9-]+|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|[0-9a-f]{8})\s*:?/gi, '')
    .replace(/\bteam-demo-[a-z0-9]+(?:-[a-z0-9]+)*\b/gi, '')
    .replace(/\bdemo-(?:stage|question|answer|activity|history|team)-[a-z0-9-]+\b/gi, '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b[0-9a-f]{8}\b/gi, '')
    .replace(/\(\s*(?:[,;]\s*)*\)/g, '')
    .replace(/\(\s*(?:(?:메시지|AI 피드백|피드백|근거)\s*[,;:]?\s*)+\)/gi, '')
    .replace(/\(\s*(?:근거|출처|참고)\s*[:：]\s*(?:[→←,;]\s*)*\)/gi, '')
    .replace(/\(\s*[,;]\s*/g, '(')
    .replace(/\s*[,;]\s*\)/g, ')')
    .replace(/\(\s*:\s*/g, '(')
    .replace(/\s{2,}([:)])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,;])/g, '$1');
}

function bindViewCommon() {
  $$('[data-go]').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.go)));
  $$('[data-team-details]').forEach((button) => button.addEventListener('click', () => openTeamDetail(button.dataset.teamDetails)));
  $$('[data-team-conversation]').forEach((button) => button.addEventListener('click', () => openTeamConversation(button.dataset.teamConversation)));
  $$('[data-team-review-record]').forEach((button) => button.addEventListener('click', async () => {
    teamConversationReturnScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    await openTeamConversation(button.dataset.teamReviewRecord);
  }));
  $$('[data-question-team]').forEach((button) => button.addEventListener('click', async () => { const team = data.teams.find((item) => item.id === button.dataset.questionTeam); if (!team) return; teacherSelection = { projectId: team.projectId, classId: team.classId, teamId: team.id }; await navigate('process'); await openTeamDetail(team.id); }));
}

function bindDashboardFilters() {
  bindAnalyticsSelectors('dashboard');
  $$('[data-dashboard-stage]').forEach((button) => button.addEventListener('click', () => {
    const stage = button.dataset.dashboardStage;
    dashboardSelectedStage = dashboardSelectedStage === stage ? '' : stage;
    dashboardSelectedStageTeamId = '';
    renderView('dashboard');
  }));
  $$('[data-dashboard-stage-team]').forEach((button) => button.addEventListener('click', async () => {
    dashboardSelectedStageTeamId = button.dataset.dashboardStageTeam;
    if (!dashboardStudentRoster) {
      try { dashboardStudentRoster = await api('/api/teacher/students'); }
      catch { dashboardStudentRoster = { students: [] }; }
    }
    renderView('dashboard');
    requestAnimationFrame(() => $('.dashboard-stage-team-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }));
  $$('[data-dashboard-stage-clear]').forEach((button) => button.addEventListener('click', () => {
    dashboardSelectedStage = '';
    dashboardSelectedStageTeamId = '';
    renderView('dashboard');
  }));
  $$('[data-dashboard-stage-clear-team]').forEach((button) => button.addEventListener('click', () => {
    dashboardSelectedStageTeamId = '';
    renderView('dashboard');
  }));
  $$('[data-dashboard-growth-student]').forEach((button) => button.addEventListener('click', async () => {
    const [teamId, memberId] = button.dataset.dashboardGrowthStudent.split('::');
    const team = data.teams.find((item) => item.id === teamId);
    if (!team || !memberId) return;
    growthModalPreviousSelection = { ...teacherSelection };
    growthSelectedStudentId = `${teamId}::${memberId}`;
    teacherSelection = { projectId: team.projectId, classId: team.classId, classProjectId: '', teamId };
    growthModalReturnView = 'dashboard';
    growthModalPreviousOverflow = document.body.style.overflow;
    growthModalPreviousScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    await navigate('growth');
  }));
  $$('[data-dashboard-stage-open-record]').forEach((button) => button.addEventListener('click', async () => {
    const team = data.teams.find((item) => item.id === button.dataset.dashboardStageOpenRecord);
    if (!team) return;
    teamConversationReturnView = 'dashboard';
    teamConversationPreviousSelection = { ...teacherSelection };
    teacherSelection = { projectId: team.projectId, classId: team.classId, teamId: team.id };
    processManagementTab = 'details';
    teamConversationReturnScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    await openTeamConversation(team.id);
  }));
  $$('[data-dashboard-stage-assignment]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = $('button[type="submit"]', form);
    const stage = $('select[name="stage"]', form)?.value;
    const reason = $('textarea[name="reason"]', form)?.value.trim();
    if (!stage || !reason) { toast('연구 단계와 배정 근거를 모두 입력해 주세요.'); return; }
    submitButton.disabled = true;
    try {
      await api(`/api/teacher/teams/${encodeURIComponent(form.dataset.dashboardStageAssignment)}/stage`, { method: 'PATCH', body: JSON.stringify({ stage, reason }) });
      await refreshData();
      renderView('dashboard');
      toast('교사가 확인한 연구 단계를 저장했습니다.');
    } catch (error) {
      submitButton.disabled = false;
      toast(error.message || '연구 단계를 저장하지 못했습니다.');
    }
  }));
  $('#dashboardTeamSort')?.addEventListener('change', (event) => {
    dashboardTeamSort = event.target.value;
    renderView('dashboard');
  });
  $$('[data-dashboard-team]').forEach((button) => button.addEventListener('click', async () => {
    const team = data.teams.find((item) => item.id === button.dataset.dashboardTeam); if (!team) return;
    teacherSelection = { projectId: team.projectId, classId: team.classId, teamId: team.id };
    await navigate('process'); await openTeamDetail(team.id);
  }));
}

function bindTeacherView(target) {
  bindViewCommon();
  bindHierarchyTree(target);
  if (target === 'dashboard') bindDashboardFilters();
  if (target === 'students') bindStudents();
  if (target === 'courses') bindCourses();
  if (target === 'materials') bindMaterials();
  if (target === 'process') { bindProcess(); bindProcessWorkspace(); bindAnalyticsSelectors('process'); }
  if (target === 'growth') { bindAnalyticsSelectors('growth'); bindGrowth(); }
}

function bindScopeNavigation(target) {
  $$('[data-scope-project]').forEach((button) => button.addEventListener('click', () => {
    const project = data.projects.find((item) => item.id === button.dataset.scopeProject);
    teacherSelection = { projectId: button.dataset.scopeProject, classId: project?.type === 'event' ? project.classes[0]?.id || '' : '', teamId: '' };
    stopTeacherLiveMonitoring(); renderNavigation(); renderView(target);
  }));
  $$('[data-scope-class]').forEach((button) => button.addEventListener('click', () => {
    teacherSelection.classId = button.dataset.scopeClass;
    teacherSelection.teamId = '';
    stopTeacherLiveMonitoring(); renderNavigation(); renderView(target);
  }));
}

function bindProcessWorkspace() {
  $$('[data-process-tab]').forEach((button) => button.addEventListener('click', () => { processManagementTab = button.dataset.processTab; renderView('process'); }));
  $$('[data-process-project]').forEach((button) => button.addEventListener('click', async () => {
    const project = data.projects.find((item) => item.id === button.dataset.processProject);
    teacherSelection = { projectId: button.dataset.processProject, classId: project?.type === 'event' ? project.classes[0]?.id || '' : '', teamId: '' };
    try { processDiagnostics = await refreshProjectDiagnosticScope([button.dataset.processProject]); renderNavigation(); renderView('process'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-process-class]').forEach((button) => button.addEventListener('click', async () => {
    teacherSelection.classId = button.dataset.processClass; teacherSelection.teamId = '';
    try { processDiagnostics = await refreshProjectDiagnosticScope([teacherSelection.projectId]); renderNavigation(); renderView('process'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-evidence-team]').forEach((button) => button.addEventListener('click', async () => {
    const teamId = button.dataset.evidenceTeam; const team = data.teams.find((item) => item.id === teamId); if (!team) return;
    teacherSelection = { projectId: team.projectId, classId: team.classId, teamId };
    try { await navigate('process'); await openTeamDetail(teamId); requestAnimationFrame(() => { const node = $(`[data-teacher-message="${CSS.escape(button.dataset.evidenceMessage)}"]`, $('#teacherLiveMessages')); node?.scrollIntoView({ behavior: 'smooth', block: 'center' }); node?.classList.add('stage-jump-highlight'); }); }
    catch (error) { toast(error.message); }
  }));
  const closeStageMentorModal = () => {
    processDiagnosisTeamId = '';
    processDiagnosisBusyTeamId = '';
    processDiagnosisError = '';
    document.body.style.overflow = processDiagnosisPreviousOverflow;
    renderView('process');
    requestAnimationFrame(() => {
      window.scrollTo({ top: processDiagnosisPreviousScroll.windowY, left: 0, behavior: 'auto' });
      $('#home')?.scrollTo({ top: processDiagnosisPreviousScroll.mainTop, left: 0, behavior: 'auto' });
    });
  };
  $$('[data-close-stage-mentor]').forEach((button) => button.addEventListener('click', closeStageMentorModal));
  $$('.stage-mentor-modal').forEach((modal) => modal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeStageMentorModal(); }
  }));
  $$('[data-team-diagnose]').forEach((button) => button.addEventListener('click', async () => {
    const team = (processDiagnostics?.teams || []).find((item) => item.id === button.dataset.teamDiagnose);
    if (!team) { toast('선택한 연구팀을 찾을 수 없습니다.'); return; }
    processDiagnosisTeamId = team.id;
    processDiagnosisBusyTeamId = team.id;
    processDiagnosisError = '';
    processDiagnosisPreviousOverflow = document.body.style.overflow;
    processDiagnosisPreviousScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    document.body.style.overflow = 'hidden';
    renderView('process');
    requestAnimationFrame(() => $('.stage-mentor-close')?.focus({ preventScroll: true }));
    try {
      const result = await api('/api/teacher/research-diagnostics', { method: 'POST', body: JSON.stringify({ projectId: team.projectId || teacherSelection.projectId, classId: team.classId || teacherSelection.classId, teamId: team.id }) });
      const updatedTeam = result.teams?.find((item) => item.id === team.id);
      const currentTeams = processDiagnostics?.teams || [];
      processDiagnostics = { ...processDiagnostics, teams: currentTeams.some((item) => item.id === team.id) ? currentTeams.map((item) => item.id === team.id && updatedTeam ? updatedTeam : item) : [...currentTeams, updatedTeam].filter(Boolean), generatedAt: result.generatedAt || processDiagnostics?.generatedAt };
      processDiagnosisBusyTeamId = '';
      processManagementTab = 'details';
      renderView('process');
      requestAnimationFrame(() => $(`[data-process-team="${CSS.escape(team.id)}"] .stage-mentor-evaluation`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    } catch (error) {
      processDiagnosisBusyTeamId = '';
      processDiagnosisError = error.message || 'AI 멘토 진단을 불러오지 못했습니다.';
      renderView('process');
    }
  }));
  $('#runResearchDiagnostics')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; processDiagnosticBusy = true; button.disabled = true; button.textContent = '근거 분석 중…';
    try {
      const scope = selectedScope();
      let projects = scope.allProjects ? data.projects : data.projects.filter((item) => item.id === scope.projectId);
      if (scope.classId && scope.classProjectId) projects = projects.filter((item) => item.id === scope.classProjectId);
      if (scope.teamId) projects = projects.filter((item) => item.id === data.teams.find((team) => team.id === scope.teamId)?.projectId);
      for (const project of projects) {
        const classId = scope.classId && (!scope.classProjectId || scope.classProjectId === project.id) ? scope.classId : '';
        const teamId = scope.teamId && data.teams.find((team) => team.id === scope.teamId)?.projectId === project.id ? scope.teamId : '';
        await api('/api/teacher/research-diagnostics', { method: 'POST', body: JSON.stringify({ projectId: project.id, classId, teamId }) });
      }
      processDiagnostics = await loadProcessDiagnostics();
      processDiagnosticBusy = false; renderView('process');
      toast(`선택 범위 ${processDiagnostics.teams?.length || 0}개 팀의 진단을 갱신했습니다. 윤리·안전은 교사 확인 전까지 정황으로 표시됩니다.`);
    } catch (error) { processDiagnosticBusy = false; button.disabled = false; button.textContent = 'AI 진단 업데이트'; toast(error.message); }
  });
}

function bindAnalyticsSelectors(kind) {
  const clearStageSelection = () => {
    if (kind === 'dashboard') { dashboardSelectedStage = ''; dashboardSelectedStageTeamId = ''; }
  };
  const refreshAnalyticsView = async () => {
    try {
      if (kind === 'process') {
        const scope = selectedScope();
        const targetProjects = scope.allProjects ? data.projects.map((item) => item.id) : [scope.projectId];
        processDiagnostics = await refreshProjectDiagnosticScope(targetProjects);
      }
      renderNavigation(); renderView(kind);
    } catch (error) { toast(error.message); }
  };
  $(`#${kind}ProjectSelect`)?.addEventListener('change', (event) => {
    clearStageSelection();
    teacherSelection = { projectId: event.target.value || ALL_PROJECTS, classId: '', classProjectId: '', teamId: '' };
    const classSelect = $(`#${kind}ClassSelect`);
    const teamSelect = $(`#${kind}TeamSelect`);
    if (classSelect) classSelect.value = '';
    if (teamSelect) teamSelect.value = '';
    refreshAnalyticsView();
  });
  $(`#${kind}ClassSelect`)?.addEventListener('change', (event) => {
    clearStageSelection();
    if (selectedScope().allProjects && event.target.value.startsWith('event::')) {
      teacherSelection = { projectId: event.target.value.slice('event::'.length), classId: '', classProjectId: '', teamId: '' };
      refreshAnalyticsView();
      return;
    }
    teacherSelection.classId = event.target.value;
    teacherSelection.classProjectId = '';
    if (selectedScope().allProjects && event.target.value.includes('::')) {
      const [classProjectId, classId] = event.target.value.split('::');
      teacherSelection.classProjectId = classProjectId;
      teacherSelection.classId = classId;
    }
    teacherSelection.teamId = '';
    refreshAnalyticsView();
  });
  $(`#${kind}TeamSelect`)?.addEventListener('change', (event) => {
    clearStageSelection();
    teacherSelection.teamId = event.target.value;
    refreshAnalyticsView();
  });
  if (kind === 'growth') $$('#growthStudentSelect').forEach((select) => select.addEventListener('change', (event) => {
    growthSelectedStudentId = event.target.value;
    renderView('growth');
  }));
  $$('[data-select-analytics-team]').forEach((button) => button.addEventListener('click', () => {
    const team = data.teams.find((item) => item.id === button.dataset.selectAnalyticsTeam);
    if (!team) return;
    teacherSelection.teamId = team.id;
    refreshAnalyticsView();
  }));
}

function renderRosterPreviewPanelLegacy() {
  const bulkForm = $('#bulkStudentForm');
  const result = $('#bulkResult');
  if (!bulkForm || !result) return;
  let panel = $('#rosterPreviewPanel');
  if (!panel) { panel = document.createElement('section'); panel.id = 'rosterPreviewPanel'; panel.className = 'roster-preview-panel'; result.after(panel); }
  if (!rosterPreview) { panel.hidden = true; panel.innerHTML = ''; return; }
  const classSelect = $('[name="classId"]', bulkForm);
  const selectedClassId = rosterPreview.selectedClassId || classSelect?.value || rosterPreview.classes.find((item) => item.selectable)?.classId || '';
  rosterPreview.selectedClassId = selectedClassId;
  const selectedGroup = rosterPreview.classes.find((item) => item.classKey === selectedClassId);
  const allPreviewSelected = selectedClassId === '__all_preview__';
  const visibleRows = allPreviewSelected ? rosterPreview.rows : rosterPreview.rows.filter((row) => row.classKey === selectedClassId);
  const targetClassId = rosterPreview.targetClassId || selectedGroup?.classId || rosterPreview.defaultTargetClassId || classSelect?.value || '';
  rosterPreview.targetClassId = targetClassId;
  const rows = allPreviewSelected ? [] : visibleRows.filter((row) => Boolean(targetClassId && row.studentNumber && row.name));
  panel.hidden = false;
  panel.innerHTML = `<div class="roster-preview-heading"><div><span class="card-kicker">ROSTER PREVIEW · 원본 ${rosterPreview.total}명</span><h3>${esc(rosterPreview.project.name)} 학생 미리보기</h3><p>모든 시트와 학급 자료를 먼저 읽었습니다. 전체 명단을 확인한 뒤 등록할 수업·학급을 선택하세요. 등록 전에는 명단이 변경되지 않습니다.</p></div><button type="button" class="icon-quiet" id="cancelRosterPreview">취소</button></div><div class="roster-preview-summary"><span>파일 학생 행 ${rosterPreview.total}명</span><span>학급 그룹 ${rosterPreview.classes.length}개</span><span>${allPreviewSelected ? `전체 미리보기 ${visibleRows.length}명` : `선택 학급 ${rows.length}명`}</span>${rosterPreview.unmatched ? `<span class="roster-preview-warning">수업에 없는 학급 ${rosterPreview.unmatched}명</span>` : ''}${rosterPreview.headerVerified ? '<span>9행 머리글 확인</span>' : '<span class="roster-preview-warning">9행 머리글 미확인 · 고정 열에서 데이터 판독</span>'}</div><label class="roster-preview-class-picker">미리보기 / 등록 학급<select id="rosterPreviewClass"><option value="__all_preview__" ${allPreviewSelected ? 'selected' : ''}>전체 학급 미리보기 · ${rosterPreview.total}명 · 등록 불가</option>${rosterPreview.classes.map((group) => `<option value="${esc(group.classId || `unmatched:${group.className}`)}" ${group.classId === selectedClassId ? 'selected' : ''} ${group.selectable ? '' : 'disabled'}>${group.selectable ? '' : '현재 수업에 미등록 · '}${esc(group.className)} · ${group.count}명</option>`).join('')}</select></label><div class="roster-preview-table-wrap"><table class="roster-preview-table"><thead><tr><th>엑셀 위치</th><th>이름</th><th>학년</th><th>반</th><th>번호</th><th>등록 대상</th></tr></thead><tbody>${visibleRows.slice(0, 100).map((row) => `<tr class="${row.matched ? '' : 'unmatched'}"><td>${esc(row.sheet)} · ${row.row}행</td><td>${esc(row.name)}</td><td>${esc(row.grade || '—')}</td><td>${esc(row.className || '미확인')}</td><td>${esc(row.studentNumber)}</td><td>${row.matched ? '등록 가능' : '선택 수업에 해당 학급 없음'}</td></tr>`).join('') || '<tr><td colspan="6">미리볼 학생 행이 없습니다.</td></tr>'}</tbody></table>${visibleRows.length > 100 ? `<small>미리보기는 첫 100명만 표시합니다. 현재 보기 ${visibleRows.length}명입니다.</small>` : ''}</div><div class="roster-preview-footer"><span>${allPreviewSelected ? '등록하려면 한 학급을 선택하세요.' : selectedGroup ? `${esc(selectedGroup.className)} · ${rows.length}명 등록 예정` : '선택한 학급을 현재 수업에서 찾지 못했습니다.'}</span><button type="button" class="primary-button" id="confirmRosterImport" ${rows.length ? '' : 'disabled'}>미리보기 확인 후 ${rows.length}명 등록</button></div>`;
  $('#rosterPreviewClass', panel)?.addEventListener('change', (event) => {
    rosterPreview.selectedClassId = event.target.value;
    if (classSelect && event.target.value && event.target.value !== '__all_preview__') classSelect.value = event.target.value;
    renderRosterPreviewPanel();
  });
  $('#cancelRosterPreview', panel)?.addEventListener('click', () => { rosterPreview = null; $('#rosterFile').value = ''; renderRosterPreviewPanel(); });
  $('#confirmRosterImport', panel)?.addEventListener('click', async (event) => {
    const button = event.currentTarget; const chosen = rosterPreview.rows.filter((row) => row.classId === rosterPreview.selectedClassId && row.matched);
    if (!chosen.length) return;
    button.disabled = true; button.textContent = '학생을 등록하고 있어요…';
    try {
      const rows = chosen.map((row) => ({ project: rosterPreview.project.id, class: row.classId, studentNumber: row.studentNumber, name: row.name, __row: row.row, __sheet: row.sheet }));
      const result = await api('/api/teacher/students/bulk', { method: 'POST', body: JSON.stringify({ rows }) });
      rosterPreview = null; await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast(`${result.count}명 학생을 등록했습니다. 다른 학급은 출석부를 다시 미리보기해 선택할 수 있습니다.`);
    } catch (error) { button.disabled = false; button.textContent = `미리보기 확인 후 ${chosen.length}명 등록`; const details = error.details || []; $('#bulkResult').innerHTML = `<div class="bulk-errors"><strong>${esc(error.message)}</strong>${details.map((item) => `<div>${item.sheet ? `${esc(item.sheet)} 시트 · ` : ''}${item.row}행: ${item.errors.map(esc).join(' · ')}</div>`).join('')}</div>`; }
  });
}

function renderRosterPreviewPanel() {
  const bulkForm = $('#bulkStudentForm');
  const result = $('#bulkResult');
  if (!bulkForm || !result) return;
  let panel = $('#rosterPreviewPanel');
  if (!panel) { panel = document.createElement('section'); panel.id = 'rosterPreviewPanel'; panel.className = 'roster-preview-panel'; result.after(panel); }
  if (!rosterPreview) { panel.hidden = true; panel.innerHTML = ''; return; }

  const classSelect = $('[name="classId"]', bulkForm);
  const sourceKey = '__all_preview__';
  const allSelected = true;
  rosterPreview.selectedClassId = sourceKey;
  const visibleRows = rosterPreview.rows;
  const targetClassId = rosterPreview.targetClassId || rosterPreview.defaultTargetClassId || classSelect?.value || '';
  rosterPreview.targetClassId = targetClassId;
  const targetClass = (rosterPreview.targetClasses || []).find((item) => item.id === targetClassId);
  const importRows = visibleRows.filter((row) => row.studentNumber && row.name);
  const classOptions = (rosterPreview.targetClasses || []).map((item) => `<option value="${esc(item.id)}" ${item.id === targetClassId ? 'selected' : ''}>${esc(item.name)}</option>`).join('');
  panel.hidden = false;
  panel.innerHTML = `<div class="roster-preview-heading"><div><span class="card-kicker">ROSTER PREVIEW · 원본 ${rosterPreview.total}명</span><h3>${esc(rosterPreview.project.name)} 학생 미리보기</h3><p>수업을 진행하는 학급과 학생의 원반은 별도로 관리합니다. 여러 원반 학생을 한꺼번에 골라 같은 수업 운영 학급에 등록할 수 있으며, 원반 정보는 학생 명단에 보존됩니다.</p></div><button type="button" class="icon-quiet" id="cancelRosterPreview">취소</button></div><div class="roster-preview-summary"><span>파일 학생 행 ${rosterPreview.total}명</span><span>학생 원반 그룹 ${rosterPreview.classes.length}개</span><span>${allSelected ? `전체 원반 ${visibleRows.length}명 선택` : `선택 원반 ${importRows.length}명 선택`}</span>${rosterPreview.headerVerified ? '<span>9행 머리글 확인</span>' : '<span class="roster-preview-warning">9행 머리글 미확인 · 고정 열에서 데이터 판독</span>'}</div><label class="roster-preview-class-picker">가져올 학생 원반<select id="rosterPreviewClass"><option value="__all_preview__" ${allSelected ? 'selected' : ''}>모든 원반 · 전체 ${rosterPreview.total}명</option>${rosterPreview.classes.map((group) => `<option value="${esc(group.classKey)}" ${group.classKey === sourceKey ? 'selected' : ''}>${esc(group.className)} · ${group.count}명</option>`).join('')}</select></label><label class="roster-preview-class-picker">수업을 진행할 학급<select id="rosterPreviewTargetClass">${classOptions || '<option value="">등록 가능한 학급이 없습니다</option>'}</select></label><div class="roster-preview-table-wrap"><table class="roster-preview-table"><thead><tr><th>엑셀 위치</th><th>이름</th><th>학년</th><th>원반</th><th>번호</th><th>수업 운영 학급</th></tr></thead><tbody>${visibleRows.slice(0, 100).map((row) => `<tr><td>${esc(row.sheet)} · ${row.row}행</td><td>${esc(row.name)}</td><td>${esc(row.grade || '—')}</td><td>${esc(row.homeClassName || row.classLabel || '미기록')}</td><td>${esc(row.studentNumber)}</td><td>${esc(targetClass?.name || '학급을 선택해 주세요')}</td></tr>`).join('') || '<tr><td colspan="6">미리볼 학생 행이 없습니다.</td></tr>'}</tbody></table>${visibleRows.length > 100 ? `<small>첫 100명을 표시합니다. 현재 보기 ${visibleRows.length}명입니다.</small>` : ''}</div><div class="roster-preview-footer"><span>${allSelected ? `모든 원반 · ${esc(targetClass?.name || '수업 운영 학급 미선택')}에 ${importRows.length}명 등록 예정` : `${esc(sourceGroup?.className || '선택 원반')} → ${esc(targetClass?.name || '수업 운영 학급 미선택')} · ${importRows.length}명 등록 예정`}</span><button type="button" class="primary-button" id="confirmRosterImport" ${importRows.length && targetClassId ? '' : 'disabled'}>확인 후 ${importRows.length}명 등록</button></div>`;

  const previewSummary = $('.roster-preview-summary', panel);
  if (previewSummary) previewSummary.innerHTML = `<span>확인할 학생 ${importRows.length}명</span>`;
  const previewHelp = $('.roster-preview-heading p', panel);
  if (previewHelp) previewHelp.textContent = '학번은 학년·반·번호를 합친 5자리입니다. 예: 3학년 2반 15번은 30215입니다.';
  $('#rosterPreviewClass', panel)?.closest('label')?.remove();
  const previewTable = $('.roster-preview-table', panel);
  if (previewTable) {
    const header = $('thead tr', previewTable);
    if (header) header.innerHTML = '<th>학번</th><th>이름</th>';
    $$('tbody tr', previewTable).forEach((row) => {
      const cells = $$('td', row);
      if (cells.length >= 6) row.replaceChildren(cells[4], cells[1]);
      else row.innerHTML = '<td colspan="2">미리볼 학생 행이 없습니다.</td>';
    });
  }
  $('#rosterPreviewClass', panel)?.addEventListener('change', (event) => { rosterPreview.selectedClassId = event.target.value; renderRosterPreviewPanel(); });
  $('#rosterPreviewTargetClass', panel)?.addEventListener('change', (event) => { rosterPreview.targetClassId = event.target.value; if (classSelect) classSelect.value = event.target.value; renderRosterPreviewPanel(); });
  $('#cancelRosterPreview', panel)?.addEventListener('click', () => { rosterPreview = null; $('#rosterFile').value = ''; renderRosterPreviewPanel(); });
  $('#confirmRosterImport', panel)?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const chosen = rosterPreview.rows.filter((row) => row.studentNumber && row.name);
    if (!chosen.length || !rosterPreview.targetClassId) return;
    button.disabled = true; button.textContent = '학생을 등록하고 있어요…';
    try {
      const rows = chosen.map((row) => ({ project: rosterPreview.project.id, class: rosterPreview.targetClassId, studentNumber: row.studentNumber, name: row.name, __row: row.row, __sheet: row.sheet }));
      const response = await api('/api/teacher/students/bulk', { method: 'POST', body: JSON.stringify({ rows }) });
      rosterPreview = null; await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast(`${response.count}명을 ${targetClass?.name || '선택 학급'}에 등록했습니다.`);
    } catch (error) {
      button.disabled = false; button.textContent = `미리보기 확인 후 ${chosen.length}명 등록`;
      const details = error.details || [];
      $('#bulkResult').innerHTML = `<div class="bulk-errors"><strong>${esc(error.message)}</strong>${details.map((item) => `<div>${item.sheet ? `${esc(item.sheet)} 시트 · ` : ''}${item.row}행: ${item.errors.map(esc).join(' · ')}</div>`).join('')}</div>`;
    }
  });
}

function mountRosterPreview() {
  renderRosterPreviewPanel();
}

function bindStudents() {
  $$('[data-student-tab]').forEach((button) => button.addEventListener('click', () => { studentManagementTab = button.dataset.studentTab; renderView('students'); }));
  bindAnalyticsSelectors('students');
  if (studentManagementTab === 'teams') { bindTeamAdmin(); return; }
  $('#managedClassProject')?.addEventListener('change', (event) => {
    teacherSelection = { projectId: event.target.value, classId: '', teamId: '' };
    renderView('students');
  });
  $$('[data-class-edit]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-class-edit-form="${CSS.escape(button.dataset.classEdit)}"]`);
    if (form) form.hidden = !form.hidden;
    button.textContent = form?.hidden ? '수정' : '닫기';
  }));
  $$('[data-class-cancel]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-class-edit-form="${CSS.escape(button.dataset.classCancel)}"]`);
    if (form) form.hidden = true;
    const editButton = $(`[data-class-edit="${CSS.escape(button.dataset.classCancel)}"]`);
    if (editButton) editButton.textContent = '수정';
  }));
  $$('[data-class-edit-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('button[type="submit"]', form);
    const fields = Object.fromEntries(new FormData(form));
    const projectId = form.dataset.projectId;
    button.disabled = true;
    try {
      await api(`/api/teacher/classes/${encodeURIComponent(form.dataset.classEditForm)}`, { method: 'PATCH', body: JSON.stringify({ ...fields, projectId }) });
      await refreshData();
      studentsData = await api('/api/teacher/students');
      renderView('students');
      toast('학급 정보를 수정했습니다.');
    } catch (error) { button.disabled = false; toast(error.message || '학급을 수정하지 못했습니다.'); }
  }));
  $$('[data-class-delete]').forEach((button) => button.addEventListener('click', async () => {
    const classItem = data.projects.find((project) => project.id === button.dataset.projectId)?.classes.find((item) => item.id === button.dataset.classDelete);
    if (!classItem) return;
    if (!window.confirm(`‘${classItem.name}’ 학급을 삭제할까요? 학생 명단이나 연구팀이 있는 학급은 삭제되지 않습니다.`)) return;
    button.disabled = true;
    try {
      await api(`/api/teacher/classes/${encodeURIComponent(classItem.id)}`, { method: 'DELETE', body: JSON.stringify({ projectId: button.dataset.projectId }) });
      await refreshData();
      studentsData = await api('/api/teacher/students');
      renderView('students');
      toast('학급을 삭제했습니다.');
    } catch (error) { button.disabled = false; toast(error.message || '학급을 삭제하지 못했습니다.'); }
  }));
  $$('[data-roster-open]').forEach((button) => button.addEventListener('click', () => {
    const tools = $('#rosterTools');
    if (!tools) return;
    tools.open = true;
    const target = button.dataset.rosterOpen === 'bulk' ? $('#rosterFile') : $('#singleStudentForm');
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  $$('[data-roster-sort]').forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.rosterSort;
    rosterSort = { key, direction: rosterSort.key === key && rosterSort.direction === 'asc' ? 'desc' : 'asc' };
    renderView('students');
  }));
  const bulkForm = $('#bulkStudentForm');
  const singleForm = $('#singleStudentForm');
  const rosterHelp = $('.muted-copy', bulkForm?.parentElement || document);
  if (rosterHelp) rosterHelp.textContent = '나이스에서 과목 출석부(xlsx)를 업로드해주세요.';
  const singleHeading = singleForm?.closest('.panel-card')?.querySelector('h2');
  if (singleHeading) singleHeading.textContent = '학생 개별 등록';
  const bulkPaste = $('[name="rosterText"]', bulkForm);
  if (bulkPaste) bulkPaste.placeholder = '학번,이름\n30215,학생A\n31026,학생B';
  const singleNumberInput = $('[name="studentNumber"]', singleForm);
  if (singleNumberInput) { singleNumberInput.inputMode = 'numeric'; singleNumberInput.maxLength = 5; singleNumberInput.pattern = '[0-9]{5}'; singleNumberInput.placeholder = '예: 30215'; }
  const studentNumberLabel = singleNumberInput?.closest('label');
  if (studentNumberLabel && !$('.student-number-hint', studentNumberLabel)) studentNumberLabel.insertAdjacentHTML('beforeend', '<small class="student-number-hint">5자리 학번 · 3학년 2반 15번은 30215</small>');
  $('#quickClassForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const button = $('button[type="submit"], button:not([type])', event.currentTarget);
    const status = $('#classFormStatus');
    if (!button) {
      if (status) status.textContent = '학급 개설 버튼을 찾지 못했습니다. 화면을 새로고침해 주세요.';
      return;
    }
    const project = data.projects.find((item) => item.id === form.projectId);
    if (!project) { if (status) status.textContent = '수업을 다시 선택해 주세요.'; return; }
    if (project.classes.some((item) => item.name.trim().toLowerCase() === form.name.trim().toLowerCase())) {
      if (status) status.textContent = '같은 이름의 학급이 이미 등록되어 있습니다. 학생 등록의 학급 선택란을 확인해 주세요.';
      return;
    }
    if (status) status.textContent = '저장 중입니다…';
    button.disabled = true;
    button.textContent = '저장 중…';
    try {
      const result = await api('/api/teacher/classes', { method: 'POST', body: JSON.stringify(form) });
      const createdClass = result.class;
      if (!createdClass?.id) throw new Error('저장 응답에 학급 ID가 없습니다.');
      const savedClass = { ...createdClass, projectId: project.id, grade: '', studentAccounts: 0, registeredStudents: 0, unregisteredStudents: 0, filledTeams: 0, registeredTeams: 0, pendingTeams: 0, unassignedStudents: 0 };
      project.classes = [savedClass, ...project.classes];
      data.classes = [savedClass, ...(data.classes || [])];
      if (!studentsData) studentsData = { projects: [], students: [], classes: [] };
      if (!Array.isArray(studentsData.projects)) studentsData.projects = [];
      let rosterProject = studentsData.projects.find((item) => item.id === project.id);
      if (!rosterProject) {
        rosterProject = { id: project.id, name: project.name, classes: [] };
        studentsData.projects.unshift(rosterProject);
      }
      rosterProject.classes = [{ id: savedClass.id, name: savedClass.name }, ...(rosterProject.classes || []).filter((item) => item.id !== savedClass.id)];
      studentsData.classes = [savedClass, ...(studentsData.classes || []).filter((item) => item.id !== savedClass.id)];
      teacherSelection = { projectId: form.projectId, classId: createdClass.id, teamId: '' };
      for (const formId of ['bulkStudentForm', 'singleStudentForm']) {
        const targetForm = $(`#${formId}`);
        const projectSelect = $('[name="projectId"]', targetForm);
        const classSelect = $('[name="classId"]', targetForm);
        if (projectSelect) projectSelect.value = form.projectId;
        if (classSelect) {
          const option = document.createElement('option');
          option.value = createdClass.id;
          option.textContent = createdClass.name;
          classSelect.add(option);
          classSelect.value = createdClass.id;
          classSelect.disabled = false;
        }
      }
      if (status) status.textContent = `학급이 개설되어 출석부와 학생 등록의 학급 선택란에 추가됐습니다: ${createdClass.name}`;
      toast(`${createdClass.name} 학급을 개설하고 출석부·학생 등록의 학급 선택란에 추가했습니다.`);
    } catch (error) {
      const errorStatus = $('#classFormStatus');
      if (errorStatus) errorStatus.textContent = `저장하지 못했습니다: ${error.message || '알 수 없는 오류'}`;
      toast(error.message || '학급을 추가하지 못했습니다.');
    } finally {
      button.disabled = false;
      button.textContent = '학급 개설';
    }
  });
  const updateClassOptions = (form, projectId) => {
    const select = $('[name="classId"]', form); const project = data.projects.find((item) => item.id === projectId);
    select.innerHTML = (project?.classes || []).map((item) => `<option value="${esc(item.id)}">${esc(project.name)} · ${esc(item.name)}</option>`).join('');
  };
  $$('#singleStudentForm [name="projectId"], #bulkStudentForm [name="projectId"]').forEach((select) => select.addEventListener('change', () => updateClassOptions(select.closest('form'), select.value)));
  $('#singleStudentForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = Object.fromEntries(new FormData(event.currentTarget));
    if (!/^\d{5}$/.test(String(form.studentNumber || ''))) { toast('학번은 학년·반·번호를 합친 숫자 5자리로 입력해 주세요. 예: 3학년 2반 15번은 30215입니다.'); return; }
    try { await api('/api/teacher/students', { method: 'POST', body: JSON.stringify(form) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast('학생 명단에 추가했습니다. 연구팀 편성 탭의 학급별 인원도 갱신됐습니다.'); }
    catch (error) { toast(error.message); }
  });
  $('#bulkStudentForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const file = form.get('file') || $('#rosterFile').files[0];
    const payload = { projectId: form.get('projectId'), classId: form.get('classId') };
    try {
      if (file && file.size) {
        if (file.size > 5 * 1024 * 1024) return toast('명단 파일은 5MB 이하로 선택해 주세요.');
        if (/\.xlsx$/i.test(file.name)) {
          const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('엑셀 파일을 읽지 못했습니다.')); reader.readAsDataURL(file); });
          payload.format = 'xlsx'; payload.data = String(dataUrl).split(',')[1];
          const preview = await api('/api/teacher/students/bulk/preview', { method: 'POST', body: JSON.stringify(payload) });
          if (!preview.rows?.length) return toast(preview.message || '출석부에서 학생 자료를 찾지 못했습니다.');
          rosterPreview = { ...preview, filename: file.name, selectedClassId: '__all_preview__' };
          renderRosterPreviewPanel();
          toast(`${preview.total}명 미리보기 완료 · 등록할 학급과 학생을 확인해 주세요.`);
          return;
        } else payload.text = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || '')); reader.onerror = () => reject(new Error('명단 파일을 읽지 못했습니다.')); reader.readAsText(file, 'utf-8'); });
      } else payload.text = form.get('rosterText');
      const result = await api('/api/teacher/students/bulk', { method: 'POST', body: JSON.stringify(payload) });
      $('#bulkResult').innerHTML = `<div class="bulk-success"><strong>${result.count}명 학생 명단을 등록했습니다.</strong><small>이메일이나 비밀번호를 배부할 필요가 없습니다. 연구팀 편성 탭에서 학급별 인원과 팀 배정을 확인해 주세요.</small></div>`;
      await refreshData(); studentsData = await api('/api/teacher/students'); toast(`${result.count}명 등록 · 연구팀 편성 탭의 학급별 인원 현황이 갱신됐습니다.`);
    } catch (error) {
      const details = error.details;
      $('#bulkResult').innerHTML = `<div class="bulk-errors"><strong>${esc(error.message)}</strong>${(details || []).map((item) => `<div>${item.sheet ? `${esc(item.sheet)} 시트 · ` : ''}명단 ${item.row}행 · ${esc(item.studentNumber || item.name || '')}: ${item.errors.map(esc).join(' · ')}</div>`).join('')}</div>`;
    }
  });
  const rosterCard = $('.roster-card');
  if (rosterCard && rosterCard.dataset.actionsBound !== 'true') {
    rosterCard.dataset.actionsBound = 'true';
    rosterCard.addEventListener('click', (event) => {
      const button = event.target.closest('[data-student-rename],[data-student-toggle],[data-student-delete]');
      if (!button || !rosterCard.contains(button)) return;
      event.preventDefault();
      event.stopPropagation();
      const action = button.hasAttribute('data-student-rename') ? 'rename' : button.hasAttribute('data-student-toggle') ? 'toggle' : 'delete';
      const studentId = button.dataset.studentRename || button.dataset.studentToggle || button.dataset.studentDelete;
      const student = studentsData?.students.find((item) => item.id === studentId);
      if (!student) { toast('학생 정보를 새로 불러온 뒤 다시 시도해 주세요.'); return; }
      openStudentRosterAction(action, student);
    });
  }
  $('#exportAccounts').addEventListener('click', () => downloadCsv('student-roster.csv', [['수업', '수업 운영 학급', '학번', '이름', '연구팀', '상태'], ...filterStudentsBySelection(studentsData?.students || []).map((item) => [item.projectName, item.className, item.studentNumber, item.name, item.teamName, item.teamStatus])]));
}

function bindTeamAdmin() {
  bindTeamDeleteActions();
  // Hide the legacy create-and-assign form; assignments happen only after empty teams exist.
  $$('.team-create-manual').forEach((form) => form.remove());
  $$('.team-student-option small').forEach((node) => node.remove());
  $$('[data-unassign-class]').forEach((button) => button.addEventListener('click', async () => {
    const classId = button.dataset.unassignClass;
    const scope = selectedScope();
    const className = scope.selectedClass?.name || '선택한 학급';
    const teamCount = data.teams.filter((team) => team.classId === classId).length;
    if (!teamCount) return;
    if (!window.confirm(`‘${className}’ 학급의 기존 학생 배정을 전부 해제할까요? 팀과 입장 코드는 유지되고 학생만 미배정 상태로 돌아갑니다.`)) return;
    button.disabled = true;
    try {
      const result = await api(`/api/teacher/classes/${encodeURIComponent(classId)}/unassign-all`, { method: 'POST', body: '{}' });
      await refreshData();
      studentsData = await api('/api/teacher/students');
      renderView('students');
      toast(`${result.removed || 0}명의 기존 팀 배정을 해제해 미배정으로 바꿨습니다. 팀과 입장 코드는 유지했습니다.`);
    } catch (error) { button.disabled = false; toast(error.message || '팀원 배정을 해제하지 못했습니다.'); }
  }));
  $$('.team-room-card').forEach((card) => {
    const teamId = card.dataset.teamId;
    const team = data.teams.find((item) => item.id === teamId);
    const actions = $('.team-room-card-actions', card);
    if (!team || !actions || $('[data-team-edit-open]', card)) return;
    const edit = document.createElement('button');
    edit.type = 'button'; edit.className = 'small-outline'; edit.dataset.teamEditOpen = team.id; edit.textContent = '팀 이름·분야 수정';
    actions.append(edit);
    if (team.members?.length && !actions.querySelector('[data-team-unassign-all]')) {
      const unassign = document.createElement('button');
      unassign.type = 'button'; unassign.className = 'small-outline team-unassign-one';
      unassign.dataset.teamUnassignAll = team.id; unassign.textContent = `학생 ${team.members.length}명 배정 해제`;
      unassign.addEventListener('click', async () => {
        if (!window.confirm(`「${team.name}」 팀에서 학생 ${team.members.length}명의 배정만 해제할까요? 팀과 입장 코드는 유지됩니다.`)) return;
        unassign.disabled = true;
        try {
          const result = await api(`/api/teacher/teams/${encodeURIComponent(team.id)}/unassign-all`, { method: 'POST', body: '{}' });
          await refreshData();
          studentsData = await api('/api/teacher/students');
          renderView('students');
          toast(`「${team.name}」 팀에서 ${result.removed || 0}명의 배정을 해제했습니다. 팀과 입장 코드는 그대로예요.`);
        } catch (error) {
          unassign.disabled = false;
          toast(error.message || '학생 배정을 해제하지 못했습니다.');
        }
      });
      edit.insertAdjacentElement('afterend', unassign);
    }
    const form = document.createElement('form');
    form.className = 'team-profile-edit'; form.dataset.teamEditForm = team.id; form.hidden = true;
    const nameLabel = document.createElement('label'); nameLabel.textContent = '팀 이름';
    const nameInput = document.createElement('input'); nameInput.name = 'name'; nameInput.required = true; nameInput.maxLength = 80; nameInput.value = team.name;
    nameLabel.append(nameInput);
    const fieldLabel = document.createElement('label'); fieldLabel.textContent = '연구 분야';
    const fieldSelect = document.createElement('select'); fieldSelect.name = 'field';
    fieldOptions.forEach((field) => { const option = document.createElement('option'); option.value = field; option.textContent = field; option.selected = (team.field || '기타') === field; fieldSelect.append(option); });
    fieldLabel.append(fieldSelect);
    const controls = document.createElement('div');
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'small-outline'; cancel.dataset.teamEditCancel = team.id; cancel.textContent = '취소';
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'primary-button'; save.textContent = '저장';
    controls.append(cancel, save); form.append(nameLabel, fieldLabel, controls); actions.insertAdjacentElement('afterend', form);
  });
  $$('[data-team-edit-open]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-team-edit-form="${CSS.escape(button.dataset.teamEditOpen)}"]`);
    if (form) { form.hidden = !form.hidden; if (!form.hidden) $('[name="name"]', form)?.focus(); }
  }));
  $$('[data-team-edit-cancel]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-team-edit-form="${CSS.escape(button.dataset.teamEditCancel)}"]`);
    if (form) form.hidden = true;
  }));
  $$('[data-team-edit-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = $('button[type="submit"]', form);
    const values = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    try {
      await api(`/api/teacher/teams/${encodeURIComponent(form.dataset.teamEditForm)}`, { method: 'PATCH', body: JSON.stringify(values) });
      await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students');
      toast('연구팀 이름과 분야를 수정했습니다.');
    } catch (error) { submit.disabled = false; toast(error.message || '연구팀 정보를 수정하지 못했습니다.'); }
  }));
  const batchForm = $('#teamBatchForm');
  if (batchForm) {
    const selectedProjectId = batchForm.dataset.projectId;
    const selectedClassId = batchForm.dataset.classId;
    const availableStudents = (studentsData?.students || []).filter((student) => student.projectId === selectedProjectId && student.classId === selectedClassId && !student.teamId && !student.disabled).sort((a, b) => String(a.studentNumber || '').localeCompare(String(b.studentNumber || ''), 'ko', { numeric: true }));
    const sizeInput = $('[name="teamSize"]', batchForm);
    const countInputs = $$('[name^="teamCount_"]', batchForm);
    const updateBatchTotal = () => {
      const count = countInputs.reduce((sum, input) => sum + Math.max(0, Number(input.value) || 0), 0);
      const total = $('#teamBatchTotal', batchForm);
      if (total) total.textContent = `개설 팀 ${count}팀 · 학생 배정 없음`;
    };
    countInputs.forEach((input) => input.addEventListener('input', updateBatchTotal));
    sizeInput?.addEventListener('input', updateBatchTotal);
    updateBatchTotal();
    batchForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const teamSize = Math.max(1, Number(sizeInput?.value) || 1);
      const plan = fieldOptions.flatMap((field) => {
        const count = Math.max(0, Math.min(30, Number($(`[name="teamCount_${CSS.escape(field)}"]`, batchForm)?.value) || 0));
        return Array.from({ length: count }, (_, index) => ({ field, name: `${field} ${index + 1}팀`, capacity: teamSize }));
      });
      const status = $('#teamBatchStatus', batchForm);
      const button = $('button[type="submit"]', batchForm);
      if (!plan.length) { if (status) status.textContent = '개설할 분야의 팀 수를 입력해 주세요.'; return; }
      if (plan.length > 30) { if (status) status.textContent = '한 번에 개설할 수 있는 팀은 최대 30개입니다.'; return; }
      const teamSpecs = plan.map((item) => ({ ...item, studentIds: [] }));
      button.disabled = true; button.textContent = '빈 팀과 입장 코드를 만들고 있습니다…';
      if (status) status.textContent = `${teamSpecs.length}개 팀을 일괄 개설 중입니다.`;
      try {
        const result = await api('/api/teacher/teams/bulk', { method: 'POST', body: JSON.stringify({ projectId: batchForm.dataset.projectId, classId: batchForm.dataset.classId, teams: teamSpecs }) });
        await refreshData();
        studentsData = await api('/api/teacher/students');
        renderView('students');
        toast(`${result.count || result.teams?.length || teamSpecs.length}개 빈 팀을 개설했습니다. 아래에서 학생을 직접 배정해 주세요.`);
      } catch (error) {
        button.disabled = false; button.textContent = '분야별 빈 팀 개설 및 코드 발급';
        if (status) status.textContent = error.message || '팀 일괄 개설을 완료하지 못했습니다.';
        toast(error.message || '팀 일괄 개설을 완료하지 못했습니다.');
      }
    });
  }
  $('#teamRoomSearch')?.addEventListener('input', (event) => {
    teamRoomSearchValue = event.target.value;
    const query = teamRoomSearchValue.trim().toLocaleLowerCase();
    let visible = 0;
    $$('.team-room-card').forEach((card) => {
      const match = !query || card.dataset.teamSearch.includes(query);
      card.hidden = !match;
      if (match) visible += 1;
    });
    const count = $('.team-result-count');
    if (count) count.textContent = `${visible}팀`;
  });
  $('#teamRoomSort')?.addEventListener('change', (event) => {
    teamRoomSortMode = event.target.value;
    renderView('students');
  });
  $$('[data-team-members-open]').forEach((button) => button.addEventListener('click', () => {
    const panel = $(`[data-team-members-panel="${CSS.escape(button.dataset.teamMembersOpen)}"]`);
    if (panel) { panel.open = true; panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }));
  $('#teamTopicSort')?.addEventListener('click', () => {
    teamTopicSortDirection = teamTopicSortDirection === 'desc' ? 'asc' : 'desc';
    renderView('students');
  });
  const form = $('[data-team-form]');
  if (form) {
    const capacityInput = $('[name="capacity"]', form);
    const memberChecks = $$('input[name="studentIds"]', form);
    const countLabel = $('[data-team-selection-count]', form);
    const capacityLabel = $('[data-team-capacity]', form);
    const updateSelection = () => {
      const capacity = Math.max(1, Number(capacityInput?.value) || 1);
      const selected = memberChecks.filter((checkbox) => checkbox.checked).length;
      if (capacityLabel) capacityLabel.textContent = String(capacity);
      if (countLabel) countLabel.textContent = selected ? `${selected}명 선택됨 · ${Math.max(0, capacity - selected)}명 더 선택 가능` : '체크박스로 팀원을 함께 선택해 주세요.';
      memberChecks.forEach((checkbox) => { checkbox.disabled = !checkbox.checked && selected >= capacity; });
    };
    memberChecks.forEach((checkbox) => checkbox.addEventListener('change', updateSelection));
    capacityInput?.addEventListener('input', updateSelection);
    updateSelection();
  }
  form?.addEventListener('submit', async (event) => {
    event.preventDefault(); const fd = new FormData(form); const capacity = Number(fd.get('capacity')) || 1; const selected = fd.getAll('studentIds');
    if (selected.length > capacity) return toast(`선택 학생 ${selected.length}명이 설정 인원 ${capacity}명을 넘습니다.`);
    try {
      const result = await api('/api/teacher/teams', { method: 'POST', body: JSON.stringify({ projectId: form.dataset.projectId, classId: form.dataset.classId, name: fd.get('name'), field: fd.get('field'), expectedCapacity: capacity, studentIds: selected }) });
      await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast(`연구팀 방과 입장 코드 ${result.team.roomCode}를 만들었습니다.`);
    } catch (error) { toast(error.message); }
  });
  $$('[data-team-member-form]').forEach((memberForm) => memberForm.addEventListener('submit', async (event) => {
    event.preventDefault(); const studentIds = new FormData(memberForm).getAll('studentIds');
    try { await api(`/api/teacher/teams/${memberForm.dataset.teamMemberForm}`, { method: 'PATCH', body: JSON.stringify({ studentIds }) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast('연구팀 학생 배정을 저장했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-copy-room]').forEach((button) => button.addEventListener('click', async () => {
    const team = data.teams.find((item) => item.id === button.dataset.copyRoom); if (!team) return;
    try { await navigator.clipboard.writeText(team.roomCode); toast(`입장 코드 ${team.roomCode}를 복사했습니다.`); } catch { window.prompt('학생들에게 전달할 코드', team.roomCode); }
  }));
  $$('[data-rotate-room]').forEach((button) => button.addEventListener('click', async () => {
    if (!window.confirm('코드를 재발급하면 기존 코드와 로그인 세션이 만료됩니다. 계속할까요?')) return;
    try { const result = await api(`/api/teacher/teams/${button.dataset.rotateRoom}/room`, { method: 'PATCH', body: JSON.stringify({ rotateCode: true }) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('students'); toast(`새 팀 코드: ${result.roomCode}`); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-room-toggle]').forEach((button) => button.addEventListener('click', async () => {
    const active = button.dataset.active !== 'true';
    try { await api(`/api/teacher/teams/${button.dataset.roomToggle}/room`, { method: 'PATCH', body: JSON.stringify({ active }) }); await refreshData(); renderView('students'); toast(active ? '팀 코드와 현재 코드 세션을 새로 열었습니다.' : '팀 코드를 중지하고 현재 코드 세션을 종료했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-student-rename]').forEach((button) => button.addEventListener('click', async () => {
    const student = studentsData?.students.find((item) => item.id === button.dataset.studentRename); if (!student) return;
    const name = window.prompt('학생 이름 수정', student.name); if (name === null) return;
    try { await api(`/api/teacher/students/${student.id}`, { method: 'PATCH', body: JSON.stringify({ name }) }); studentsData = await api('/api/teacher/students'); renderView('students'); toast('학생 이름을 수정했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-student-toggle]').forEach((button) => button.addEventListener('click', async () => {
    const disable = button.dataset.disabled !== 'true'; if (disable && !window.confirm('이 학생의 코드 기반 접속을 중지할까요?')) return;
    try { await api(`/api/teacher/students/${button.dataset.studentToggle}`, { method: 'PATCH', body: JSON.stringify({ disabled: disable }) }); studentsData = await api('/api/teacher/students'); renderView('students'); toast(disable ? '학생 접속을 중지했습니다.' : '학생 접속을 다시 허용했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-student-delete]').forEach((button) => button.addEventListener('click', async () => {
    const student = studentsData?.students.find((item) => item.id === button.dataset.studentDelete); if (!student) return;
    if (!window.confirm(`${student.studentNumber} ${student.name} 명단을 삭제할까요? 연구팀 배정이나 기록이 있으면 삭제가 거부됩니다.`)) return;
    try { await api(`/api/teacher/students/${student.id}`, { method: 'DELETE' }); studentsData = await api('/api/teacher/students'); renderView('students'); toast('학생 명단을 삭제했습니다.'); }
    catch (error) { toast(error.message); }
  }));
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })); link.download = filename; link.click(); URL.revokeObjectURL(link.href);
}

function bindHierarchyTree(target) {
  const destination = target === 'dashboard' ? 'courses' : target;
  $$('[data-tree-project]').forEach((button) => button.addEventListener('click', () => { teacherSelection = { projectId: button.dataset.treeProject, classId: '', teamId: '' }; navigate(destination); }));
  $$('[data-tree-class]').forEach((button) => button.addEventListener('click', () => { teacherSelection = { projectId: button.dataset.projectId, classId: button.dataset.treeClass, teamId: '' }; navigate(destination); }));
  $$('[data-tree-team]').forEach((button) => button.addEventListener('click', async () => { teacherSelection = { projectId: button.dataset.projectId, classId: button.dataset.classId, teamId: button.dataset.treeTeam }; await navigate(target === 'dashboard' ? 'process' : target); await openTeamDetail(button.dataset.treeTeam); }));
}

function bindCoursesLegacy() {
  return;
  $('#projectForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = Object.fromEntries(new FormData(event.currentTarget));
    try { await api('/api/teacher/projects', { method: 'POST', body: JSON.stringify(form) }); await refreshData(); renderView('courses'); toast('새 수업·프로젝트를 등록했습니다.'); } catch (error) { toast(error.message); }
  });
  $('#classForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = Object.fromEntries(new FormData(event.currentTarget));
    try { await api('/api/teacher/classes', { method: 'POST', body: JSON.stringify(form) }); await refreshData(); renderView('courses'); toast('학급과 연구팀 수 기준을 등록했습니다.'); } catch (error) { toast(error.message); }
  });
  $('#studentAccountForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget));
    try { const result = await api('/api/teacher/students', { method: 'POST', body: JSON.stringify(payload) }); issuedAccountInfo = { email: result.student.email, password: result.temporaryPassword }; await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast('학생 계정을 발급했습니다. 최초 로그인 후 연구팀을 등록합니다.'); }
    catch (error) { toast(error.message); }
  });
  $('#studentAccountForm [name="projectId"]').addEventListener('change', (event) => {
    const projectId = event.target.value; const select = $('#studentAccountForm [name="classId"]');
    const project = data.projects.find((item) => item.id === projectId);
    select.innerHTML = (project?.classes || []).map((item) => `<option value="${esc(item.id)}">${esc(project.name)} · ${esc(item.name)}</option>`).join('');
  });
  $$('[data-class-edit]').forEach((button) => button.addEventListener('click', async () => {
    const project = data.projects.find((item) => item.id === button.dataset.projectId); const classItem = project?.classes.find((item) => item.id === button.dataset.classEdit); if (!classItem) return;
    const value = window.prompt(`${classItem.name}의 전체 예상 연구팀 수`, String(classItem.expectedTeams)); if (value === null) return;
    try { await api('/api/teacher/classes', { method: 'PATCH', body: JSON.stringify({ projectId: project.id, classId: classItem.id, expectedTeams: Number(value) }) }); await refreshData(); renderView('courses'); toast('학급 연구팀 수 기준을 수정했습니다.'); } catch (error) { toast(error.message); }
  }));
  $$('[data-project-edit]').forEach((button) => button.addEventListener('click', async () => {
    const project = data.projects.find((item) => item.id === button.dataset.projectEdit); if (!project) return;
    const name = window.prompt('수업·프로젝트명', project.name); if (name === null) return;
    const year = window.prompt('학년도', project.year); if (year === null) return;
    const term = window.prompt('학기', project.term); if (term === null) return;
    const questionLimit = window.prompt('프로젝트별 AI 신규 질문 허용 횟수 (0은 무제한)', String(project.settings.questionLimit)); if (questionLimit === null) return;
    try { await api(`/api/teacher/projects/${project.id}`, { method: 'PATCH', body: JSON.stringify({ name, year, term, questionLimit: Number(questionLimit) }) }); await refreshData(); renderView('courses'); toast('프로젝트와 AI 이용 조건을 수정했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-student-rename]').forEach((button) => button.addEventListener('click', async () => {
    const student = studentsData?.students.find((item) => item.id === button.dataset.studentRename); if (!student) return;
    const name = window.prompt('학생 표시 이름 수정', student.name); if (name === null) return;
    try { await api(`/api/teacher/students/${student.id}`, { method: 'PATCH', body: JSON.stringify({ name }) }); studentsData = await api('/api/teacher/students'); renderView('courses'); toast('학생 계정 이름을 수정했습니다.'); } catch (error) { toast(error.message); }
  }));
  $$('[data-student-reset]').forEach((button) => button.addEventListener('click', async () => {
    const password = window.prompt('새 초기 비밀번호를 입력해 주세요. (6자 이상)', 'student2026'); if (password === null) return;
    try { const result = await api(`/api/teacher/students/${button.dataset.studentReset}`, { method: 'PATCH', body: JSON.stringify({ password }) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast(`비밀번호를 재설정했습니다: ${result.temporaryPassword}`); } catch (error) { toast(error.message); }
  }));
  $$('[data-student-toggle]').forEach((button) => button.addEventListener('click', async () => {
    const disable = button.dataset.disabled !== 'true';
    if (disable && !window.confirm('이 학생 계정을 비활성화할까요? 진행 중인 로그인도 차단됩니다.')) return;
    try { await api(`/api/teacher/students/${button.dataset.studentToggle}`, { method: 'PATCH', body: JSON.stringify({ disabled: disable }) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast(disable ? '학생 계정을 비활성화했습니다.' : '학생 계정을 다시 활성화했습니다.'); } catch (error) { toast(error.message); }
  }));
}

function bindCourses() {
  bindTeamDeleteActions();
  mountTeacherAiSettings();
  $$('[data-course-edit-form]').forEach((form) => {
    const card = form.closest('.course-list-card');
    const heading = $('.course-list-card-head', card);
    const toggle = $('[data-course-edit-toggle]', card);
    if (!card || !heading || !toggle || $('[data-course-delete]', card)) return;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-quiet delete-quiet course-delete-button';
    remove.dataset.courseDelete = form.dataset.courseEditForm;
    remove.setAttribute('aria-label', `${data.projects.find((project) => project.id === form.dataset.courseEditForm)?.name || '수업'} 삭제`);
    remove.textContent = '삭제';
    toggle.insertAdjacentElement('afterend', remove);
  });
  $$('[data-course-delete]').forEach((button) => button.addEventListener('click', async () => {
    const project = data.projects.find((item) => item.id === button.dataset.courseDelete);
    if (!project) return;
    if (!window.confirm(`‘${project.name}’ 수업을 삭제할까요? 학급·학생·연구팀·자료·기록이 하나라도 연결되어 있으면 삭제되지 않습니다.`)) return;
    button.disabled = true;
    try {
      await api(`/api/teacher/projects/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
      await refreshData();
      if (!data.projects.some((item) => item.id === teacherSelection.projectId)) teacherSelection.projectId = data.projects[0]?.id || '';
      renderView('courses');
      toast('수업을 삭제했습니다.');
    } catch (error) {
      button.disabled = false;
      toast(error.message || '수업을 삭제하지 못했습니다.');
    }
  }));
  $$('[data-course-edit-toggle]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-course-edit-form="${CSS.escape(button.dataset.courseEditToggle)}"]`);
    if (!form) return;
    form.hidden = !form.hidden;
    button.textContent = form.hidden ? '수정' : '닫기';
    if (!form.hidden) $('input[name="name"]', form)?.focus();
  }));
  $$('[data-course-edit-cancel]').forEach((button) => button.addEventListener('click', () => {
    const form = $(`[data-course-edit-form="${CSS.escape(button.dataset.courseEditCancel)}"]`);
    if (form) form.hidden = true;
    const toggle = $(`[data-course-edit-toggle="${CSS.escape(button.dataset.courseEditCancel)}"]`);
    if (toggle) toggle.textContent = '수정';
  }));
  $$('[data-course-edit-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('button[type="submit"]', form);
    const values = Object.fromEntries(new FormData(form));
    button.disabled = true;
    try {
      await api(`/api/teacher/projects/${encodeURIComponent(form.dataset.courseEditForm)}`, { method: 'PATCH', body: JSON.stringify(values) });
      await refreshData();
      renderView('courses');
      toast('수업 정보를 수정했습니다. 학급·학생·연구팀 기록은 그대로 유지됩니다.');
    } catch (error) {
      button.disabled = false;
      toast(error.message || '수업 정보를 수정하지 못했습니다.');
    }
  }));
  $('#restoreDefaultGuidance')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api('/api/teacher/materials/bootstrap-guidance', { method: 'POST', body: '{}' });
      await refreshData();
      renderView('courses');
      toast('기본 연구 지도 지침을 전체 공통 자료에 추가했습니다.');
    } catch (error) {
      button.disabled = false;
      toast(error.message || '기본 지침을 추가하지 못했습니다.');
    }
  });
  bindStageQuestionLimits($('#courseSettingsForm'), data.projects.find((project) => project.id === $('#courseSettingsForm')?.dataset.projectId)?.settings || {});
  $$('[data-course-tab]').forEach((button) => button.addEventListener('click', () => { courseManagementTab = button.dataset.courseTab; renderView('courses'); }));
  $('#courseProjectPicker')?.addEventListener('change', (event) => { teacherSelection = { projectId: event.target.value, classId: '', teamId: '' }; renderView('courses'); });
  $('#projectMaterialPicker')?.addEventListener('change', (event) => { teacherSelection = { projectId: event.target.value, classId: '', teamId: '' }; renderView('courses'); });
  $('#courseCreateForm')?.addEventListener('submit', async (event) => {
    event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api('/api/teacher/projects', { method: 'POST', body: JSON.stringify(payload) });
      await refreshData(); teacherSelection = { projectId: result.project.id, classId: '', teamId: '' }; renderView('courses'); toast('수업·프로젝트를 개설했습니다. 다음으로 학생 관리에서 학급과 명단을 준비해 주세요.');
    } catch (error) { toast(error.message); }
  });
  $('#courseSettingsForm')?.addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget; const fd = new FormData(form);
    const stageQuestionLimits = Object.fromEntries($$('.stage-question-limit', form).map((input) => [input.dataset.stage, Number(input.value)]));
    const questionLimit = Number(fd.get('questionLimit'));
    const allocated = Object.values(stageQuestionLimits).reduce((sum, value) => sum + value, 0);
    if ((questionLimit === 0 && allocated !== 0) || (questionLimit > 0 && allocated !== questionLimit)) { toast(`단계별 배분 합계 ${allocated}회가 신규 질문 허용 ${questionLimit}회와 같아야 합니다.`); return; }
    const settings = { name: fd.get('name'), year: fd.get('year'), term: fd.get('term'), type: fd.get('type'), questionLimit, followupLimit: Number(fd.get('followupLimit')), inactiveDays: Number(fd.get('inactiveDays')), stageQuestionLimits };
    try { await api(`/api/teacher/projects/${form.dataset.projectId}`, { method: 'PATCH', body: JSON.stringify(settings) }); await refreshData(); renderView('courses'); toast('수업 정보와 AI 이용 조건을 저장했습니다. 기존 연구팀·대화·자료는 유지됩니다.'); }
    catch (error) { toast(error.message); }
  });
  $$('[data-material-scope]').forEach(bindMaterialUpload);
  bindMaterialListActions();
}

function mountTeacherAiSettings() {
  const settingsCard = $('.course-settings-card');
  const courseForm = $('#courseSettingsForm');
  if (!supabaseAppMode || !settingsCard || settingsCard.querySelector('#teacherAiCredentialSettings')) return;
  const section = document.createElement('section');
  section.id = 'teacherAiCredentialSettings';
  section.className = 'teacher-ai-credential-settings';
  section.innerHTML = `<div class="teacher-ai-settings-heading"><div><span class="card-kicker">YOUR AI PROVIDER</span><h3>교사 API 키 및 제공사</h3><p>교사님이 사용할 제공사를 선택해 개인 API 키를 등록하세요. 나중에 다른 제공사를 선택해 키를 등록하면 그 제공사로 전환됩니다.</p></div><span class="teacher-ai-active-chip" id="teacherAiActiveChip">설정 확인 중</span></div><div class="teacher-ai-provider-status" id="teacherAiProviderStatus"></div><form id="teacherAiCredentialForm"><label>사용할 제공사<select name="provider"><option value="upstage">Upstage</option><option value="gemini">Google Gemini</option></select></label><label>API 키<input name="apiKey" type="password" autocomplete="new-password" spellcheck="false" placeholder="처음 등록하거나 키를 교체할 때 입력해 주세요" maxlength="500"><small class="teacher-ai-key-safety">안전 보관 안내: 키는 HTTPS로 전송되고, 교사 계정별로 분리해 Supabase Vault에 암호화 저장합니다. 학생이나 다른 교사는 키를 볼 수 없으며, AI 호출 함수만 선택한 키를 사용합니다. 저장 후 키 원문은 다시 표시되지 않습니다. 키는 제공사 과금·사용량 제한을 따르니 본인 키만 등록해 주세요.</small></label><button type="submit" class="primary-button" id="teacherAiSaveButton">선택한 제공사 사용</button><p class="teacher-ai-settings-message" id="teacherAiSettingsMessage" role="status"></p></form>`;
  if (courseForm) courseForm.insertAdjacentElement('afterend', section);
  else settingsCard.append(section);
  const statusNode = $('#teacherAiProviderStatus', section);
  const message = $('#teacherAiSettingsMessage', section);
  const providerSelect = $('[name="provider"]', section);
  const apiKeyInput = $('[name="apiKey"]', section);
  let configuredProviders = new Set();
  let providerManuallyChanged = false;
  const refreshStatus = async () => {
    try {
      const status = await api('/api/teacher/ai-credentials');
      const configured = new Map((status.credentials || []).map((item) => [item.provider, item]));
      configuredProviders = new Set(configured.keys());
      const active = status.activeProvider || '';
      $('#teacherAiActiveChip', section).textContent = active ? `현재 사용 중 · ${active === 'gemini' ? 'Gemini' : 'Upstage'}` : '제공사를 설정해 주세요';
      if (active && !providerManuallyChanged) providerSelect.value = active;
      statusNode.innerHTML = ['upstage', 'gemini'].map((provider) => {
        const item = configured.get(provider);
        const label = provider === 'gemini' ? 'Google Gemini' : 'Upstage';
        return `<div class="teacher-ai-provider-status-card ${active === provider ? 'is-active' : ''}"><span><strong>${label}</strong><small>${item ? `${active === provider ? '현재 사용 중' : '키 등록됨'} · 키는 다시 표시하지 않습니다` : '키 미등록'}</small></span>${item ? `<button type="button" data-remove-ai-key="${provider}">키 삭제</button>` : ''}</div>`;
      }).join('');
      if (active && !providerSelect.value) providerSelect.value = active;
      $('#teacherAiSaveButton', section).textContent = configured.has(providerSelect.value) ? '선택한 제공사로 전환' : '키를 안전하게 저장';
      statusNode.querySelectorAll('[data-remove-ai-key]').forEach((button) => button.addEventListener('click', async () => {
        const provider = button.dataset.removeAiKey;
        const label = provider === 'gemini' ? 'Google Gemini' : 'Upstage';
        if (!window.confirm(`${label} API 키를 서버에서 삭제할까요?`)) return;
        button.disabled = true;
        try { await api(`/api/teacher/ai-credentials/${provider}`, { method: 'DELETE' }); message.textContent = `${label} 키를 삭제했습니다.`; await refreshStatus(); }
        catch (error) { button.disabled = false; message.textContent = error.message; }
      }));
    } catch (error) {
      message.textContent = error.message || '제공사 설정을 불러오지 못했습니다.';
    }
  };
  $('#teacherAiCredentialForm', section).addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('button[type="submit"]', form);
    const provider = providerSelect.value;
    const apiKey = apiKeyInput.value.trim();
    button.disabled = true; message.textContent = '키를 암호화해 저장하고 있습니다.';
    try {
      if (apiKey) {
        await api('/api/teacher/ai-credentials', { method: 'POST', body: JSON.stringify({ provider, apiKey }) });
        message.textContent = `${provider === 'gemini' ? 'Google Gemini' : 'Upstage'} 키를 안전하게 저장하고 사용 제공사를 전환했습니다.`;
      } else if (configuredProviders.has(provider)) {
        await api('/api/teacher/ai-credentials/provider', { method: 'PATCH', body: JSON.stringify({ provider }) });
        message.textContent = `등록된 ${provider === 'gemini' ? 'Google Gemini' : 'Upstage'} 키를 사용하도록 전환했습니다.`;
      } else {
        throw new Error('이 제공사의 API 키를 입력해 주세요.');
      }
      await refreshStatus();
    } catch (error) { message.textContent = error.message || 'API 키를 저장하지 못했습니다.'; }
    finally { $('[name="apiKey"]', form).value = ''; button.disabled = false; }
  });
  providerSelect.addEventListener('change', () => {
    providerManuallyChanged = true;
    $('#teacherAiSaveButton', section).textContent = configuredProviders.has(providerSelect.value) ? '선택한 제공사로 전환' : '키를 안전하게 저장';
  });
  refreshStatus();
}

function bindLegacyCourseHandlersUnused() {
  return;
  /* old class/team handlers intentionally disabled; those workflows live in student management */
  $('#classForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget));
    try { await api('/api/teacher/classes', { method: 'POST', body: JSON.stringify(payload) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast('학급을 추가했습니다.'); }
    catch (error) { toast(error.message); }
  });
  $$('[data-team-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault(); const fd = new FormData(form);
    const payload = { projectId: form.dataset.projectId, classId: form.dataset.classId, name: fd.get('name'), field: fd.get('field'), researchType: fd.get('researchType'), topic: '미정', studentIds: fd.getAll('studentIds') };
    try { const result = await api('/api/teacher/teams', { method: 'POST', body: JSON.stringify(payload) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast(`연구팀 방이 생성됐습니다. 입장 코드: ${result.team.roomCode}`); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-team-member-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault(); const studentIds = new FormData(form).getAll('studentIds');
    try { await api(`/api/teacher/teams/${form.dataset.teamMemberForm}`, { method: 'PATCH', body: JSON.stringify({ studentIds }) }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast('연구팀 구성원 배정을 저장했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-copy-room]').forEach((button) => button.addEventListener('click', async () => {
    const team = data.teams.find((item) => item.id === button.dataset.copyRoom); if (!team) return;
    try { await navigator.clipboard.writeText(team.roomCode); toast(`입장 코드 ${team.roomCode}를 복사했습니다.`); }
    catch { window.prompt('학생에게 전달할 연구팀 입장 코드', team.roomCode); }
  }));
  $$('[data-rotate-room]').forEach((button) => button.addEventListener('click', async () => {
    if (!window.confirm('입장 코드를 재발급할까요? 기존 코드는 즉시 사용할 수 없게 됩니다.')) return;
    try { const result = await api(`/api/teacher/teams/${button.dataset.rotateRoom}/room`, { method: 'PATCH', body: JSON.stringify({ rotateCode: true }) }); await refreshData(); renderView('courses'); toast(`새 입장 코드: ${result.roomCode}`); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-room-toggle]').forEach((button) => button.addEventListener('click', async () => {
    const active = button.dataset.active !== 'true';
    try { await api(`/api/teacher/teams/${button.dataset.roomToggle}/room`, { method: 'PATCH', body: JSON.stringify({ active }) }); await refreshData(); renderView('courses'); toast(active ? '입장 코드를 다시 활성화했습니다.' : '입장 코드를 중지했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-select-project]').forEach((button) => button.addEventListener('click', () => { teacherSelection = { projectId: button.dataset.selectProject, classId: '', teamId: '' }; renderView('courses'); }));
  $$('[data-select-class]').forEach((button) => button.addEventListener('click', () => { teacherSelection = { projectId: button.dataset.projectId, classId: button.dataset.selectClass, teamId: '' }; document.querySelector(`[data-project-card="${button.dataset.projectId}"]`)?.scrollIntoView({ block: 'nearest' }); }));
  $$('[data-edit-project]').forEach((button) => button.addEventListener('click', async () => {
    const project = data.projects.find((item) => item.id === button.dataset.editProject); if (!project) return;
    const name = window.prompt('수업 / 프로젝트 이름', project.name); if (name === null) return;
    const questionLimit = window.prompt('AI 질문 횟수 (0은 무제한)', String(project.settings.questionLimit)); if (questionLimit === null) return;
    try { await api(`/api/teacher/projects/${project.id}`, { method: 'PATCH', body: JSON.stringify({ name, questionLimit: Number(questionLimit) }) }); await refreshData(); renderView('courses'); toast('프로젝트 정보를 수정했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  const clearDemo = $('#clearDemoData');
  if (clearDemo) clearDemo.addEventListener('click', async () => {
    if (!window.confirm('초기 예시용 융합과학탐구·창의융합학술제와 비어 있는 예시 학급을 숨길까요? 기존 과학과제연구와 실제 대화·자료는 보존됩니다.')) return;
    try { const result = await api('/api/teacher/demo-data/clear', { method: 'POST', body: '{}' }); await refreshData(); studentsData = await api('/api/teacher/students'); renderView('courses'); toast(`${result.removedProjects}개 예시 프로젝트, ${result.removedClasses}개 빈 학급, ${result.removedTeams}개 예시 팀을 정리했습니다.`); }
    catch (error) { toast(error.message); }
  });
  $$('[data-material-scope]').forEach(bindMaterialUpload);
  bindMaterialListActions();
}

function bindMaterialUpload(form) {
  const access = $('[name="access"]', form);
  if (access) {
    const share = document.createElement('label'); share.className = 'material-share-toggle'; share.innerHTML = '<input name="shareWithStudents" type="checkbox"> 학생에게도 공개';
    access.replaceWith(share);
  }
  $('[name="aiEnabled"]', form)?.closest('label')?.remove();
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (form.dataset.uploading === 'true') return; const fd = new FormData(form); const file = fd.get('file');
    if (!file || !file.size) return toast('업로드할 자료 파일을 선택해 주세요.');
    if (file.size > 2 * 1024 * 1024) return toast('자료 파일은 2MB 이하만 업로드할 수 있습니다.');
    const button = $('button[type="submit"], button:not([type])', form);
    const originalLabel = button?.textContent || 'AI 자료 등록';
    form.dataset.uploading = 'true';
    if (button) { button.disabled = true; button.textContent = '파일을 확인하고 등록하는 중…'; }
    try {
      const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.')); reader.readAsDataURL(file); });
      const result = await api('/api/teacher/materials', { method: 'POST', body: JSON.stringify({ name: fd.get('name'), filename: file.name, mimeType: file.type, scope: form.dataset.materialScope, projectId: form.dataset.projectId || undefined, teamId: fd.get('teamId') || undefined, materialType: fd.get('materialType') || 'project-guide', shareWithStudents: fd.has('shareWithStudents'), aiEnabled: true, access: fd.has('shareWithStudents') ? 'student' : 'ai', data: String(dataUrl).split(',')[1] }) });
      await refreshData(); renderView('courses');
      const scopeMessage = form.dataset.materialScope === 'global' ? '전체 공통 AI 자료를 등록했습니다.' : form.dataset.materialScope === 'team' ? '선택한 연구팀 자료를 등록했습니다.' : '이 프로젝트 전용 자료를 등록했습니다.';
      toast(result?.material?.textExtracted === false ? `${scopeMessage} 다만 PDF에서 검색 가능한 글자를 읽지 못했습니다. 스캔 이미지 PDF라면 OCR이 포함된 파일로 다시 등록해 주세요.` : scopeMessage);
    } catch (error) {
      toast(error.message || '자료 등록에 실패했습니다. 선택한 파일을 확인한 뒤 다시 시도해 주세요.');
      form.dataset.uploading = 'false';
      if (button?.isConnected) { button.disabled = false; button.textContent = originalLabel; }
    } finally {
      if (form.dataset.uploading === 'true') {
        form.dataset.uploading = 'false';
        if (button?.isConnected) { button.disabled = false; button.textContent = originalLabel; }
      }
    }
  });
}

function bindMaterialListActions() {
  $$('[data-material-edit]').forEach((button) => button.addEventListener('click', async () => {
    const material = data.materials.find((item) => item.id === button.dataset.materialEdit); if (!material) return;
    const name = window.prompt('자료 이름 수정', material.name); if (name === null) return;
    const scope = window.prompt('적용 범위: global(전체 공통), project(프로젝트별), team(연구팀별)', material.scope); if (scope === null) return;
    const visibility = window.confirm('이 자료를 학생에게도 공개할까요?\n확인: 학생 공개 + AI 참고\n취소: AI 참고 전용');
    const projectId = material.projectId || data.projects[0]?.id;
    const teamId = scope === 'team' ? (material.teamId || window.prompt('적용할 연구팀 ID', '')) : undefined;
    if (scope === 'team' && !teamId) return;
    try { await api(`/api/teacher/materials/${material.id}`, { method: 'PATCH', body: JSON.stringify({ name, scope, access: visibility ? 'student' : 'ai', shareWithStudents: visibility, aiEnabled: true, projectId, teamId }) }); await refreshData(); renderView('courses'); toast('자료 적용 범위와 학생 공개 설정을 수정했습니다. AI 참고는 계속 켜져 있습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-material-delete]').forEach((button) => button.addEventListener('click', async () => {
    if (!window.confirm('자료를 삭제할까요? 이후 AI는 이 자료를 참고하지 않습니다.')) return;
    try { await api(`/api/teacher/materials/${button.dataset.materialDelete}`, { method: 'DELETE' }); await refreshData(); renderView('courses'); toast('자료를 삭제했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('[data-material-public]').forEach((input) => input.addEventListener('change', async () => {
    try { await api(`/api/teacher/materials/${input.dataset.materialPublic}`, { method: 'PATCH', body: JSON.stringify({ shareWithStudents: input.checked, access: input.checked ? 'student' : 'ai', aiEnabled: true }) }); await refreshData(); renderView('courses'); toast(input.checked ? '학생 공개와 AI 참고를 모두 켰습니다.' : 'AI 참고는 유지하고 학생 공개만 껐습니다.'); }
    catch (error) { input.checked = !input.checked; toast(error.message); }
  }));
}

function bindMaterials() {
  $('#materialScope').addEventListener('change', (event) => { $('#materialProjectRow').hidden = event.target.value !== 'project'; });
  const accessSelect = $('#materialForm [name="access"]');
  if (accessSelect) { const share = document.createElement('label'); share.className = 'material-share-toggle'; share.innerHTML = '<input name="shareWithStudents" type="checkbox"> 학생에게도 공개'; accessSelect.replaceWith(share); }
  $('#materialForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const file = form.get('file');
    if (!file || !file.size) return toast('업로드할 파일을 선택해 주세요.'); if (file.size > 2 * 1024 * 1024) return toast('파일은 2MB 이하로 선택해 주세요.');
    try {
      const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.')); reader.readAsDataURL(file); });
      await api('/api/teacher/materials', { method: 'POST', body: JSON.stringify({ name: form.get('name'), filename: file.name, mimeType: file.type, scope: form.get('scope'), projectId: form.get('projectId'), shareWithStudents: form.has('shareWithStudents'), access: form.has('shareWithStudents') ? 'student' : 'ai', aiEnabled: true, data: String(dataUrl).split(',')[1] }) });
      await refreshData(); renderView('materials'); toast('자료를 저장했습니다. 지정한 적용 범위와 권한이 AI 참조에 반영됩니다.');
    } catch (error) { toast(error.message); }
  });
  $$('[data-material-edit]').forEach((button) => button.addEventListener('click', async () => {
    const material = data.materials.find((item) => item.id === button.dataset.materialEdit); if (!material) return;
    const name = window.prompt('자료 이름 수정', material.name); if (name === null) return;
    const scopeInput = window.prompt('적용 범위 입력: global(전체 공통) 또는 project(프로젝트별)', material.scope); if (scopeInput === null) return;
    const shareWithStudents = window.confirm('이 자료를 학생에게도 공개할까요?\n확인: 학생 공개 + AI 참고\n취소: AI 참고 전용');
    const projectId = material.projectId || data.projects[0]?.id;
    try { await api(`/api/teacher/materials/${material.id}`, { method: 'PATCH', body: JSON.stringify({ name, scope: scopeInput, shareWithStudents, access: shareWithStudents ? 'student' : 'ai', aiEnabled: true, projectId }) }); await refreshData(); renderView('materials'); toast('자료 설정을 수정했습니다. AI 참고는 항상 유지됩니다.'); } catch (error) { toast(error.message); }
  }));
  $$('[data-material-delete]').forEach((button) => button.addEventListener('click', async () => {
    if (!window.confirm('이 자료를 삭제할까요? 삭제 후에는 AI가 이 자료를 참고하지 않습니다.')) return;
    try { await api(`/api/teacher/materials/${button.dataset.materialDelete}`, { method: 'DELETE' }); await refreshData(); renderView('materials'); toast('자료를 삭제했습니다.'); } catch (error) { toast(error.message); }
  }));
}

function bindProcess() {
  const input = $('#processSearch'); if (!input) return;
  let composing = false;
  const updateSearch = () => {
    processSearchValue = input.value;
    const position = input.selectionStart;
    renderView('process');
    const next = $('#processSearch');
    next?.focus();
    if (next && position !== null) next.setSelectionRange(position, position);
  };
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; updateSearch(); });
  input.addEventListener('input', (event) => { if (composing || event.isComposing) return; updateSearch(); });
}

async function openTeamDetail(teamId) {
  stopTeacherLiveMonitoring();
  const requestSequence = ++teamDetailRequestSequence;
  try {
    const record = await api(`/api/teacher/teams/${teamId}/records`);
    if (requestSequence !== teamDetailRequestSequence) return;
    const detail = $('#teamDetail'); if (!detail) return;
    const stage = record.team.stage;
    const versionCompare = record.attachments.length >= 2 ? `<div class="version-compare"><strong>연구 자료 버전 비교</strong><div><select id="versionOld">${record.attachments.map((file, index) => `<option value="${esc(file.id)}" ${index === 0 ? 'selected' : ''}>이전 · ${esc(file.filename)} · ${fmt(file.createdAt)}</option>`).join('')}</select><select id="versionNew">${record.attachments.map((file, index) => `<option value="${esc(file.id)}" ${index === 1 ? 'selected' : ''}>수정 · ${esc(file.filename)} · ${fmt(file.createdAt)}</option>`).join('')}</select><button class="small-outline" id="compareVersions">변경 내용 비교</button></div><div id="versionDiff" class="version-diff"></div></div>` : '';
    detail.innerHTML = `<article class="panel-card teacher-detail-card"><div class="detail-heading"><div><span class="card-kicker">${esc(record.project.name)} · ${esc(record.class.name)} · ${esc(record.team.field)}</span><h2>${esc(record.team.name)} · ${esc(record.team.topic)}</h2><p>${esc(record.team.researchType)} · 질문 ${record.messages.filter((item) => item.role === 'user').length}건 · ${esc(record.team.status === 'pending' ? record.team.statusReason : '학생 등록 승인됨')}</p></div><button class="outline-button" id="closeDetail">닫기</button></div><div class="live-monitor-banner"><span class="live-monitor-dot"></span><strong>읽기 전용 대화 모니터링</strong><span id="teacherLiveStatus">서버 저장 기록 표시</span><small>학생에게 교사가 이 팀의 대화를 열람할 수 있음을 안내했습니다.</small></div><div class="teacher-memory-panel"><div><span class="card-kicker">TEAM MEMORY · ${record.team.researchMemory?.updatedAt ? `갱신 ${fmt(record.team.researchMemory.updatedAt)}` : '아직 대화 요약 없음'}</span><strong>연구팀 누적 맥락</strong><p id="teacherMemorySummary">${esc(record.team.researchMemory?.summary || '대화를 나누면 연구 목적, 방법, 주요 결정과 해결되지 않은 문제를 팀별로 누적합니다.')}</p></div>${record.team.researchMemory?.decisions?.length || record.team.researchMemory?.unresolvedItems?.length ? `<details><summary>결정 ${record.team.researchMemory.decisions?.length || 0} · 미해결 ${record.team.researchMemory.unresolvedItems?.length || 0} · 다음 단계 보기</summary><ul>${(record.team.researchMemory.decisions || []).map((item) => `<li><b>결정</b> ${esc(item.text)}</li>`).join('')}${(record.team.researchMemory.unresolvedItems || []).map((item) => `<li><b>미해결</b> ${esc(item.text)}</li>`).join('')}${(record.team.researchMemory.nextSteps || []).map((item) => `<li><b>다음</b> ${esc(item.text)}</li>`).join('')}</ul></details>` : ''}</div><div class="live-stage-strip"><span>현재 단계 <strong id="teacherLiveStage">${esc(stage.current)}</strong></span><span id="teacherLiveStageReason">${esc(stage.reason || '단계 분석 근거를 기다리고 있습니다.')}</span></div><div class="detail-columns"><div><h3>AI 연구 단계 및 근거</h3>${renderStageTrack(stage)}<p class="teacher-checkin"><strong>판단 근거</strong><br>${esc(stage.reason || '기록에서 확인되지 않음')}<br><strong>근거 자료</strong><br>${esc(stage.evidence || '근거 부족')}<br><strong>동시 진행 활동</strong><br>${esc((stage.concurrentActivities || []).join(' · ') || '별도 활동 기록 없음')}<br><strong>활용 과학 개념</strong><br>${esc((stage.concepts || []).join(' · ') || '대화에서 확인되지 않음')}<br><strong>방법 수정 기록</strong><br>${esc(stage.methodRevision || '확인된 수정 없음')}</p><div class="stage-override"><label>교사 확인 후 단계 수정<select id="stageOverride">${[...stages, '단계 확인 중'].map((item) => `<option ${item === stage.current ? 'selected' : ''}>${item}</option>`).join('')}</select></label><input id="stageReason" placeholder="수정 근거를 입력해 주세요"><button class="small-outline" id="saveStageOverride">단계 수정 기록</button></div><h3>단계 변경 이력</h3><div class="timeline-list">${record.team.stageHistory.map((item) => `<div><span>${fmt(item.changedAt)} · ${item.changedBy === 'teacher' ? '교사 수정' : 'AI 판단'}</span><strong>${esc(item.from)} → ${esc(item.to)}</strong><p>${esc(item.reason)} ${item.confidence ? `(신뢰도 ${Math.round(item.confidence * 100)}%)` : ''}</p><small>근거: ${esc(item.evidence || '기록 없음')}</small></div>`).join('') || '<p class="empty-state">단계 변경 기록이 없습니다.</p>'}</div><h3>해결되지 않은 문제와 다음 단계</h3><p class="teacher-checkin"><strong>문제</strong><br>${esc(stage.unresolved || record.team.unresolved || '기록된 문제 없음')}<br><strong>다음에 필요한 일</strong><br>${esc(stage.nextStep || '자료가 더 쌓이면 AI가 분석합니다.')}</p></div><div><h3>학생 질문 및 AI 피드백</h3><div class="teacher-message-list" id="teacherLiveMessages">${record.messages.map((message) => `<div class="record-message ${message.role}" data-teacher-message="${esc(message.id)}"><span>${message.role === 'user' ? `${esc(message.authorName)} · ${esc(message.studentNumber || '')} · 학생 질문 · ${fmt(message.createdAt)}` : `AI 멘토 피드백 · ${fmt(message.createdAt)}`}</span><p>${esc(message.content)}</p>${(message.stageKeys || []).map((key) => `<small class="message-stage-note">${esc(key)}</small>`).join('')}${(message.attachments || []).map((file) => `<a class="record-attachment" href="/api/attachments/${esc(file.id)}">📎 ${esc(file.filename)} · ${esc(file.size)} bytes</a>`).join('')}</div>`).join('') || '<p class="empty-state">아직 대화가 없습니다.</p>'}</div><h3>연구팀 첨부 파일</h3>${record.attachments.map((file) => `<a class="record-attachment" href="${esc(file.href)}">📎 ${esc(file.filename)} · ${esc(file.authorName)} · ${fmt(file.createdAt)}</a>`).join('') || '<p class="empty-state">첨부 파일이 없습니다.</p>'}${versionCompare}</div></div><div class="registration-approval-actions">${record.team.status === 'pending' ? `<button class="primary-button" id="approveTeam">등록 승인</button><button class="small-outline" id="editTeam">정보 수정</button><button class="small-outline danger-outline" id="rejectTeam">수정 요청</button>` : `<button class="small-outline" id="editTeam">연구팀 정보 수정</button>`}</div></article>`;
    const initialTeacherMessages = $$('.teacher-message-list .record-message', detail);
    record.messages.forEach((message, index) => {
      const node = initialTeacherMessages[index]; if (!node) return;
      node.dataset.teacherMessage = message.id;
      for (const key of message.stageKeys || []) { const tag = document.createElement('small'); tag.className = 'message-stage-note'; tag.textContent = key; node.append(tag); }
      if (message.sources?.length) { const evidence = document.createElement('details'); evidence.className = 'teacher-message-evidence'; const summary = document.createElement('summary'); summary.textContent = `AI가 참고한 자료 ${message.sources.length}개`; evidence.append(summary); for (const source of message.sources) { const row = document.createElement('p'); row.textContent = `${source.documentName}${source.page ? ` · ${source.page}쪽` : source.section ? ` · ${source.section}` : ''} — ${source.excerpt || ''}`; evidence.append(row); } node.append(evidence); }
      if (message.coachingStep) { const coach = document.createElement('small'); coach.className = 'coach-followup'; coach.textContent = `다음 생각 · ${message.coachingStep}${message.understandingLevel ? ` · 이해 확인: ${message.understandingLevel}` : ''}`; node.append(coach); }
    });
    const currentEvidence = stage.evidenceMessageIds || [];
    if (currentEvidence.length) {
      const evidenceLine = document.createElement('div'); evidenceLine.className = 'stage-evidence-links';
      const label = document.createElement('small'); label.textContent = '현재 단계 근거 질문: '; evidenceLine.append(label);
      for (const id of currentEvidence) { const message = record.messages.find((item) => item.id === id); if (!message) continue; const link = document.createElement('button'); link.type = 'button'; link.className = 'evidence-jump-link'; link.dataset.jumpTeacherMessage = id; link.textContent = `${message.authorName} · ${message.content.slice(0, 62)}`; evidenceLine.append(link); }
      $('.teacher-checkin', detail)?.append(evidenceLine);
    }
    const historyList = $('.timeline-list', detail);
    if (historyList) {
      const history = [...new Map((record.team.stageHistory || []).filter((entry) => entry.teamId === record.team.id && entry.projectId === record.project.id).map((entry) => [entry.id, entry])).values()].sort((a, b) => new Date(a.changedAt || 0) - new Date(b.changedAt || 0));
      historyList.innerHTML = history.map((entry) => `<article class="stage-history-row" data-history-id="${esc(entry.id)}"><div class="stage-history-change"><span>${esc(entry.from || '단계 확인 중')}</span><i>→</i><strong>${esc(entry.to || '단계 확인 중')}</strong></div><small>${fmt(entry.changedAt)} · ${entry.changedBy === 'teacher' ? '교사 수정' : entry.changedBy === 'demo' ? '예시 기록' : 'AI 분석'}</small><p>${esc(entry.reason || '사유 기록 없음')}</p>${(entry.evidenceMessageIds || []).map((id) => { const message = record.messages.find((item) => item.id === id && item.teamId === record.team.id && item.projectId === record.project.id); return message ? `<button type="button" class="evidence-jump-link" data-jump-teacher-message="${esc(message.id)}">근거 대화 · ${esc(message.authorName)} · ${esc(message.content.slice(0, 70))}</button>` : ''; }).join('')}</article>`).join('') || '<p class="empty-state">이 연구팀의 저장된 단계 변경 이력이 없습니다.</p>';
    }
    $('.live-stage-strip', detail)?.remove();
    $('.teacher-checkin', detail)?.remove();
    const transcript = $('.teacher-message-list', detail);
    transcript.id = 'teacherLiveMessages';
    const transcriptHeading = document.createElement('div'); transcriptHeading.className = 'original-transcript-heading'; transcriptHeading.innerHTML = `<div><span class="card-kicker">ORIGINAL TEAM RECORD</span><h3>학생 질문 · AI 답변 원문</h3><p>요약이 아닌 저장된 대화 전문입니다. 진단의 근거 링크를 누르면 해당 원문으로 이동합니다.</p></div><span>${record.messages.length}개 메시지</span>`;
    transcript.parentElement?.insertBefore(transcriptHeading, transcript);
    const columns = $('.detail-columns', detail); if (columns) { detail.insertBefore(renderTeacherResearchDiagnosis(record), columns); detail.insertBefore(renderTeamAnalysisPanels(record), columns); }
    $$('[data-jump-teacher-message]', detail).forEach((button) => button.addEventListener('click', () => {
      const node = $(`[data-teacher-message="${CSS.escape(button.dataset.jumpTeacherMessage)}"]`, $('#teacherLiveMessages'));
      if (!node) { toast('선택한 질문이 현재 표시된 대화에 없습니다.'); return; }
      node.scrollIntoView({ behavior: 'smooth', block: 'center' }); node.classList.add('stage-jump-highlight'); setTimeout(() => node.classList.remove('stage-jump-highlight'), 1800);
    }));
    if (record.team.activeChatUntil > Date.now()) $('#teacherLiveStatus').textContent = '학생이 AI와 대화 중 · 응답을 기다리는 중';
    const detailButtons = document.createElement('div'); detailButtons.className = 'team-access-test-buttons';
    detailButtons.innerHTML = '<button type="button" class="small-outline" id="studentPreviewButton">학생 화면 미리보기</button><button type="button" class="small-outline" id="studentAccessTestButton">학생 접속 테스트</button>';
    $('.detail-heading', detail).append(detailButtons);
    $('#studentPreviewButton').addEventListener('click', () => openStudentPreview(teamId));
    $('#studentAccessTestButton').addEventListener('click', () => openStudentPreview(teamId, true));
    $('#closeDetail').addEventListener('click', () => { stopTeacherLiveMonitoring(); detail.innerHTML = ''; });
    startTeacherLiveMonitoring(teamId, record.messages);
    if ($('#compareVersions')) $('#compareVersions').addEventListener('click', () => {
      const oldFile = record.attachments.find((file) => file.id === $('#versionOld').value);
      const newFile = record.attachments.find((file) => file.id === $('#versionNew').value);
      const output = $('#versionDiff');
      if (!oldFile || !newFile || oldFile.id === newFile.id) { output.textContent = '서로 다른 두 파일 버전을 선택해 주세요.'; return; }
      if (!oldFile.extractedText || !newFile.extractedText) { output.textContent = '선택한 파일에서 비교 가능한 텍스트를 추출하지 못했습니다. 파일을 내려받아 확인해 주세요.'; return; }
      const before = oldFile.extractedText.split(/\r?\n/); const after = newFile.extractedText.split(/\r?\n/);
      const removed = before.filter((line) => line.trim() && !after.includes(line)); const added = after.filter((line) => line.trim() && !before.includes(line));
      output.innerHTML = `<div><strong>이전 파일에서 빠진 내용</strong>${removed.length ? removed.map((line) => `<p class="diff-removed">− ${esc(line)}</p>`).join('') : '<p>변경된 내용이 없습니다.</p>'}</div><div><strong>수정본에 추가된 내용</strong>${added.length ? added.map((line) => `<p class="diff-added">＋ ${esc(line)}</p>`).join('') : '<p>변경된 내용이 없습니다.</p>'}</div>`;
    });
    $('#saveStageOverride').addEventListener('click', async () => { try { await api(`/api/teacher/teams/${teamId}/stage`, { method: 'PATCH', body: JSON.stringify({ stage: $('#stageOverride').value, reason: $('#stageReason').value }) }); await refreshData(); renderView('process'); await openTeamDetail(teamId); toast('교사 단계 수정 이력을 저장했습니다.'); } catch (error) { toast(error.message); } });
    $('#editTeam').addEventListener('click', () => editTeam(record.team));
    if ($('#approveTeam')) $('#approveTeam').addEventListener('click', () => decideTeam(teamId, 'approve'));
    if ($('#rejectTeam')) $('#rejectTeam').addEventListener('click', () => decideTeam(teamId, 'reject'));
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) { toast(error.message); }
}

function stopTeacherLiveMonitoring() {
  if (teacherLiveSource) { teacherLiveSource.close(); teacherLiveSource = null; }
  if (teacherLivePoll) { clearInterval(teacherLivePoll); teacherLivePoll = null; }
}

async function openStudentPreview(teamId, focusAccessTest = false) {
  try {
    const preview = await api(`/api/teacher/teams/${encodeURIComponent(teamId)}/student-preview`);
    const layer = document.createElement('div'); layer.className = 'student-preview-overlay'; layer.id = 'studentPreviewOverlay';
    layer.innerHTML = `<div class="student-preview-window"><div class="student-preview-banner"><strong>학생 화면 미리보기 · 읽기 전용</strong><span>${esc(preview.notice)}</span><button type="button" id="closeStudentPreview" aria-label="미리보기 닫기">×</button></div><div class="student-preview-app"><header><span>${esc(preview.project.name)} · ${esc(preview.team.name)}</span><span>학생 ${esc(preview.members[0]?.name || '이름')} · 미리보기</span></header><main><span class="eyebrow">${esc(preview.team.field)} · ${esc(preview.team.researchType)}</span><h2>AI 연구 멘토</h2><p>${esc(preview.team.topic || '연구 주제 미정')}</p>${renderStageTrack(preview.team.stage)}<div class="preview-student-materials"><strong>학생 공개 자료</strong>${preview.materials.map((material) => `<span>${esc(material.name)} · ${material.scope === 'global' ? '전체 공통' : '프로젝트 자료'}</span>`).join('') || '<span>공개 자료 없음</span>'}</div><div class="preview-chat">${preview.messages.map((message) => `<div class="record-message ${message.role}"><span>${message.role === 'user' ? `${esc(message.authorName)} · ${fmt(message.createdAt)}` : `AI 멘토 · ${fmt(message.createdAt)}`}</span><p>${esc(message.content)}</p></div>`).join('') || '<p class="empty-state">학생이 질문을 보내면 이 위치에 대화가 누적됩니다.</p>'}</div><textarea disabled placeholder="미리보기는 읽기 전용입니다."></textarea><button disabled>질문 보내기</button></main></div></div>`;
    const app = $('.student-preview-app', layer);
    const accessForm = document.createElement('form'); accessForm.className = 'preview-access-test-form'; accessForm.id = 'previewAccessTestForm';
    const heading = document.createElement('strong'); heading.textContent = '학생 접속 테스트 · 실제 로그인은 생성하지 않음';
    const codeLabel = document.createElement('label'); codeLabel.textContent = '연구팀 입장 코드';
    const codeInput = document.createElement('input'); codeInput.name = 'code'; codeInput.value = preview.roomCode; codeInput.autocomplete = 'off';
    const memberLabel = document.createElement('label'); memberLabel.textContent = '학생 이름 선택';
    const memberSelect = document.createElement('select'); memberSelect.name = 'memberId';
    memberSelect.innerHTML = preview.members.map((member) => `<option value="${esc(member.id)}">${esc(member.name)} · ${esc(member.studentNumber)}</option>`).join('');
    const testButton = document.createElement('button'); testButton.className = 'small-outline'; testButton.type = 'submit'; testButton.textContent = '입장 흐름 시험';
    const result = document.createElement('small'); result.id = 'previewAccessResult'; result.setAttribute('role', 'status');
    accessForm.append(heading, codeLabel, codeInput, memberLabel, memberSelect, testButton, result);
    app.insertBefore(accessForm, app.querySelector('main'));
    accessForm.addEventListener('submit', async (event) => {
      event.preventDefault(); result.textContent = '코드와 명단을 확인하고 있습니다…';
      try { const checked = await api(`/api/teacher/teams/${encodeURIComponent(teamId)}/access-test`, { method: 'POST', body: JSON.stringify({ code: codeInput.value, memberId: memberSelect.value }) }); result.textContent = `${checked.member.name} 선택으로 접속 가능 · ${checked.notice}`; }
      catch (error) { result.textContent = error.message; }
    });
    document.body.append(layer);
    $('#closeStudentPreview').addEventListener('click', () => layer.remove());
    layer.addEventListener('click', (event) => { if (event.target === layer) layer.remove(); });
    if (focusAccessTest) codeInput.focus();
  } catch (error) { toast(error.message); }
}

async function runStudentAccessTest(teamId, code, members) {
  const member = members[0];
  if (!member) return toast('팀원 명단이 없어 접속을 시험할 수 없습니다.');
  try {
    const result = await api(`/api/teacher/teams/${encodeURIComponent(teamId)}/access-test`, { method: 'POST', body: JSON.stringify({ code, memberId: member.id }) });
    toast(`접속 흐름 확인 완료 · ${result.member.name} · ${result.notice}`);
  } catch (error) { toast(error.message); }
}

function renderTeacherResearchDiagnosis(record) {
  const diagnostic = record.diagnostic || {};
  const messages = record.messages || [];
  const attachments = record.attachments || [];
  const evidenceHtml = (messageIds = [], attachmentIds = []) => {
    const messageLinks = messageIds.map((id) => messages.find((message) => message.id === id && message.teamId === record.team.id && message.projectId === record.project.id)).filter(Boolean).map((message) => `<button type="button" class="diagnostic-inline-evidence" data-jump-teacher-message="${esc(message.id)}"><span>${message.role === 'user' ? '학생 질문' : 'AI 피드백'} 원문 전체 · ${esc(message.authorName || (message.role === 'user' ? '학생' : 'AI 멘토'))} · ${fmt(message.createdAt)}</span><strong>${esc(message.content)}</strong><small>눌러서 저장된 대화 원문 위치로 이동</small></button>`).join('');
    const fileLinks = attachmentIds.map((id) => attachments.find((file) => file.id === id)).filter(Boolean).map((file) => `<a class="diagnostic-inline-evidence" href="${esc(file.href)}" target="_blank" rel="noopener"><span>첨부 원문 · ${fmt(file.createdAt)}</span><strong>${esc(file.filename)}</strong></a>`).join('');
    return messageLinks + fileLinks || '<small class="evidence-not-available">연결된 원문 근거가 없습니다. 기록만으로 확정하지 말고 원문을 확인해 주세요.</small>';
  };
  const narrative = (items = []) => (items || []).map((item) => typeof item === 'string' ? { summary: item, evidenceMessageIds: [], evidenceAttachmentIds: [] } : item);
  const evidenceList = (items = [], kind = 'strength') => narrative(items).map((item) => `<article class="diagnostic-narrative-item ${kind}"><p>${esc(item.summary || '')}</p>${evidenceHtml(item.evidenceMessageIds || [], item.evidenceAttachmentIds || [])}</article>`).join('') || '<p class="diagnostic-empty">확인 가능한 원문 근거가 아직 충분하지 않습니다.</p>';
  const flagGroup = (title, entries, kind, caveat = '') => `<section class="teacher-diagnostic-group ${kind}"><header><h4>${title}</h4><span>${entries.length}건</span></header>${caveat ? `<p class="diagnostic-caveat">${caveat}</p>` : ''}${entries.map((item) => `<article class="teacher-diagnostic-item"><div><span>${esc(item.priority || item.status || item.level || item.severity || '확인')}</span><strong>${esc(item.topic || item.category || item.hazard || '연구 과정')}</strong></div><p>${esc(item.recommendation || item.summary || '')}</p>${evidenceHtml(item.evidenceMessageIds, item.evidenceAttachmentIds)}</article>`).join('') || '<p class="diagnostic-empty">저장된 기록에서 이 항목의 근거를 확인하지 못했습니다. 이는 정황이 없다는 확정이 아닙니다.</p>'}</section>`;
  const quality = diagnostic.quality || {};
  const areas = [['연구 주제 가치', 'topic'], ['문제·가설 연결', 'questionHypothesis'], ['방법·설계', 'method'], ['자료 수집·분석', 'data'], ['해석·결론', 'interpretation'], ['윤리·근거 표시', 'ethics']].map(([label, key]) => `<div class="quality-area"><span>${label}</span><strong>${quality.areas?.[key] ? `${quality.areas[key]}/5` : '근거 부족'}</strong></div>`).join('');
  const ease = diagnostic.ease || { level: '기록만으로 판단하기 어려움', summary: '진행의 수월함은 기록이 충분할 때만 참고로 판단합니다.', evidenceMessageIds: [], evidenceAttachmentIds: [] };
  const progressIds = diagnostic.progress?.summaryEvidenceMessageIds?.length ? diagnostic.progress.summaryEvidenceMessageIds : diagnostic.progress?.evidenceMessageIds || [];
  const panel = document.createElement('section'); panel.className = 'teacher-research-diagnosis';
  panel.innerHTML = `<div class="teacher-diagnosis-title"><div><span class="card-kicker">EVIDENCE-BASED RESEARCH REVIEW</span><h3>연구 과정 진단 및 교사 개입 참고</h3></div><span class="diagnostic-generated">${diagnostic.generatedAt ? `갱신 ${fmt(diagnostic.generatedAt)}` : '기록 기반 참고'} · ${esc(diagnostic.source || '원문 확인 필요')}</span></div><p class="diagnostic-disclaimer">단계 판정보다 실제 연구 과정의 강점·한계·막힘과 교사 지원 필요성을 중심으로 정리합니다. 모두 저장된 대화·첨부에서 확인한 참고 정보이며, 학생의 수행을 단정하지 않습니다.</p><div class="teacher-diagnosis-stage research-review-summary"><article><span>연구 진행에서 관찰된 내용</span><p>${esc(diagnostic.progress?.summary || '연구 진행을 설명할 기록이 부족합니다.')}</p>${diagnostic.progress?.planExecutionGap ? `<small>계획과 수행의 관계 · ${esc(diagnostic.progress.planExecutionGap)}</small>` : ''}${evidenceHtml(progressIds, diagnostic.progress?.evidenceAttachmentIds || [])}</article><article class="ease-summary"><span>기록상 진행 수월도</span><strong>${esc(ease.level)}</strong><p>${esc(ease.summary)}</p>${evidenceHtml(ease.evidenceMessageIds || [], ease.evidenceAttachmentIds || [])}</article></div><div class="research-review-columns"><section class="research-narrative-section"><header><h4>연구팀의 강점</h4><span>${diagnostic.strengths?.length || 0}</span></header>${evidenceList(diagnostic.strengths, 'strength')}</section><section class="research-narrative-section"><header><h4>단점·보완점</h4><span>${diagnostic.improvements?.length || 0}</span></header>${evidenceList(diagnostic.improvements, 'improvement')}</section><section class="research-narrative-section"><header><h4>연구 한계·확인되지 않은 점</h4><span>${diagnostic.limitations?.length || 0}</span></header>${evidenceList(diagnostic.limitations, 'limitation')}</section></div><div class="teacher-diagnosis-grid">${flagGroup('교사가 개입하면 좋을 지점', diagnostic.teacherInterventions || [], 'intervention', '우선순위와 권고는 지도 참고입니다. 각 항목에서 원문 전체를 열어 실제 맥락을 확인해 주세요.')}${flagGroup('실험 안전 확인', diagnostic.safety || [], 'safety', '위험 정황은 사전 확인 요청이며 실제 수행이나 사고를 단정하지 않습니다.')}${flagGroup('연구 윤리 확인 정황', diagnostic.ethics || [], 'ethics', '의심 정황은 위반 확정이 아닙니다. 질문과 자료 원문을 대조해 주세요.')}${flagGroup('해결되지 않은 어려움', diagnostic.difficulties || [], 'difficulty')}</div><details class="teacher-quality-section"><summary>연구 수준 비교 참고 · ${esc(quality.status || '비교 근거 부족')}</summary><div class="quality-summary-row"><strong>${esc(quality.methodType || record.team.researchType || '연구 유형 미정')}</strong><span>${quality.score ? `${quality.score}/5` : '점수 보류'}</span><p>${esc(quality.summary || '자료와 대화가 부족해 수준을 비교하지 않습니다.')}</p></div><div class="quality-area-grid">${areas}</div><div class="quality-evidence-block"><strong>비교 평가에 사용한 원문</strong>${evidenceHtml(quality.evidenceMessageIds || [], quality.evidenceAttachmentIds || [])}</div></details><p class="diagnostic-disclaimer">AI 진단은 교사의 평가를 대체하지 않습니다. 대화 원문과 첨부 자료, 실제 연구 상황을 함께 확인해 주세요.</p>`;
  return panel;
}

function renderTeamAnalysisPanels(record) {
  const evaluation = record.evaluation || {};
  const statusInfo = record.progressStatus || {};
  const statusClass = statusInfo.status === '양호' ? 'state-good' : statusInfo.status === '지원 필요' ? 'state-guide' : statusInfo.status === '활동 없음' ? 'state-unknown' : 'state-review';
  const students = record.studentSummaries || [];
  const maxQuestions = Math.max(1, ...students.map((student) => student.questionCount || 0));
  const contributors = students.map((student) => `<article class="student-contribution-card"><div class="student-contribution-head"><strong>${esc(student.name)}</strong><span>${esc(student.studentNumber || '학번 기록 없음')}${student.representative ? ' · 대표' : ''}</span></div><div class="participation-meter"><i style="width:${Math.max(student.questionCount ? 8 : 0, Math.round((student.questionCount || 0) / maxQuestions * 100))}%"></i></div><div class="participation-stats"><span>질문 ${student.questionCount}건 · 팀 질문의 ${student.questionShare || 0}%</span><span>첨부 ${student.attachmentCount}개 · 최근 ${fmt(student.lastActive)}</span></div>${student.keyQuestions?.length ? `<details><summary>주요 탐구 질문 ${student.keyQuestions.length}건</summary>${student.keyQuestions.slice(0, 4).map((question) => `<button class="student-evidence-link" data-jump-teacher-message="${esc(question.id)}"><small>${fmt(question.createdAt)} · ${(question.stageKeys || []).map(esc).join(' · ')}</small><span>${esc(question.content)}</span></button>`).join('')}</details>` : '<small class="no-evidence-note">이 학생 이름으로 저장된 질문 기록이 없습니다.</small>'}${student.feedBackReflections?.length ? `<details><summary>AI 피드백 연속 대화 ${student.feedBackReflections.length}건</summary>${student.feedBackReflections.slice(-3).map((item) => `<p class="feedback-reflection"><strong>질문</strong> ${esc(item.question)}<br><strong>AI 피드백 요약</strong> ${esc(item.feedback)}</p>`).join('')}</details>` : ''}</article>`).join('');
  const majorQuestions = (record.majorQuestions || []).slice(0, 6).map((question) => `<button class="major-question-row" data-jump-teacher-message="${esc(question.id)}"><span>${esc(question.authorName)} · ${esc(question.studentNumber || '')} · ${fmt(question.createdAt)}</span><strong>${esc(question.content)}</strong><small>연구 단계: ${(question.stageKeys || []).map(esc).join(' · ') || '근거 없음'} · AI 답변: ${esc(question.answer?.content?.slice(0, 180) || '기록 없음')}</small></button>`).join('');
  const concerns = (record.attentionItems || []).map((item) => `<li><strong>${esc(item.type)}</strong> ${esc(item.text)}<small>근거: ${esc(item.evidence)}</small></li>`).join('');
  const coachingHistory = (record.coachingHistory || []).slice(-8).reverse().map((item) => `<li><strong>${esc(item.authorName)}</strong> · 이해 확인 ${esc(item.understandingLevel || '확인 중')}<small>${esc(item.coachingStep || '')}${item.safetyOutcome ? ` · 안전 처리: ${esc(item.safetyOutcome)}` : ''}</small></li>`).join('');
  const panel = document.createElement('section'); panel.className = 'team-research-analysis';
  panel.innerHTML = `<div class="detail-section-heading"><div><span class="card-kicker">AI RESEARCH PROCESS EVALUATION · 저장된 근거 기반</span><h3>연구 과정 평가</h3></div><span class="state-badge ${statusClass}">${esc(statusInfo.status || '확인 중')}</span></div><div class="evaluation-grid"><article><strong>계획과 연구 방법</strong><p>${esc(evaluation.planAndMethod?.summary || record.team.stage.reason || '기록된 연구 계획과 수행 자료가 부족합니다.')}</p><small>근거: ${esc(evaluation.planAndMethod?.evidence || record.team.stage.evidence || '확인 가능한 기록 없음')}</small></article><article><strong>연구 진행 및 다음 필요 사항</strong><p>${esc(evaluation.issues || '기록된 미해결 문제 없음')}</p><small>다음에 필요한 사항: ${esc(evaluation.nextRequirements || record.team.stage.nextStep || '기록이 추가되면 분석합니다.')}</small></article><article><strong>AI 상태 판단 근거</strong><p>${esc(statusInfo.reason || evaluation.reason || '기록이 부족해 확인 중입니다.')}</p><small>상태는 지도 참고용이며, 활동 없음은 실제 연구 중단을 뜻하지 않습니다.</small></article></div><div class="detail-analysis-columns"><section><h3>학생별 확인 가능한 연구 참여</h3><p class="muted-copy">질문 점유율은 기록된 질문 중 비율이며, 탐구 역량이나 기여도 점수가 아닙니다.</p><div class="student-contribution-grid">${contributors || '<p class="empty-state">등록된 팀원이 없습니다.</p>'}</div></section><section><h3>교사 주목 사항</h3><ul class="evidence-concerns">${concerns || '<li>현재 기록에서 추가 주목 사항이 확인되지 않았습니다.</li>'}</ul><h3>최근 주요 질문과 답변</h3><div class="major-questions-list">${majorQuestions || '<p class="empty-state">저장된 질문이 없습니다.</p>'}</div><h3>코칭·이해 확인 이력</h3><ul class="evidence-concerns">${coachingHistory || '<li>저장된 코칭 피드백이 없습니다.</li>'}</ul></section></div><p class="analysis-disclaimer">내용은 실제 대화·첨부 기록에서 확인된 사실만 요약합니다. 기록에 없는 학생의 행동·성취는 추정하지 않으며, 최종 평가는 교사가 관찰 내용과 대조합니다.</p>`;
  return panel;
}

function appendTeacherLiveMessage(message) {
  if (!message?.id) return;
  const target = $('#teacherLiveMessages');
  if (!target || $(`[data-teacher-message="${CSS.escape(message.id)}"]`, target)) return;
  const wrapper = document.createElement('div'); wrapper.className = `record-message ${message.role}`; wrapper.dataset.teacherMessage = message.id;
  const label = document.createElement('span'); label.textContent = message.role === 'user' ? `${message.authorName || '학생'} · ${message.studentNumber || ''} · 학생 질문 · ${fmt(message.createdAt)}` : `AI 멘토 피드백 · ${fmt(message.createdAt)}`;
  const paragraph = document.createElement('p'); paragraph.textContent = message.content || '';
  wrapper.append(label, paragraph);
  for (const stage of message.stageKeys || []) { const tag = document.createElement('small'); tag.className = 'message-stage-note'; tag.textContent = stage; wrapper.append(tag); }
  if (message.sources?.length) { const evidence = document.createElement('details'); evidence.className = 'teacher-message-evidence'; const summary = document.createElement('summary'); summary.textContent = `AI가 참고한 자료 ${message.sources.length}개`; evidence.append(summary); for (const source of message.sources) { const row = document.createElement('p'); row.textContent = `${source.documentName}${source.page ? ` · ${source.page}쪽` : source.section ? ` · ${source.section}` : ''} — ${source.excerpt || ''}`; evidence.append(row); } wrapper.append(evidence); }
  if (message.coachingStep) { const coach = document.createElement('small'); coach.className = 'coach-followup'; coach.textContent = `다음 생각 · ${message.coachingStep}`; wrapper.append(coach); }
  for (const file of message.attachments || []) { const link = document.createElement('a'); link.className = 'record-attachment'; link.href = `/api/attachments/${encodeURIComponent(file.id)}`; link.textContent = `📎 ${file.filename}`; wrapper.append(link); }
  target.append(wrapper); target.scrollTop = target.scrollHeight;
  teacherLiveLastMessageId = message.id;
  if (message.createdAt) teacherLiveLastSeen = Math.max(teacherLiveLastSeen, new Date(message.createdAt).getTime() || 0);
}

function applyTeacherLiveEvent(event) {
  if (event.type === 'message') {
    appendTeacherLiveMessage(event.message);
    const status = $('#teacherLiveStatus'); if (status) status.textContent = event.message?.role === 'user' ? `${event.message.authorName} · 질문 저장됨` : 'AI 답변 저장됨';
    if (event.message?.createdAt) teacherLiveLastSeen = Math.max(teacherLiveLastSeen, new Date(event.message.createdAt).getTime());
  } else if (event.type === 'chat-status') {
    const status = $('#teacherLiveStatus'); if (status) status.textContent = event.active ? `${event.authorName} · AI 답변 생성 중` : '대화 저장됨';
  } else if (event.type === 'message-tags') {
    for (const id of event.messageIds || []) {
      const container = $('#teacherLiveMessages'); if (!container) return;
      const node = $(`[data-teacher-message="${CSS.escape(id)}"]`, container);
      if (node) for (const stage of event.stageKeys || []) { const tag = document.createElement('small'); tag.className = 'message-stage-note'; tag.textContent = stage; node.append(tag); }
    }
  } else if (event.type === 'stage') {
    const current = $('#teacherLiveStage'); if (current) current.textContent = event.stage?.current || '단계 확인 중';
    const reason = $('#teacherLiveStageReason'); if (reason) reason.textContent = event.stage?.reason || '';
    const memory = $('#teacherMemorySummary'); if (memory && event.memory?.summary) memory.textContent = event.memory.summary;
    const status = $('#teacherLiveStatus'); if (status) status.textContent = '연구 단계·기억 갱신됨';
  } else if (event.type === 'team-profile') {
    const team = data?.teams?.find((item) => item.id === event.teamId);
    if (team) { team.topic = event.topic; team.researchType = event.researchType; team.profileSetupCompleted = true; }
    const card = $(`[data-team-id="${CSS.escape(event.teamId)}"]`);
    const topic = card ? $('[data-team-topic]', card) : null;
    if (topic) {
      topic.textContent = event.topic;
      topic.classList.remove('team-topic-not-set');
    }
    const fieldTag = $('.team-room-card-heading .field-tag', card || document);
    if (fieldTag && team) fieldTag.textContent = `${team.field || '분야 미정'} · ${event.researchType}`;
    const processCard = $(`[data-team-conversation="${CSS.escape(event.teamId)}"]`)?.closest('.diagnostic-team-card');
    const processTopic = $('.process-topic', processCard || document);
    if (processTopic) processTopic.textContent = event.topic;
    const dashboardCard = $(`[data-dashboard-team="${CSS.escape(event.teamId)}"]`);
    const dashboardTopic = $('.team-card-topic', dashboardCard || document);
    if (dashboardTopic) dashboardTopic.textContent = event.topic;
    if (card && team) card.dataset.teamSearch = [team.name, event.topic, team.field, event.researchType, team.stage?.current, ...(team.members || []).map((member) => member.name)].join(' ').toLocaleLowerCase();
    for (const select of $$('[id$="TeamSelect"]')) {
      const option = [...select.options].find((item) => item.value === event.teamId);
      if (option && team) option.textContent = `${team.className || ''} · ${team.name} · ${event.topic}`;
    }
    const status = $('#teacherLiveStatus'); if (status) status.textContent = '팀원이 연구 주제를 확정했습니다.';
  }
}

async function openTeamConversation(teamId) {
  stopTeacherLiveMonitoring();
  const requestSequence = ++teamDetailRequestSequence;
  try {
    const record = await api(`/api/teacher/teams/${teamId}/records`);
    if (requestSequence !== teamDetailRequestSequence) return;
    closeTeamConversationModal();
    const panel = document.createElement('div');
    panel.className = 'team-conversation-overlay';
    panel.id = 'teamConversationOverlay';
    panel.setAttribute('role', 'presentation');
    const messageStageMap = new Map();
    for (const entry of record.team.stageHistory || []) {
      if (entry.teamId !== record.team.id || entry.projectId !== record.project.id) continue;
      for (const id of entry.evidenceMessageIds || []) {
        const keys = messageStageMap.get(id) || new Set(); keys.add(entry.to); messageStageMap.set(id, keys);
      }
    }
    for (const id of record.team.stage?.evidenceMessageIds || []) {
      const keys = messageStageMap.get(id) || new Set(); keys.add(record.team.stage.current); messageStageMap.set(id, keys);
    }
    for (const message of record.messages) for (const stage of message.stageKeys || []) {
      const keys = messageStageMap.get(message.id) || new Set(); keys.add(stage); messageStageMap.set(message.id, keys);
    }
    const messages = record.messages.filter((message) => ['user', 'assistant'].includes(message.role)).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const transcript = messages.map((message) => {
      const stagesForMessage = [...(messageStageMap.get(message.id) || [])].filter((stage) => stages.includes(stage));
      const attachments = (message.attachments || []).map((file) => `<a class="transcript-attachment" href="/api/attachments/${esc(file.id)}" target="_blank" rel="noopener">첨부 원문 · ${esc(file.filename)}</a>`).join('');
      return `<article class="transcript-message ${message.role === 'user' ? 'transcript-student-message' : 'transcript-ai-message'}" data-transcript-message="${esc(message.id)}" data-stage-keys="${esc(JSON.stringify(stagesForMessage))}"><div class="transcript-message-meta"><strong>${message.role === 'user' ? `학생 질문 · ${esc(message.authorName || '학생')} → AI 멘토` : '탐구결 AI 멘토'}</strong><time>${fmt(message.createdAt)}</time></div><div class="transcript-message-content">${esc(message.content || '').replace(/\n/g, '<br>')}</div>${attachments}</article>`;
    }).join('');
    panel.innerHTML = `<section class="panel-card team-conversation-view" role="dialog" aria-modal="true" aria-labelledby="teamConversationTitle"><header class="team-conversation-header"><div><span class="card-kicker">학생 질문과 AI 피드백 원문</span><h2 id="teamConversationTitle">${esc(record.team.name)} · 대화 내용</h2><p>${esc(record.project.name)} · ${esc(record.class.name)} · 원문 ${messages.length}건</p></div><button type="button" class="outline-button" id="closeTeamConversation" aria-label="대화 팝업 닫기">닫기</button></header><div class="transcript-stage-sticky"><span>연구 단계별 대화로 이동</span><div class="transcript-stage-track" role="group" aria-label="연구 단계 선택">${stages.map((stage, index) => { const count = messages.filter((message) => (messageStageMap.get(message.id) || new Set()).has(stage)).length; return `<button type="button" class="transcript-stage-button ${count ? 'has-transcript' : 'no-transcript'}" data-transcript-stage="${esc(stage)}" ${count ? '' : 'disabled'}><i>${index + 1}</i><span>${esc(stage)}</span><small>${count ? `${count}건` : '기록 없음'}</small></button>`; }).join('')}</div></div><div class="transcript-message-list">${transcript || '<p class="empty-state">이 연구팀에는 저장된 학생 질문과 AI 답변이 없습니다.</p>'}</div><p class="transcript-original-note">저장된 원문 그대로 표시합니다. 진단·평가 요약은 이 팝업에 포함하지 않습니다.</p></section>`;
    teamConversationPreviousOverflow = document.body.style.overflow;
    teamConversationReturnScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    document.body.style.overflow = 'hidden';
    document.body.append(panel);
    $$('[data-transcript-stage]', panel).forEach((button) => button.addEventListener('click', () => {
      const targetStage = button.dataset.transcriptStage;
      const target = $$('.transcript-message', panel).find((message) => {
        try { return JSON.parse(message.dataset.stageKeys || '[]').includes(targetStage); } catch { return false; }
      });
      if (!target) return;
      $$('.transcript-stage-button', panel).forEach((item) => item.classList.toggle('active', item === button));
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('transcript-message-highlight');
      setTimeout(() => target.classList.remove('transcript-message-highlight'), 1600);
    }));
    $('#closeTeamConversation', panel)?.addEventListener('click', closeTeamConversationModal);
    panel.addEventListener('click', (event) => { if (event.target === panel) closeTeamConversationModal(); });
    panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); closeTeamConversationModal(); } });
    $('#closeTeamConversation', panel)?.focus();
  } catch (error) { toast(error.message); }
}

function closeTeamConversationModal() {
  const overlay = $('#teamConversationOverlay');
  if (!overlay) return;
  overlay.remove();
  document.body.style.overflow = teamConversationPreviousOverflow;
  if (teamConversationReturnView === 'dashboard') {
    if (teamConversationPreviousSelection) teacherSelection = teamConversationPreviousSelection;
    teamConversationPreviousSelection = null;
    teamConversationReturnView = '';
  }
  requestAnimationFrame(() => {
    window.scrollTo({ top: teamConversationReturnScroll.windowY, left: 0, behavior: 'auto' });
    $('#home')?.scrollTo({ top: teamConversationReturnScroll.mainTop, left: 0, behavior: 'auto' });
  });
}

function startTeacherLiveMonitoring(teamId, initialMessages = []) {
  stopTeacherLiveMonitoring();
  teacherLiveLastSeen = initialMessages.reduce((max, message) => Math.max(max, new Date(message.createdAt).getTime() || 0), 0);
  teacherLiveLastMessageId = initialMessages.at(-1)?.id || '';
  const status = $('#teacherLiveStatus');
  if (!window.EventSource) { if (status) status.textContent = '자동 새로고침 연결 중'; startTeacherLivePolling(teamId); return; }
  teacherLiveSource = new EventSource(`/api/teacher/teams/${encodeURIComponent(teamId)}/live?since=${teacherLiveLastSeen}&afterId=${encodeURIComponent(teacherLiveLastMessageId)}`, { withCredentials: true });
  teacherLiveSource.addEventListener('open', () => { if (status) status.textContent = '실시간 연결됨 · 읽기 전용'; if (teacherLivePoll) { clearInterval(teacherLivePoll); teacherLivePoll = null; } });
  teacherLiveSource.addEventListener('team-update', (event) => { try { applyTeacherLiveEvent(JSON.parse(event.data)); } catch { if (status) status.textContent = '실시간 자료를 읽지 못했습니다. 서버 저장 기록은 유지됩니다.'; } });
  teacherLiveSource.addEventListener('error', () => { if (status) status.textContent = '실시간 재연결 중 · 자동 갱신 사용'; if (!teacherLivePoll) startTeacherLivePolling(teamId); });
}

function startTeacherLivePolling(teamId) {
  teacherLivePoll = setInterval(async () => {
    if (!$('#teacherLiveMessages')) { stopTeacherLiveMonitoring(); return; }
    try {
      const updates = await api(`/api/teacher/teams/${encodeURIComponent(teamId)}/updates?since=${teacherLiveLastSeen}&afterId=${encodeURIComponent(teacherLiveLastMessageId)}`);
      for (const message of updates.messages || []) { applyTeacherLiveEvent({ type: 'message', message }); teacherLiveLastSeen = Math.max(teacherLiveLastSeen, new Date(message.createdAt).getTime() || 0); teacherLiveLastMessageId = message.id; }
      const status = $('#teacherLiveStatus'); if (status) status.textContent = teacherLiveSource ? '실시간 재연결 중 · 기록 동기화됨' : '자동 새로고침 중 · 읽기 전용';
    } catch { const status = $('#teacherLiveStatus'); if (status) status.textContent = '연결 대기 중 · 서버 기록은 안전하게 저장됩니다.'; }
  }, 2500);
}

async function editTeam(team) {
  const name = window.prompt('연구팀명 수정', team.name); if (name === null) return;
  const topic = window.prompt('연구 주제 수정', team.topic); if (topic === null) return;
  const field = window.prompt(`연구 분야 (${fieldOptions.join(', ')})`, team.field); if (field === null) return;
  const members = team.members.map((member) => { const updated = window.prompt(`${member.name} 이름 (학번 ${member.studentNumber})`, member.name); return { ...member, name: updated ?? member.name }; });
  try { await api(`/api/teacher/teams/${team.id}`, { method: 'PATCH', body: JSON.stringify({ name, topic, field, members }) }); await refreshData(); renderView(view); await openTeamDetail(team.id); toast('연구팀 정보를 수정했습니다.'); } catch (error) { toast(error.message); }
}

async function decideTeam(teamId, action) {
  try { await api(`/api/teacher/teams/${teamId}/${action}`, { method: 'POST', body: '{}' }); await refreshData(); renderView(view); if (action === 'approve') toast('연구팀 등록을 승인했습니다.'); else toast('학생에게 수정 후 다시 확인하도록 안내했습니다.'); } catch (error) { toast(error.message); }
}

function bindGrowth() {
  const closeGrowthDetail = () => {
    growthSelectedStudentId = '';
    document.body.style.overflow = growthModalPreviousOverflow;
    if (growthModalReturnView === 'dashboard') {
      growthModalReturnView = '';
      if (growthModalPreviousSelection) teacherSelection = growthModalPreviousSelection;
      growthModalPreviousSelection = null;
      view = 'dashboard';
      renderNavigation();
      renderView('dashboard');
      requestAnimationFrame(() => {
        window.scrollTo({ top: growthModalPreviousScroll.windowY, left: 0, behavior: 'auto' });
        $('#home')?.scrollTo({ top: growthModalPreviousScroll.mainTop, left: 0, behavior: 'auto' });
      });
      return;
    }
    growthModalReturnView = '';
    growthModalPreviousSelection = null;
    renderView('growth');
    requestAnimationFrame(() => {
      window.scrollTo({ top: growthModalPreviousScroll.windowY, left: 0, behavior: 'auto' });
      $('#home')?.scrollTo({ top: growthModalPreviousScroll.mainTop, left: 0, behavior: 'auto' });
    });
  };
  $$('.growth-detail-modal').forEach((modal) => modal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); closeGrowthDetail(); }
  }));
  $$('[data-growth-close]').forEach((button) => button.addEventListener('click', closeGrowthDetail));
  $$('[data-growth-select-student]').forEach((button) => button.addEventListener('click', () => {
    growthModalReturnView = '';
    growthModalPreviousOverflow = document.body.style.overflow;
    growthModalPreviousScroll = { windowY: window.scrollY, mainTop: $('#home')?.scrollTop || 0 };
    growthSelectedStudentId = button.dataset.growthSelectStudent;
    document.body.style.overflow = 'hidden';
    renderView('growth');
  }));
  $$('[data-growth-evidence-team]').forEach((button) => button.addEventListener('click', async () => {
    const teamId = button.dataset.growthEvidenceTeam;
    const messageId = button.dataset.growthEvidenceId;
    const team = data?.teams?.find((item) => item.id === teamId);
    if (!team) { toast('연결된 연구팀 기록을 찾을 수 없습니다.'); return; }
    teacherSelection = { projectId: team.projectId, classId: team.classId, classProjectId: '', teamId: team.id };
    processManagementTab = 'details';
    await navigate('process');
    await openTeamConversation(team.id);
    requestAnimationFrame(() => {
      const transcriptPanel = $('#teamConversationOverlay') || $('#teamDetail');
      const message = transcriptPanel ? $(`[data-transcript-message="${CSS.escape(messageId)}"]`, transcriptPanel) : null;
      message?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      message?.classList.add('transcript-message-highlight');
      if (message) setTimeout(() => message.classList.remove('transcript-message-highlight'), 1800);
    });
  }));
  $$('[data-growth-open-team]').forEach((button) => button.addEventListener('click', async () => {
    const team = data?.teams?.find((item) => item.id === button.dataset.growthOpenTeam);
    if (!team) { toast('연결된 연구팀 기록을 찾을 수 없습니다.'); return; }
    teacherSelection = { projectId: team.projectId, classId: team.classId, teamId: team.id };
    processManagementTab = 'details';
    await navigate('process');
    await openTeamConversation(team.id);
    if (button.dataset.growthMessage) requestAnimationFrame(() => {
      const detailPanel = $('#teamConversationOverlay') || $('#teamDetail');
      const message = detailPanel ? $(`[data-transcript-message="${CSS.escape(button.dataset.growthMessage)}"]`, detailPanel) : null;
      message?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      message?.classList.add('transcript-message-highlight');
      if (message) setTimeout(() => message.classList.remove('transcript-message-highlight'), 1800);
    });
  }));
  $$('.copy-growth-record').forEach((button) => button.addEventListener('click', async () => {
    const editor = $(`.growth-record-draft[data-draft-id="${button.dataset.draftId}"]`);
    const text = editor?.value?.trim();
    if (!text) return;
    try { await navigator.clipboard.writeText(text); toast('생활기록부 참고 문장을 복사했습니다.'); }
    catch { editor.focus(); editor.select(); toast('문장을 선택했습니다. 복사해 주세요.'); }
  }));
  $$('.generate-growth').forEach((button) => button.addEventListener('click', async () => {
    const initial = button.textContent; button.disabled = true; button.textContent = '기록 분석 중…';
    try { await api(`/api/teacher/teams/${button.dataset.teamId}/growth`, { method: 'POST', body: JSON.stringify({ memberId: button.dataset.memberId }) }); await refreshData(); growthData = await api('/api/teacher/growth'); renderView('growth'); toast('실제 대화 기록을 바탕으로 검토용 초안을 생성했습니다.'); } catch (error) { toast(error.message); button.disabled = false; button.textContent = initial; }
  }));
  $$('.save-growth-draft').forEach((button) => button.addEventListener('click', async () => {
    const editor = $(`.growth-draft-editor[data-draft-id="${button.dataset.draftId}"]`);
    try { await api(`/api/teacher/growth/${button.dataset.draftId}`, { method: 'PATCH', body: JSON.stringify({ content: cleanGrowthDraftText(editor.value) }) }); growthData = await api('/api/teacher/growth'); renderView('growth'); toast('교사가 수정한 성장 분석 내용을 저장했습니다.'); }
    catch (error) { toast(error.message); }
  }));
  $$('.save-growth-record').forEach((button) => button.addEventListener('click', async () => {
    const editor = $(`.growth-record-draft[data-draft-id="${button.dataset.draftId}"]`);
    if (!editor) return;
    button.disabled = true;
    try { await api(`/api/teacher/growth/${button.dataset.draftId}`, { method: 'PATCH', body: JSON.stringify({ recordDraft: editor.value }) }); growthData = await api('/api/teacher/growth'); renderView('growth'); toast('생활기록부 참고 문장을 저장했습니다.'); }
    catch (error) { button.disabled = false; toast(error.message); }
  }));
}

function bindRegistration() {
  $('#registrationForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const notice = $('#registrationNotice');
    try {
      const result = await api('/api/auth/student/room-preview', { method: 'POST', body: JSON.stringify({ code: form.get('code') }) });
      studentRoomCode = String(form.get('code')).trim().toUpperCase(); studentRoomOptions = result;
      notice.textContent = `${result.team.projectName} · ${result.team.className} · ${result.team.name} 팀의 ${result.members.length}명 목록을 확인했습니다.`; notice.classList.add('visible');
      $('#registrationForm').innerHTML = `<div class="room-confirmation"><span class="eyebrow">${esc(result.team.projectName)} · ${esc(result.team.className)}</span><h2>${esc(result.team.name)}</h2><p>아래에서 본인 이름과 학번을 선택해 입장해 주세요.</p><label>팀원 이름<select name="memberId" required>${result.members.map((member) => `<option value="${esc(member.id)}">${esc(member.name)}${member.studentNumber ? ` · ${esc(member.studentNumber)}` : ''}</option>`).join('')}</select></label><button class="primary-button" type="submit">AI 연구 멘토 입장 <span>→</span></button></div>`;
      $('#registrationForm').onsubmit = async (loginEvent) => {
        loginEvent.preventDefault(); const memberId = new FormData(loginEvent.currentTarget).get('memberId');
        try { const { user: enteredUser } = await api('/api/auth/student/room-login', { method: 'POST', body: JSON.stringify({ code: studentRoomCode, memberId }) }); user = enteredUser; await refreshData(); openApp(); toast('연구팀 대화창에 입장했습니다. 질문 작성자는 계정에 따라 구분됩니다.'); }
        catch (error) { notice.textContent = error.message; notice.classList.add('visible'); }
      };
    } catch (error) { notice.textContent = error.message; notice.classList.add('visible'); }
  });
}

function bindMentor() {
  const conversation = $('#conversation'); const input = $('#chatInput'); const form = $('#chatForm');
  if (studentTeamSource) { studentTeamSource.close?.(); studentTeamSource.unsubscribe?.(); studentTeamSource = null; }
  if (supabaseAppMode) {
    studentTeamSource = supabase.channel(`student-team-${data.team.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `team_id=eq.${data.team.id}` }, ({ new: row }) => {
        const metadata = row.metadata || {};
        appendStudentTeamMessage({ id: row.id, role: row.role, content: row.content, authorId: row.author_id, authorName: metadata.authorName || (row.role === 'assistant' ? '탐구결 AI 멘토' : '팀원'), studentNumber: metadata.studentNumber || '', createdAt: row.created_at, conversationId: metadata.conversationId, replyToMessageId: metadata.replyToMessageId, attachments: metadata.attachments || [], sources: metadata.sources || [], understandingLevel: metadata.understandingLevel, coachingStep: metadata.coachingStep, contextGate: metadata.contextGate, isFollowup: metadata.isFollowup, scienceFairOptions: metadata.scienceFairOptions || (metadata.topicReview ? 'explore' : ''), topicReview: Boolean(metadata.topicReview), topic: metadata.topic || '', stageKeys: metadata.stageKeys || [] });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'teams', filter: `id=eq.${data.team.id}` }, ({ new: row }) => {
        const metadata = row.metadata || {};
        data.team.topic = row.topic;
        data.team.researchType = row.research_type;
        data.team.profileSetupCompleted = Boolean(metadata.profileSetupCompleted);
        data.team.stage = metadata.stage || data.team.stage;
        if (user.role === 'student' && !$('#topicSetupForm')?.matches(':focus-within')) renderView('mentor');
      })
      .subscribe();
  } else {
    const latest = data.messages.at(-1)?.id || '';
    studentTeamSource = new EventSource(`/api/student/team-stream?afterId=${encodeURIComponent(latest)}`);
    studentTeamSource.addEventListener('team-update', (event) => {
      try {
        const update = JSON.parse(event.data);
        if (update.type === 'message') appendStudentTeamMessage(update.message);
        if (update.type === 'team-profile' && update.teamId === data.team.id) {
          data.team.topic = update.topic;
          data.team.researchType = update.researchType;
          data.team.profileSetupCompleted = Boolean(update.profileSetupCompleted);
          if (user.role === 'student' && !$('#topicSetupForm')?.matches(':focus-within')) renderView('mentor');
        }
      }
      catch {}
    });
  }
  conversation?.addEventListener('click', (event) => {
    const quickQuestion = event.target.closest('[data-quick-research-question]');
    if (quickQuestion && input && form) {
      input.value = quickQuestion.dataset.quickResearchQuestion || '';
      if (quickQuestion.dataset.scienceFairConsent) input.dataset.scienceFairConsent = quickQuestion.dataset.scienceFairConsent;
      if (quickQuestion.dataset.scienceFairTitle) input.dataset.scienceFairSelectedTitle = quickQuestion.dataset.scienceFairTitle;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      form.requestSubmit();
      return;
    }
    const suggestion = event.target.closest('[data-followup-question]');
    if (!suggestion || !input || !form) return;
    input.value = suggestion.dataset.followupQuestion || '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
    input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  bindStudentStageJumps();
  if ($('#topicSetupForm')) $('#topicSetupForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const formData = new FormData(event.currentTarget); const topic = formData.get('topic');
    const researchType = formData.get('researchType');
    if (!researchType) return toast('연구 유형을 선택해 주세요.');
    if (typeof topic !== 'string' || topic.trim().length < 5 || topic.trim() === '미정') return toast('팀에서 정한 연구 주제를 5자 이상 입력해 주세요.');
    const submitButton = $('button[type="submit"]', event.currentTarget);
    submitButton.disabled = true;
    const oldLabel = submitButton.textContent;
    submitButton.textContent = '저장 중…';
    try {
      const result = await api('/api/student/setup-topic', { method: 'PATCH', body: JSON.stringify({ topic: topic.trim(), researchType }) });
      await refreshData(); renderView('mentor');
      toast(result.reviewPending ? '연구 주제는 저장됐어요. 다만 AI의 주제 검토를 완료하지 못했습니다. 대화에서 다시 요청할 수 있어요.' : result.review ? '연구 주제를 저장하고, 지도 기준에 따른 첫 검토 의견을 팀 대화에 남겼어요.' : '연구 주제를 저장했습니다. 팀원과 교사 화면에도 반영됩니다.');
    }
    catch (error) { submitButton.disabled = false; submitButton.textContent = oldLabel; toast(error.message); }
  });
  $('#fileInput').addEventListener('change', async (event) => {
    for (const file of [...event.target.files]) {
      if (file.size > 2 * 1024 * 1024) { toast(`${file.name}: 2MB 이하 파일만 첨부할 수 있습니다.`); continue; }
      if (!/\.(pdf|docx|txt|csv|md|json)$/i.test(file.name)) { toast(`${file.name}: PDF, DOCX, TXT, CSV, MD, JSON만 첨부할 수 있습니다.`); continue; }
      if (pendingFiles.length >= 4) { toast('한 번에 최대 4개까지 첨부할 수 있습니다.'); break; }
      const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.')); reader.readAsDataURL(file); });
      pendingFiles.push({ filename: file.name, mimeType: file.type, data: String(dataUrl).split(',')[1] });
    }
    renderPendingFiles(); event.target.value = '';
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); const content = input.value.trim(); if (!content && !pendingFiles.length) return;
    const scienceFairConsent = input.dataset.scienceFairConsent || '';
    const scienceFairSelectedTitle = input.dataset.scienceFairSelectedTitle || '';
    delete input.dataset.scienceFairConsent;
    delete input.dataset.scienceFairSelectedTitle;
    const send = $('#sendButton'); if (send.disabled) return;
    const currentMember = data.team.members.find((member) => member.id === data.team.currentMemberId);
    const authorName = currentMember?.name || data.team.currentMemberName || user.name; const authorId = currentMember?.id || data.team.currentMemberId;
    if (!authorId) return toast('질문 작성자를 확인할 수 없습니다. 담당 교사에게 팀 배정을 요청해 주세요.');
    const attachments = [...pendingFiles];
    const saveIndicator = $('.save-indicator');
    if (saveIndicator) saveIndicator.textContent = '전송 중…';
    const localMessage = { id: crypto.randomUUID(), role: 'user', authorName, content: content || '연구 자료를 검토해 주세요.', createdAt: new Date().toISOString(), attachments: attachments.map((item) => ({ filename: item.filename })) };
    conversation.insertAdjacentHTML('beforeend', messageHtml(localMessage)); input.value = ''; pendingFiles = []; renderPendingFiles(); $('#charCount').textContent = '0 / 6000'; send.disabled = true;
  const loading = { id: 'loading', role: 'assistant', content: '팀 연구 맥락과 질문을 확인하고 있어요…', createdAt: new Date().toISOString() }; conversation.insertAdjacentHTML('beforeend', messageHtml(loading)); conversation.scrollTop = conversation.scrollHeight;
    try {
      const response = await api('/api/student/chat', { method: 'POST', body: JSON.stringify({ content: localMessage.content, authorId, conversationId: chatThreadId, attachments, ...(scienceFairConsent ? { scienceFairConsent } : {}), ...(scienceFairSelectedTitle ? { scienceFairSelectedTitle } : {}) }) });
      $('[data-message-id="loading"]')?.remove();
  const userMsg = { ...localMessage, id: response.userMessageId, conversationId: chatThreadId, authorId, attachments: response.attachments, quotaStage: response.quotaStage || response.stage?.current, stageKeys: [response.quotaStage || response.stage?.current].filter(Boolean), stage: { current: response.stage.current }, contextGate: Boolean(response.contextGate), isFollowup: Boolean(response.isFollowup) };
       const assistantMsg = { id: response.messageId, role: 'assistant', authorName: '탐구결 AI 멘토', authorId: 'mentor-coach', replyToMessageId: response.userMessageId, content: response.answer, sources: response.sources || [], understandingLevel: response.understandingLevel, coachingStep: response.coachingStep, contextGate: Boolean(response.contextGate), scienceFairOptions: response.scienceFairOptions || '', scienceFairReferences: response.scienceFairReferences || [], createdAt: new Date().toISOString() };
      $('[data-message-id="' + localMessage.id + '"]')?.remove(); appendStudentTeamMessage(userMsg); appendStudentTeamMessage(assistantMsg);
      if (saveIndicator) saveIndicator.textContent = '대화 저장됨';
      data.team.stage = response.stage; data.team.stageHistory = response.stageHistory;
      const stageCard = $('#viewRoot').querySelector('.student-stage-card');
      if (stageCard) stageCard.outerHTML = renderStageTrack(response.stage);
      bindStudentStageJumps();
      refreshStudentStageQuotaLabels();
    } catch (error) {
      $('[data-message-id="loading"]')?.remove();
      if (saveIndicator) saveIndicator.textContent = '입력 내용을 보존했어요';
      if ([400, 403, 409, 429, 503].includes(error.status)) {
        $('[data-message-id="' + localMessage.id + '"]')?.remove();
        input.value = content; pendingFiles = attachments; renderPendingFiles(); $('#charCount').textContent = `${input.value.length} / 6000`;
        if (scienceFairConsent) input.dataset.scienceFairConsent = scienceFairConsent;
        if (scienceFairSelectedTitle) input.dataset.scienceFairSelectedTitle = scienceFairSelectedTitle;
        toast(error.message);
        if (error.status === 403 && error.message.includes('승인')) { await refreshData(); renderView('mentor'); }
        return;
      }
      $(`[data-message-id="${CSS.escape(localMessage.id)}"]`, conversation)?.remove();
      if (!input.value.trim()) input.value = content;
      if (scienceFairConsent) input.dataset.scienceFairConsent = scienceFairConsent;
      if (scienceFairSelectedTitle) input.dataset.scienceFairSelectedTitle = scienceFairSelectedTitle;
      pendingFiles = attachments;
      renderPendingFiles();
      $('#charCount').textContent = `${input.value.length} / 6000`;
      if (saveIndicator) saveIndicator.textContent = '전송을 확인해 주세요';
      const errorMessage = { id: crypto.randomUUID(), role: 'assistant', authorName: '탐구결 멘토', content: error.message, createdAt: new Date().toISOString() }; conversation.insertAdjacentHTML('beforeend', messageHtml(errorMessage));
      if (error.message.includes('승인')) { await refreshData(); renderView('mentor'); }
    } finally { send.disabled = false; conversation.scrollTop = conversation.scrollHeight; input.focus(); }
  });
  input.addEventListener('input', () => { $('#charCount').textContent = `${input.value.length} / 6000`; input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 180)}px`; });
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); form.requestSubmit(); } });
}

function renderPendingFiles() {
  const target = $('#attachedFiles'); if (!target) return;
  target.innerHTML = pendingFiles.map((file, index) => `<span class="pending-file">📎 ${esc(file.filename)} <button type="button" data-remove-file="${index}" aria-label="첨부 취소">×</button></span>`).join('');
  $$('[data-remove-file]').forEach((button) => button.addEventListener('click', () => { pendingFiles.splice(Number(button.dataset.removeFile), 1); renderPendingFiles(); }));
}

const forgotPasswordLink = $('.forgot-password-link');
if (forgotPasswordLink) {
  forgotPasswordLink.id = 'forgotPasswordAction';
  forgotPasswordLink.href = '#reset-password';
  if (supabaseAppMode) forgotPasswordLink.textContent = '비밀번호를 잊으셨나요? 이메일로 재설정';
}
$('#loginForm').addEventListener('submit', (event) => { event.preventDefault(); login($('#emailInput').value, $('#passwordInput').value, 'teacher'); });
$('#forgotPasswordAction')?.addEventListener('click', async (event) => {
  event.preventDefault();
  const emailInput = $('#emailInput');
  const email = String(emailInput?.value || '').trim().toLowerCase();
  $('#loginError').textContent = '';
  if (!email) {
    $('#loginError').textContent = '비밀번호를 재설정할 이메일을 먼저 입력해 주세요.';
    emailInput?.focus();
    return;
  }
  const button = event.currentTarget;
  button.setAttribute('aria-disabled', 'true');
  try {
    if (supabaseAppMode) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/` });
      if (error) throw error;
      $('#loginError').textContent = '해당 이메일 계정이 있다면 비밀번호 재설정 안내를 보냈습니다. 받은 편지함을 확인해 주세요.';
    } else {
      $('#loginError').textContent = 'Supabase 연결 모드에서 이메일을 입력한 뒤 다시 시도해 주세요.';
    }
  } catch (error) {
    $('#loginError').textContent = error.message || '재설정 이메일을 보내지 못했습니다.';
  } finally {
    button.removeAttribute('aria-disabled');
  }
});
$$('.demo-account').forEach((button) => button.addEventListener('click', () => { login('teacher@research.local', 'teach2026'); }));
const authPanelMode = (mode, { updateHistory = true, focus = false } = {}) => {
  if (!['teacher', 'signup'].includes(mode)) return;
  const panel = $(`[data-auth-panel="${mode}"]`);
  if (!panel) return;
  $$('[data-auth-mode]').forEach((item) => {
    const active = item.dataset.authMode === mode;
    item.classList.toggle('active', active);
    item.setAttribute('aria-expanded', String(active));
  });
  $$('[data-auth-panel]').forEach((item) => {
    const active = item.dataset.authPanel === mode;
    if (active) {
      item.hidden = false;
      item.classList.remove('auth-panel-enter');
      requestAnimationFrame(() => item.classList.add('auth-panel-enter'));
    } else {
      item.classList.remove('auth-panel-enter');
      item.hidden = true;
    }
  });
  if (updateHistory) history.pushState({ authMode: mode }, '', `#teacher-${mode === 'signup' ? 'signup' : 'login'}`);
  requestAnimationFrame(() => {
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (focus) (mode === 'signup' ? $('#signupName') : $('#emailInput'))?.focus({ preventScroll: true });
  });
};

const teacherLoginPanel = $('[data-auth-panel="teacher"]');
const teacherSignupPanel = $('[data-auth-panel="signup"]');
if (teacherLoginPanel && !teacherLoginPanel.id) teacherLoginPanel.id = 'teacherLoginPanel';
if (teacherSignupPanel && !teacherSignupPanel.id) teacherSignupPanel.id = 'teacherSignupPanel';
const legacyAdminLink = $('.landing-auth-tabs a[href="/admin"]');
if (legacyAdminLink && supabaseAppMode) {
  legacyAdminLink.href = '#teacher-login';
  legacyAdminLink.textContent = '관리자·교사 로그인';
  legacyAdminLink.addEventListener('click', (event) => {
    event.preventDefault();
    $('#loginError').textContent = '';
    authPanelMode('teacher', { focus: true });
  });
  const loginForm = $('#loginForm');
  if (loginForm && !$('#supabaseLoginHelp')) {
    const note = document.createElement('p');
    note.id = 'supabaseLoginHelp';
    note.className = 'signup-approval-note';
    note.textContent = '플랫폼 관리자 계정도 같은 Supabase 이메일과 비밀번호로 교사 작업공간에 들어갈 수 있어요. 로그인 후 왼쪽 “플랫폼 관리자” 메뉴를 누르면 승인 화면으로 돌아갑니다. 이전 관리자 페이지에서 발급한 임시 비밀번호는 Supabase 비밀번호와 다를 수 있어요.';
    loginForm.insertBefore(note, $('#loginError'));
  }
} else {
  legacyAdminLink?.remove();
}

$$('[data-auth-mode]').forEach((button) => button.addEventListener('click', () => {
  const mode = button.dataset.authMode;
  if (mode === 'student') { scrollToStudentEntry(true); return; }
  $('#loginError').textContent = ''; $('#signupError').textContent = ''; $('#signupSuccess').textContent = '';
  authPanelMode(mode, { focus: true });
}));

function scrollToStudentEntry(updateHistory = false) {
  if ($('#loginScreen')?.hidden) { window.location.href = '/#studentEntryCard'; return; }
  const target = $('#studentEntryCard');
  if (!target) return;
  if (updateHistory) history.pushState({ anchor: 'studentEntryCard' }, '', '/#studentEntryCard');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => $('#roomCodeInput')?.focus({ preventScroll: true }), 380);
}

$$('[data-student-jump]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); scrollToStudentEntry(true); }));

let landingInfoDialog = null;
let landingInfoReturnFocus = null;
let landingInfoHistoryHash = '';
let landingInfoCurrentSection = '';
function mountLandingInfoDialog() {
  const sourceSections = [$('#platformIntro'), $('#guide')].filter(Boolean);
  if (!sourceSections.length) return;
  const platformSection = $('#platformIntro');
  const guideSection = $('#guide');
  if (platformSection) $('.landing-section-kicker', platformSection).textContent = '탐구결 소개';
  if (guideSection) {
    $('.landing-section-kicker', guideSection).textContent = '이용 방법';
    $('.student-guide', guideSection).textContent = '학생용';
    $('.teacher-guide', guideSection).textContent = '교사용';
  }
  const overlay = document.createElement('div');
  overlay.id = 'landingInfoDialog'; overlay.className = 'landing-info-dialog'; overlay.hidden = true;
  overlay.innerHTML = '<div class="landing-info-dialog-backdrop" data-close-landing-info></div><section class="landing-info-dialog-panel" role="dialog" aria-modal="true" aria-labelledby="landingInfoDialogTitle"><header><div><span class="landing-section-kicker">탐구결 안내</span><h2 id="landingInfoDialogTitle"></h2></div><button type="button" class="landing-info-dialog-close" aria-label="닫기" data-close-landing-info>×</button></header><div class="landing-info-dialog-content"></div></section>';
  document.body.append(overlay);
  for (const section of sourceSections) $('.landing-info-dialog-content', overlay).append(section);
  landingInfoDialog = overlay;
  $$('button[data-close-landing-info]', overlay).forEach((button) => button.addEventListener('click', () => closeLandingInfoDialog(true)));
  overlay.addEventListener('click', (event) => { if (event.target.classList.contains('landing-info-dialog-backdrop')) closeLandingInfoDialog(true); });
  if (location.hash === '#platformIntro' || location.hash === '#guide') requestAnimationFrame(() => openLandingInfoDialog(location.hash.slice(1), null, { fromHistory: true }));
  document.addEventListener('keydown', (event) => {
    if (!landingInfoDialog || landingInfoDialog.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeLandingInfoDialog(true); return; }
    if (event.key !== 'Tab') return;
    const focusable = $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])', landingInfoDialog).filter((item) => item.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0]; const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  $$('a[href="#platformIntro"],a[href="#guide"]', document).forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    openLandingInfoDialog(link.hash.slice(1), link);
  }));
}

function openLandingInfoDialog(sectionId, trigger = document.activeElement, { fromHistory = false } = {}) {
  if (!landingInfoDialog) return;
  if (!landingInfoDialog.hidden && landingInfoCurrentSection === sectionId) return;
  const section = $(`#${CSS.escape(sectionId)}`, landingInfoDialog);
  if (!section) return;
  landingInfoReturnFocus = trigger instanceof HTMLElement ? trigger : null;
  const titles = { platformIntro: '플랫폼 소개', guide: '이용 가이드' };
  $('#landingInfoDialogTitle', landingInfoDialog).textContent = titles[sectionId] || '탐구결 안내';
  $$('.landing-platform-section,.landing-guide-section', landingInfoDialog).forEach((item) => { item.hidden = item !== section; });
  landingInfoDialog.hidden = false;
  document.body.classList.add('landing-info-open');
  landingInfoCurrentSection = sectionId;
  landingInfoHistoryHash = `#${sectionId}`;
  if (!fromHistory && location.hash !== landingInfoHistoryHash) history.pushState({ landingInfo: sectionId }, '', landingInfoHistoryHash);
  requestAnimationFrame(() => $('[data-close-landing-info].landing-info-dialog-close', landingInfoDialog)?.focus());
}

function closeLandingInfoDialog(useHistory = false) {
  if (!landingInfoDialog || landingInfoDialog.hidden) return;
  landingInfoDialog.hidden = true;
  document.body.classList.remove('landing-info-open');
  landingInfoCurrentSection = '';
  const returnFocus = landingInfoReturnFocus;
  landingInfoReturnFocus = null;
  const shouldPop = useHistory && landingInfoHistoryHash && location.hash === landingInfoHistoryHash;
  landingInfoHistoryHash = '';
  returnFocus?.focus?.({ preventScroll: true });
  if (shouldPop) history.back();
}

mountLandingInfoDialog();
window.addEventListener('popstate', () => {
  if (landingInfoDialog && !landingInfoDialog.hidden) closeLandingInfoDialog(false);
  if (location.hash === '#platformIntro' || location.hash === '#guide') openLandingInfoDialog(location.hash.slice(1), null, { fromHistory: true });
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#platformIntro' || location.hash === '#guide') openLandingInfoDialog(location.hash.slice(1), null, { fromHistory: true });
  else if (landingInfoDialog && !landingInfoDialog.hidden) closeLandingInfoDialog(false);
});

const loginFormButton = $('#loginSubmit');
if (loginFormButton && !$('.admin-login-inline', loginFormButton.parentElement)) {
  const adminLink = document.createElement('a');
  adminLink.className = 'admin-login-inline';
  adminLink.href = supabaseAppMode ? '/admin.html?cloud=1' : '/admin';
  adminLink.textContent = supabaseAppMode ? '플랫폼 관리자 로그인' : '관리자이신가요? 관리자 로그인';
  loginFormButton.after(adminLink);
}
const legacyForgotPasswordLink = $('.forgot-password-link');
if (legacyForgotPasswordLink) {
  if (supabaseAppMode) {
    legacyForgotPasswordLink.id = 'forgotPasswordAction';
    legacyForgotPasswordLink.href = '#reset-password';
    legacyForgotPasswordLink.textContent = '비밀번호를 잊으셨나요? 이메일로 재설정';
  } else {
    legacyForgotPasswordLink.removeAttribute('href');
    legacyForgotPasswordLink.textContent = '비밀번호를 잊으셨나요? 소속 관리자에게 초기화를 요청해 주세요.';
  }
}

const modeFromHash = () => {
  if (location.hash === '#teacher-login') authPanelMode('teacher', { updateHistory: false });
  else if (location.hash === '#teacher-signup') authPanelMode('signup', { updateHistory: false });
  else if (location.hash === '#studentEntryCard') scrollToStudentEntry(false);
  else {
    $$('[data-auth-panel]').forEach((panel) => { panel.hidden = true; panel.classList.remove('auth-panel-enter'); });
    $$('[data-auth-mode]').forEach((button) => { button.classList.remove('active'); button.setAttribute('aria-expanded', 'false'); });
  }
};
window.addEventListener('hashchange', modeFromHash);
window.addEventListener('popstate', modeFromHash);
if (location.hash === '#teacher-login' || location.hash === '#teacher-signup') modeFromHash();
else if (location.hash === '#studentEntryCard') requestAnimationFrame(() => scrollToStudentEntry(false));

const landingScreen = $('#loginScreen');
if (landingScreen && 'IntersectionObserver' in window) {
  const revealables = $$('.landing-feature-card,.landing-guide-panel', landingScreen);
  const revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
  revealables.forEach((element) => revealObserver.observe(element));
  requestAnimationFrame(() => landingScreen.classList.add('reveal-ready'));
}
let landingScrollTick = false;
window.addEventListener('scroll', () => {
  if (landingScrollTick) return;
  landingScrollTick = true;
  requestAnimationFrame(() => { landingScreen?.classList.toggle('is-scrolled', window.scrollY > 12); landingScrollTick = false; });
}, { passive: true });
$('#teacherSignupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const password = String(form.get('password') || '');
  $('#signupError').textContent = ''; $('#signupSuccess').textContent = '';
  if (password !== String(form.get('passwordConfirm') || '')) { $('#signupError').textContent = '비밀번호가 서로 일치하지 않습니다.'; return; }
  const submit = $('#signupSubmit'); submit.disabled = true;
  try {
    const result = await api('/api/auth/teacher-signup', { method: 'POST', body: JSON.stringify({ name: form.get('name'), schoolName: form.get('schoolName'), email: form.get('email'), password }) });
    $('#signupSuccess').textContent = result.message;
    event.currentTarget.reset();
  } catch (error) { $('#signupError').textContent = error.message; }
  finally { submit.disabled = false; }
});
$('#forcePasswordForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = $('#newTeacherPassword').value;
  $('#forcePasswordError').textContent = '';
  if (password !== $('#confirmTeacherPassword').value) { $('#forcePasswordError').textContent = '비밀번호가 서로 일치하지 않습니다.'; return; }
  try {
    if (supabaseAppMode) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      $('#forcePasswordScreen').hidden = true;
      $('#loginScreen').hidden = false;
      $('#loginError').textContent = '비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요.';
      $('#emailInput').focus();
      return;
    }
    const result = await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ password }) }); user = result.user; await refreshData(); openApp(); toast('비밀번호를 변경했습니다.');
  }
  catch (error) { $('#forcePasswordError').textContent = error.message; }
});
$('#roomPreviewForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('#roomLoginError').textContent = ''; $('#roomPreviewSummary').textContent = '';
  const code = $('#roomCodeInput').value.trim().toUpperCase();
  try {
    const result = await api('/api/auth/student/room-preview', { method: 'POST', body: JSON.stringify({ code }) });
    studentRoomCode = code; studentRoomOptions = result;
    $('#roomMemberSelect').innerHTML = result.members.map((member) => `<option value="${esc(member.id)}">${esc(member.name)}${member.studentNumber ? ` · ${esc(member.studentNumber)}` : ''}</option>`).join('');
    $('#roomPreviewSummary').textContent = `${result.team.projectName} · ${result.team.className} · ${result.team.name}`;
    $('#roomLoginForm').hidden = false;
  } catch (error) { $('#roomLoginError').textContent = error.message; $('#roomLoginForm').hidden = true; }
});
$('#roomCodeInput').addEventListener('input', () => { $('#roomLoginForm').hidden = true; $('#roomLoginError').textContent = ''; $('#roomPreviewSummary').textContent = ''; });
$('#roomLoginForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('#roomLoginError').textContent = '';
  try {
    const { user: enteredUser } = await api('/api/auth/student/room-login', { method: 'POST', body: JSON.stringify({ code: studentRoomCode, memberId: $('#roomMemberSelect').value }) });
    user = enteredUser; await refreshData(); openApp();
  } catch (error) { $('#roomLoginError').textContent = error.message; }
});
$('#studentDemoStart')?.addEventListener('click', async () => {
  const picker = $('#studentDemoPicker');
  const button = $('#studentDemoStart');
  if (!picker || !button) return;
  if (!picker.hidden) { picker.hidden = true; return; }
  button.disabled = true;
  $('#roomLoginError').textContent = '';
  try {
    const { teams } = await api('/api/auth/student/demo-teams');
    if (!teams?.length) throw new Error('선택할 수 있는 학생 시연팀이 없습니다.');
    picker.innerHTML = `<label class="student-demo-select-label" for="studentDemoTeamSelect">체험할 연구팀 선택</label><select id="studentDemoTeamSelect" class="student-demo-team-select">${teams.map((team) => `<option value="${esc(team.id)}">${esc(team.projectName)} · ${esc(team.name)} · ${esc(team.field || team.className)}</option>`).join('')}</select><label class="student-demo-select-label" for="studentDemoMemberSelect">체험할 학생 선택</label><select id="studentDemoMemberSelect" class="student-demo-member-select"></select><p class="student-demo-topic" id="studentDemoTopic"></p><button type="button" id="studentDemoEnter" class="landing-student-submit">이 팀으로 체험하기 <span aria-hidden="true">→</span></button><small class="student-demo-note">예시 학생 계정으로 체험합니다. 대화와 자료는 예시 계정에 저장되어 교사 성장 분석에서 확인할 수 있습니다.</small>`;
    picker.hidden = false;
    const teamSelect = $('#studentDemoTeamSelect', picker);
    const memberSelect = $('#studentDemoMemberSelect', picker);
    const topic = $('#studentDemoTopic', picker);
    const fillMembers = () => {
      const team = teams.find((item) => item.id === teamSelect.value);
      memberSelect.innerHTML = (team?.members || []).map((member) => `<option value="${esc(member.id)}">${esc(member.name)}${member.studentNumber ? ` · ${esc(member.studentNumber)}` : ''}</option>`).join('');
      topic.textContent = team ? `${team.className} · ${team.field || '분야 미정'} · ${team.topic && team.topic !== '미정' ? team.topic : '주제 미정'}` : '';
    };
    teamSelect.addEventListener('change', fillMembers);
    fillMembers();
    $('#studentDemoEnter', picker).addEventListener('click', async (event) => {
      const enter = event.currentTarget;
      enter.disabled = true;
      try {
        const { user: demoUser } = await api('/api/auth/student/demo-login', { method: 'POST', body: JSON.stringify({ teamId: teamSelect.value, memberId: memberSelect.value }) });
        user = demoUser;
        dashboardStudentRoster = null;
        await refreshData();
        openApp();
      } catch (error) {
        $('#roomLoginError').textContent = error.message;
        enter.disabled = false;
      }
    });
  } catch (error) {
    $('#roomLoginError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
async function logout() { try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); signOutLocal(); } catch (error) { toast(error.message); } }
$('#profileButton').addEventListener('click', logout);
$('#topProfileButton').addEventListener('click', logout);
$('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

async function start() {
  if (supabaseConfigured) {
    const status = await checkSupabaseConnection();
    supabaseConnectionReady = status.connected;
    const connection = $('#connectionLabel');
    const indicator = $('#connectionLight');
    if (connection && status.connected) connection.textContent = 'Supabase 연결됨';
    if (indicator) indicator.classList.toggle('online', status.connected);
    document.documentElement.dataset.supabaseConfigured = 'true';
  } else {
    document.documentElement.dataset.supabaseConfigured = 'false';
  }
  if (supabaseAppMode && new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery') {
    $('#loginScreen').hidden = true;
    $('#forcePasswordScreen').hidden = false;
    $('#forcePasswordTitle').textContent = '새 비밀번호를 설정해 주세요.';
    $('#forcePasswordScreen .force-password-card>p').textContent = '이메일로 받은 재설정 링크가 확인되었습니다. 이 계정에서 사용할 새 비밀번호를 입력해 주세요.';
    $('#newTeacherPassword')?.focus();
    return;
  }
  try {
    const config = await api('/api/auth/config');
    if (!config.demoAuthEnabled) { $('.demo-divider').hidden = true; $('.demo-account-grid').hidden = true; $('.demo-notice').hidden = true; $('.student-demo-entry')?.setAttribute('hidden', ''); }
  } catch {}
  try {
    const { user: existingUser } = await api('/api/auth/me');
    if (existingUser?.role === 'admin') {
      // Keep the public landing page as the default route, even for an authenticated admin.
      // The platform-admin screen is opened only from its explicit link/menu.
      user = null;
      $('#loginScreen').hidden = false;
      $('#appShell').hidden = true;
    }
    else if (existingUser?.role === 'teacher' && existingUser.mustChangePassword) { user = existingUser; $('#loginScreen').hidden = true; $('#forcePasswordScreen').hidden = false; }
    else if (existingUser) { user = existingUser; await refreshData(); openApp(); }
    else signOutLocal();
  } catch { signOutLocal(); }
}

start();
