const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const formatDate = (value) => value ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '기록 없음';
let adminData = null;
let activeTab = 'pending';
let activeView = 'home';
let signedInAdmin = null;
let actionBusy = false;

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, { credentials: 'same-origin', ...options, headers: { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...options.headers } });
  } catch {
    throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || (response.status >= 500 ? '서버에서 요청을 처리하지 못했습니다.' : '요청을 처리하지 못했습니다.'));
  return payload;
}

function showLogin(message = '') {
  const loginPanel = $('#adminLoginPanel'); const dashboard = $('#adminDashboard'); const error = $('#adminLoginError');
  if (loginPanel) loginPanel.hidden = false;
  if (dashboard) dashboard.hidden = true;
  if (error) error.textContent = message;
}

function setView(view) {
  const valid = ['home', 'teachers', 'projects', 'platform', 'settings'];
  activeView = valid.includes(view) ? view : 'home';
  $$('.admin-view').forEach((panel) => panel.classList.toggle('active', panel.id === `adminView${activeView[0].toUpperCase()}${activeView.slice(1)}`));
  $$('[data-admin-view]').forEach((button) => button.classList.toggle('active', button.dataset.adminView === activeView));
  const titles = { home: ['대시보드', '실제 저장된 계정과 연구 활동 현황입니다.'], teachers: ['교사 계정 관리', '가입 승인, 접근 상태와 담당 프로젝트를 관리합니다.'], projects: ['강좌 및 프로젝트', '소유권을 변경하지 않고 실제 운영 현황을 확인합니다.'], platform: ['플랫폼 현황', '연구팀, 참여 학생과 진행 단계를 확인합니다.'], settings: ['관리자 설정', '최초 관리자 상태와 추가 관리자 계정을 관리합니다.'] };
  if ($('#adminPageTitle')) $('#adminPageTitle').textContent = titles[activeView][0];
  if ($('#adminPageSubtitle')) $('#adminPageSubtitle').textContent = titles[activeView][1];
  history.replaceState(null, '', `${location.pathname}#${activeView}`);
}

function statusLabel(status, disabled) {
  if (disabled) return ['비활성', 'disabled'];
  if (status === 'approved') return ['승인 완료', 'approved'];
  if (status === 'rejected') return ['승인 거절', 'rejected'];
  return ['승인 대기', 'pending'];
}

function renderTeacherTable() {
  const rows = adminData?.teachers?.[activeTab] || [];
  const query = ($('#teacherSearch')?.value || '').trim().toLocaleLowerCase('ko-KR');
  const visible = rows.filter((teacher) => `${teacher.name} ${teacher.schoolName} ${teacher.email} ${(teacher.projects || []).map((item) => item.name).join(' ')}`.toLocaleLowerCase('ko-KR').includes(query));
  const target = $('#adminTeacherRows'); if (!target) return;
  target.innerHTML = visible.map((teacher) => {
    const [label, state] = statusLabel(teacher.approvalStatus, teacher.disabled);
    const projectNames = (teacher.projects || []).map((project) => project.name).join(', ') || '담당 프로젝트 없음';
    const actions = [];
    if (teacher.approvalStatus !== 'approved' && activeTab !== 'rejected') actions.push(`<button type="button" class="admin-approve" data-action="approve" data-id="${esc(teacher.id)}">승인</button>`);
    if (teacher.approvalStatus !== 'rejected' && activeTab !== 'approved') actions.push(`<button type="button" class="admin-reject" data-action="reject" data-id="${esc(teacher.id)}">거절</button>`);
    if (teacher.approvalStatus === 'approved') actions.push(`<button type="button" class="admin-reset" data-action="reset-password" data-id="${esc(teacher.id)}">임시 비밀번호</button><button type="button" class="admin-toggle ${teacher.disabled ? 'is-disabled' : ''}" data-action="${teacher.disabled ? 'activate' : 'deactivate'}" data-id="${esc(teacher.id)}">${teacher.disabled ? '활성화' : '비활성화'}</button>`);
    if (teacher.approvalStatus === 'rejected') actions.push(`<button type="button" class="admin-approve" data-action="approve" data-id="${esc(teacher.id)}">다시 승인</button>`);
    return `<tr><td><strong>${esc(teacher.name)}</strong><small>${esc(teacher.schoolName || '학교 미입력')}</small></td><td>${esc(teacher.email)}</td><td>${esc(formatDate(teacher.requestedAt))}</td><td class="admin-project-cell">${esc(projectNames)}</td><td><span class="admin-state ${state}">${label}</span></td><td><div class="admin-row-actions">${actions.join('')}</div></td></tr>`;
  }).join('');
  if ($('#adminEmpty')) $('#adminEmpty').hidden = visible.length > 0;
  $$('.admin-row-actions button').forEach((button) => button.addEventListener('click', () => manageTeacher(button)));
  const counts = { pendingCount: adminData?.teachers?.pending?.length || 0, approvedCount: adminData?.teachers?.approved?.length || 0, rejectedCount: adminData?.teachers?.rejected?.length || 0 };
  for (const [id, count] of Object.entries(counts)) if ($(`#${id}`)) $(`#${id}`).textContent = String(count);
  if ($('#sidebarPendingCount')) $('#sidebarPendingCount').textContent = String(counts.pendingCount);
}

function renderHome() {
  const counts = adminData?.overview?.counts || {};
  const cards = [
    ['전체 교사', counts.teachers, '가입 신청 계정'], ['승인 대기', counts.pendingTeachers, '확인이 필요한 신청'],
    ['승인 완료', counts.approvedTeachers, '접근 허용 계정'], ['강좌·프로젝트', counts.projects, '시연 데이터 제외'],
    ['학급', counts.classes, '개설 학급'], ['연구팀', counts.teams, '운영 중 팀'], ['학생', counts.students, '등록 학생·팀원']
  ];
  if ($('#adminStats')) $('#adminStats').innerHTML = cards.map(([label, value, note], index) => `<article class="admin-stat-card ${index === 1 && Number(value) > 0 ? 'attention' : ''}"><span>${esc(label)}</span><strong>${Number(value || 0).toLocaleString('ko-KR')}</strong><small>${esc(note)}</small></article>`).join('');
  const recentTeachers = adminData?.overview?.recentTeachers || [];
  if ($('#recentTeachers')) $('#recentTeachers').innerHTML = recentTeachers.length ? recentTeachers.map((teacher) => `<article class="admin-recent-item"><span class="admin-recent-mark ${esc(teacher.approvalStatus)}"></span><div><strong>${esc(teacher.name)} · ${esc(teacher.schoolName || '학교 미입력')}</strong><small>${esc(teacher.email)} · ${esc(formatDate(teacher.requestedAt))}</small></div><span class="admin-state ${teacher.approvalStatus === 'approved' ? 'approved' : teacher.approvalStatus === 'rejected' ? 'rejected' : 'pending'}">${teacher.approvalStatus === 'approved' ? '승인' : teacher.approvalStatus === 'rejected' ? '거절' : '대기'}</span></article>`).join('') : '<p class="admin-empty-inline">최근 교사 가입 신청이 없습니다.</p>';
  const activity = adminData?.overview?.recentActivity || [];
  if ($('#recentActivity')) $('#recentActivity').innerHTML = activity.length ? activity.map((item) => `<article class="admin-recent-item"><span class="admin-activity-dot"></span><div><strong>${esc(item.message)}</strong><small>${esc(item.projectName)} · ${esc(formatDate(item.createdAt))}</small></div></article>`).join('') : '<p class="admin-empty-inline">표시할 실제 활동 기록이 없습니다.</p>';
}

function renderProjects() {
  const projects = adminData?.projects?.projects || [];
  const query = ($('#projectSearch')?.value || '').trim().toLocaleLowerCase('ko-KR');
  const visible = projects.filter((project) => `${project.name} ${project.owner?.name || ''} ${project.owner?.email || ''} ${project.year} ${project.term}`.toLocaleLowerCase('ko-KR').includes(query));
  if ($('#adminProjectList')) $('#adminProjectList').innerHTML = visible.length ? visible.map((project) => `<details class="admin-project-card"><summary><span class="admin-project-type">${project.type === 'event' ? '프로젝트' : '강좌'}</span><span class="admin-project-title"><strong>${esc(project.name)}</strong><small>${esc(project.year)} ${esc(project.term)} · 담당 ${esc(project.owner?.name || '담당 교사 없음')} (${esc(project.owner?.email || '—')})</small></span><span class="admin-project-metric">${project.classCount}학급</span><span class="admin-project-metric">${project.teamCount}팀</span><span class="admin-project-metric">${project.studentCount}명</span><i>＋</i></summary><div class="admin-project-classes">${project.classes.map((classItem) => `<section><header><strong>${esc(classItem.name)}</strong><span>${classItem.studentCount}명 · ${classItem.teams.length}팀</span></header>${classItem.teams.length ? `<div class="admin-project-teams">${classItem.teams.map((team) => `<article><div><strong>${esc(team.name)}</strong><span>${esc(team.topic || '주제 미정')} · ${esc(team.researchType || '연구 유형 미정')}</span></div><span class="admin-stage-pill">${esc(team.progressStage)}</span><small>${team.members.map((member) => `${esc(member.name)}${member.studentNumber ? ` (${esc(member.studentNumber)})` : ''}`).join(' · ') || '학생 미배정'}</small></article>`).join('')}</div>` : '<p class="admin-empty-inline">등록된 연구팀이 없습니다.</p>'}</section>`).join('') || '<p class="admin-empty-inline">등록된 학급이 없습니다.</p>'}</div></details>`).join('') : '<p class="admin-empty-inline">검색 조건에 맞는 실제 프로젝트가 없습니다.</p>';
}

function renderPlatform() {
  const projects = adminData?.projects?.projects || [];
  const teams = projects.flatMap((project) => project.classes.flatMap((classItem) => classItem.teams.map((team) => ({ ...team, projectName: project.name }))));
  const query = ($('#platformSearch')?.value || '').trim().toLocaleLowerCase('ko-KR');
  const visible = teams.filter((team) => `${team.projectName} ${team.className} ${team.name} ${team.topic} ${team.progressStage} ${team.members.map((member) => member.name).join(' ')}`.toLocaleLowerCase('ko-KR').includes(query));
  if ($('#platformRows')) $('#platformRows').innerHTML = visible.map((team) => `<tr><td><strong>${esc(team.projectName)}</strong><small>${esc(team.className)}</small></td><td><strong>${esc(team.name)}</strong><small>${esc(team.topic || '주제 미정')}</small></td><td>${team.members.map((member) => `${esc(member.name)}${member.studentNumber ? ` · ${esc(member.studentNumber)}` : ''}`).join('<br>') || '미배정'}</td><td><span class="admin-stage-pill">${esc(team.progressStage)}</span><small>${esc(team.status === 'pending' ? '팀 승인 대기' : '운영 중')}</small></td><td>${team.memberCount}명</td><td>${esc(formatDate(team.lastActivity))}</td></tr>`).join('');
  if ($('#platformEmpty')) $('#platformEmpty').hidden = visible.length > 0;
}

function renderSettings() {
  const initial = adminData?.accounts?.initialAdmin || adminData?.overview?.initialAdmin || {};
  if ($('#initialAdminStatus')) $('#initialAdminStatus').innerHTML = `<div class="admin-init-row"><span>계정 이메일</span><strong>${esc(initial.email || '설정되지 않음')}</strong></div><div class="admin-init-row"><span>비밀번호 환경변수</span><strong class="${initial.configured ? 'good' : 'warning'}">${initial.configured ? '설정됨' : '설정 필요'}</strong></div><div class="admin-init-row"><span>계정 초기화</span><strong class="${initial.provisioned ? 'good' : 'warning'}">${initial.provisioned ? '완료' : '대기 중'}</strong></div><p class="admin-setting-help">최초 계정은 INITIAL_ADMIN_EMAIL과 INITIAL_ADMIN_PASSWORD로 서버 시작 시 1회 초기화됩니다. 비밀번호 원문은 표시하지 않습니다.</p>`;
  const accounts = adminData?.accounts?.accounts || [];
  if ($('#adminAccountList')) $('#adminAccountList').innerHTML = accounts.length ? accounts.map((account) => `<article class="admin-account-item"><span class="admin-avatar">${esc(account.name.slice(0, 1))}</span><div><strong>${esc(account.name)}${account.initial ? ' · 최초 관리자' : ''}</strong><small>${esc(account.email)} · ${esc(account.schoolName || '학교 미입력')}</small></div><span class="admin-state ${account.disabled ? 'disabled' : 'approved'}">${account.disabled ? '비활성' : account.mustChangePassword ? '비밀번호 변경 필요' : '관리자'}</span>${account.id !== signedInAdmin?.id ? `<button type="button" class="admin-account-toggle" data-admin-account-action="${account.disabled ? 'activate' : 'deactivate'}" data-id="${esc(account.id)}">${account.disabled ? '활성화' : '비활성화'}</button>` : '<small class="admin-self-label">현재 계정</small>'}</article>`).join('') : '<p class="admin-empty-inline">관리자 계정이 없습니다.</p>';
  $$('[data-admin-account-action]').forEach((button) => button.addEventListener('click', async () => {
    const account = accounts.find((item) => item.id === button.dataset.id);
    if (!account || !window.confirm(`${account.name} 관리자 계정을 ${button.dataset.adminAccountAction === 'deactivate' ? '비활성화' : '활성화'}할까요?`)) return;
    button.disabled = true;
    try { await request(`/api/admin/accounts/${encodeURIComponent(account.id)}/${button.dataset.adminAccountAction}`, { method: 'POST', body: '{}' }); await refreshAdmin(); setView('settings'); }
    catch (error) { if ($('#adminError')) $('#adminError').textContent = error.message; button.disabled = false; }
  }));
  const audit = adminData?.audit?.entries || [];
  if ($('#adminAuditList')) $('#adminAuditList').innerHTML = audit.length ? audit.slice(0, 20).map((item) => `<article class="admin-recent-item"><span class="admin-activity-dot"></span><div><strong>${esc(auditLabel(item.action))} · ${esc(item.detail?.email || item.targetId)}</strong><small>${esc(item.adminEmail)} · ${esc(formatDate(item.createdAt))}</small></div></article>`).join('') : '<p class="admin-empty-inline">관리자 변경 기록이 없습니다.</p>';
}

function auditLabel(action) {
  return ({ 'initial-admin-provisioned': '최초 관리자 초기화', 'initial-admin-password-synced': '최초 관리자 비밀번호 동기화', 'teacher-approved': '교사 승인', 'teacher-rejected': '교사 거절', 'teacher-password-reset': '교사 비밀번호 재설정', 'teacher-activated': '교사 활성화', 'teacher-deactivated': '교사 비활성화', 'admin-created': '관리자 계정 생성', 'admin-activated': '관리자 활성화', 'admin-deactivated': '관리자 비활성화' })[action] || action || '관리자 작업';
}

function renderAdmin() {
  renderHome(); renderTeacherTable(); renderProjects(); renderPlatform(); renderSettings();
}

async function refreshAdmin() {
  const [overview, teachers, projects, accounts, audit] = await Promise.all([
    request('/api/admin/overview'), request('/api/admin/teachers'), request('/api/admin/projects'), request('/api/admin/accounts'), request('/api/admin/audit')
  ]);
  adminData = { overview, teachers, projects, accounts, audit };
  const loginPanel = $('#adminLoginPanel'); const dashboard = $('#adminDashboard');
  if (!dashboard) throw new Error('관리자 대시보드 화면을 찾을 수 없습니다.');
  if (loginPanel) loginPanel.hidden = true;
  dashboard.hidden = false;
  if ($('#adminIdentityName')) $('#adminIdentityName').textContent = overview.admin?.name || signedInAdmin?.name || '관리자';
  if ($('#adminIdentityEmail')) $('#adminIdentityEmail').textContent = overview.admin?.email || signedInAdmin?.email || '';
  if ($('#adminAvatar')) $('#adminAvatar').textContent = (overview.admin?.name || '관').slice(0, 1);
  renderAdmin(); setView(activeView);
}

async function manageTeacher(button) {
  if (actionBusy) return;
  const action = button.dataset.action;
  const teacher = [...(adminData?.teachers?.pending || []), ...(adminData?.teachers?.approved || []), ...(adminData?.teachers?.rejected || [])].find((item) => item.id === button.dataset.id);
  if (!teacher) return;
  if (['reject', 'deactivate'].includes(action) && !window.confirm(`${teacher.name} (${teacher.email}) 계정을 ${({ reject: '거절', deactivate: '비활성화' })[action]}할까요?`)) return;
  actionBusy = true; button.disabled = true;
  const originalLabel = button.textContent;
  button.textContent = action === 'approve' ? '승인 중…' : action === 'reject' ? '거절 중…' : action === 'reset-password' ? '발급 중…' : '처리 중…';
  if ($('#adminError')) $('#adminError').textContent = '';
  const resetPanel = $('#adminResetResult'); if (resetPanel) resetPanel.hidden = true;
  try {
    const result = await request(`/api/admin/teachers/${encodeURIComponent(teacher.id)}/${action}`, { method: 'POST', body: '{}' });
    if (action === 'reset-password') {
      if ($('#adminResetPassword')) $('#adminResetPassword').textContent = result.temporaryPassword;
      if (resetPanel) resetPanel.hidden = false;
    }
    await refreshAdmin();
    const successMessages = { approve: `${teacher.name} 교사를 승인했습니다.`, reject: `${teacher.name} 교사의 신청을 거절했습니다.`, activate: `${teacher.name} 교사 계정을 활성화했습니다.`, deactivate: `${teacher.name} 교사 계정을 비활성화했습니다.`, 'reset-password': `${teacher.name} 교사의 임시 비밀번호를 발급했습니다.` };
    if ($('#adminError')) $('#adminError').textContent = successMessages[action] || '변경 사항을 저장했습니다.';
    if (action === 'reset-password' && resetPanel) { resetPanel.hidden = false; resetPanel.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  } catch (error) {
    if ($('#adminError')) { $('#adminError').textContent = error.message; $('#adminError').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    button.title = originalLabel;
  }
  finally { actionBusy = false; if (button.isConnected) { button.disabled = false; button.textContent = originalLabel; } }
}

const adminLoginForm = $('#adminLoginForm');
if (adminLoginForm) adminLoginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorBox = $('#adminLoginError'); const button = $('#adminLoginSubmit', adminLoginForm);
  const emailInput = $('#adminEmail', adminLoginForm); const passwordInput = $('#adminPassword', adminLoginForm);
  if (!button || !emailInput || !passwordInput || !errorBox) { if (errorBox) errorBox.textContent = '관리자 로그인 화면을 불러오지 못했습니다. 새로고침해 주세요.'; return; }
  const email = emailInput.value.trim(); const password = passwordInput.value;
  if (!email || !emailInput.validity.valid || !password) { errorBox.textContent = '관리자 이메일과 비밀번호를 입력해 주세요.'; return; }
  errorBox.textContent = ''; button.disabled = true;
  try {
    const result = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password, portal: 'admin' }) });
    if (result.user?.role !== 'admin' || !result.user?.isAdmin) throw new Error('서버에서 관리자 권한을 확인하지 못했습니다.');
    signedInAdmin = result.user; activeView = 'home'; await refreshAdmin();
  } catch (error) { errorBox.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});

$$('[data-admin-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.adminView)));
$$('[data-go-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.goView)));
$$('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => {
  activeTab = button.dataset.adminTab; $$('[data-admin-tab]').forEach((item) => item.classList.toggle('active', item === button)); renderTeacherTable();
}));
$('#teacherSearch')?.addEventListener('input', renderTeacherTable);
$('#projectSearch')?.addEventListener('input', renderProjects);
$('#platformSearch')?.addEventListener('input', renderPlatform);
$$('[data-admin-refresh]').forEach((button) => button.addEventListener('click', async () => { button.disabled = true; try { await refreshAdmin(); } catch (error) { if ($('#adminError')) $('#adminError').textContent = error.message; } finally { button.disabled = false; } }));

$('#adminLogout')?.addEventListener('click', async () => {
  const button = $('#adminLogout'); if (button) button.disabled = true;
  try { await request('/api/auth/logout', { method: 'POST', body: '{}' }); } catch {}
  signedInAdmin = null; adminData = null; window.location.href = '/';
});

$('#copyResetPassword')?.addEventListener('click', async () => {
  const password = $('#adminResetPassword')?.textContent || '';
  try { await navigator.clipboard.writeText(password); $('#copyResetPassword').textContent = '복사됨'; }
  catch { if ($('#adminError')) $('#adminError').textContent = '자동 복사할 수 없습니다. 임시 비밀번호를 선택해 복사해 주세요.'; }
});

$('#createAdminForm')?.addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const button = $('button[type="submit"]', form); const errorBox = $('#createAdminError');
  if (!button || !errorBox) return;
  errorBox.textContent = ''; button.disabled = true;
  const fields = new FormData(form);
  try { await request('/api/admin/accounts', { method: 'POST', body: JSON.stringify({ name: fields.get('name'), email: fields.get('email'), schoolName: fields.get('schoolName'), password: fields.get('password') }) }); form.reset(); await refreshAdmin(); setView('settings'); }
  catch (error) { errorBox.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});

(async () => {
  try {
    const { user } = await request('/api/auth/me');
    if (user?.role === 'admin' && user.isAdmin) { signedInAdmin = user; await refreshAdmin(); setView(location.hash.slice(1) || 'home'); }
    else if (user) showLogin('현재 로그인한 계정은 관리자가 아닙니다. 관리자 계정으로 로그인해 주세요.');
    else {
      const config = await request('/api/auth/config');
      if ($('#adminBootstrapNote')) $('#adminBootstrapNote').textContent = config.initialAdminProvisioned ? '최초 관리자 계정이 초기화되었습니다. 설정된 관리자 이메일과 비밀번호로 로그인해 주세요.' : config.initialAdminConfigured ? '최초 관리자 계정 초기화가 대기 중입니다. 서버를 다시 시작해 주세요.' : '최초 관리자 설정이 필요합니다. 서버 관리자가 INITIAL_ADMIN_PASSWORD를 설정한 뒤 서버를 시작해야 합니다.';
    }
  } catch (error) { showLogin(error.message); }
})();
