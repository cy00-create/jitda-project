import { supabase } from './supabase.js';
import { supabaseApi } from './cloud-api.js';

const portal = document.querySelector('.admin-portal');
const style = document.createElement('style');
style.textContent = `
  .cloud-admin{min-height:100vh;background:#f3f7fb;color:#183454;font-family:inherit;padding:36px clamp(18px,5vw,72px)}
  .topic-review-confirm{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:14px;padding:14px;border:1px solid #edc6c1;border-radius:10px;background:#fff8f7;color:#77433e;font-size:13px}.topic-review-confirm[hidden]{display:none}.topic-review-confirm p{flex-basis:100%;margin:0;white-space:pre-line}.topic-review-confirm input{height:38px;max-width:180px;padding:0 10px;border:1px solid #e0c2be;border-radius:7px;font:inherit}.topic-review-confirm button{border:1px solid #d7e2ef;border-radius:8px;background:#fff;color:#2b4d70;padding:9px 12px;font:inherit;font-weight:700;cursor:pointer}.topic-review-confirm button:first-of-type{border-color:#e2a9a3;background:#a53d36;color:#fff}.topic-review-confirm button:disabled{opacity:.5;cursor:not-allowed}
  .platform-admin-login-card{max-width:560px;margin:32px auto}.platform-admin-login-form{display:grid;gap:14px;padding:22px}.platform-admin-login-form label{display:grid;gap:6px;color:#49627c;font-size:12px;font-weight:700}.platform-admin-login-form input{height:44px;padding:0 12px;border:1px solid #d7e2ef;border-radius:8px;background:#fff;color:#243f5d;font:inherit;font-size:14px}.platform-admin-login-form .cloud-admin-alert{margin:0}.platform-admin-login-form button{justify-self:start;min-width:110px}.platform-admin-login-card[hidden],.cloud-admin-title[hidden],.cloud-admin-summary[hidden],.cloud-admin-card[hidden],.cloud-admin-maintenance[hidden]{display:none!important}
  .cloud-admin *{box-sizing:border-box}.cloud-admin-head{max-width:1120px;margin:0 auto 30px;display:flex;align-items:center;justify-content:space-between;gap:20px}
  .cloud-admin-brand{display:flex;align-items:center;gap:12px;text-decoration:none;color:#183454}.cloud-admin-brand b{font-size:20px}.cloud-admin-brand small{display:block;margin-top:3px;color:#68809a;font-size:10px;letter-spacing:.12em}
  .cloud-admin-identity{display:flex;align-items:center;gap:12px;color:#3f5d7b;font-size:13px}.cloud-admin-identity button,.cloud-admin-action{border:1px solid #d7e2ef;border-radius:9px;background:#fff;color:#2b4d70;padding:9px 13px;font:inherit;font-weight:700;cursor:pointer}
  .cloud-admin-main{max-width:1120px;margin:auto}.cloud-admin-title{margin-bottom:22px}.cloud-admin-title span{font-size:10px;letter-spacing:.15em;color:#477bb4;font-weight:800}.cloud-admin-title h1{margin:8px 0;font-size:30px;color:#17395f}.cloud-admin-title p{margin:0;color:#67809a;font-size:14px}
  .cloud-admin-summary{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}.cloud-admin-pill{padding:10px 14px;border:1px solid #dbe6f1;border-radius:999px;background:#fff;color:#4c6580;font-size:12px}.cloud-admin-pill b{color:#1d4e7e;margin-right:5px}
  .cloud-admin-card{overflow:hidden;border:1px solid #dfe8f1;border-radius:16px;background:#fff;box-shadow:0 10px 34px #23486b0b}.cloud-admin-card-head{padding:19px 22px;border-bottom:1px solid #e9eff5;display:flex;align-items:center;justify-content:space-between;gap:15px}.cloud-admin-card-head h2{margin:0;font-size:17px}.cloud-admin-table-wrap{overflow:auto}.cloud-admin table{border-collapse:collapse;width:100%;min-width:700px}.cloud-admin th,.cloud-admin td{text-align:left;padding:14px 18px;border-bottom:1px solid #eef2f6;font-size:13px;vertical-align:middle}.cloud-admin th{font-size:10px;color:#71869b;letter-spacing:.08em}.cloud-admin td small{display:block;color:#7b8da0;margin-top:4px}.cloud-admin-state{display:inline-flex;padding:5px 9px;border-radius:999px;background:#fff5de;color:#8c6614;font-size:11px;font-weight:700}.cloud-admin-state.approved{background:#eaf8f0;color:#267148}.cloud-admin-state.rejected{background:#fff0f0;color:#a24a4a}.cloud-admin-actions{display:flex;gap:7px}.cloud-admin-action.approve{background:#ecf8f1;color:#267148;border-color:#cae9d5}.cloud-admin-action.reject{background:#fff4f3;color:#a24a4a;border-color:#f0d5d2}.cloud-admin-message{padding:35px;text-align:center;color:#7589a0;font-size:14px}.cloud-admin-alert{max-width:1120px;margin:0 auto 16px;padding:12px 15px;border-radius:10px;background:#fff4df;color:#825e18;font-size:13px}.cloud-admin-alert.error{background:#fff0ef;color:#a3473d}.cloud-admin-action:disabled{opacity:.6;cursor:wait}
  @media(max-width:620px){.cloud-admin{padding:22px 14px}.cloud-admin-head{align-items:flex-start}.cloud-admin-identity{font-size:11px;gap:7px}.cloud-admin-title h1{font-size:25px}.cloud-admin-card-head{padding:16px}.cloud-admin-table-wrap{overflow:visible}.cloud-admin table{min-width:0}.cloud-admin thead{display:none}.cloud-admin tbody,.cloud-admin tr,.cloud-admin td{display:block;width:100%}.cloud-admin tr{padding:12px 15px;border-bottom:1px solid #e8eef4}.cloud-admin td{padding:5px 0;border:0}.cloud-admin-actions{padding-top:8px}}
`;
document.head.append(style);

if (portal) portal.innerHTML = `<div class="cloud-admin"><header class="cloud-admin-head"><a class="cloud-admin-brand" href="/"><span style="font-size:30px">✦</span><span><b>탐구결</b><small>PLATFORM ADMIN</small></span></a><div class="cloud-admin-identity"><span id="platformAdminEmail"></span><button type="button" id="platformAdminLogout">로그아웃</button></div></header><main class="cloud-admin-main"><div class="cloud-admin-title"><span>PLATFORM OPERATIONS</span><h1>교사 가입 승인</h1><p>교사 가입 요청을 확인하고 플랫폼 이용을 승인하거나 거절합니다.</p></div><div id="platformAdminAlert" class="cloud-admin-alert" hidden></div><div class="cloud-admin-summary" id="platformAdminSummary"></div><section class="cloud-admin-card"><div class="cloud-admin-card-head"><h2>교사 계정 요청</h2><button type="button" class="cloud-admin-action" id="platformAdminRefresh">새로고침</button></div><div class="cloud-admin-table-wrap"><table><thead><tr><th>교사</th><th>이메일</th><th>신청 시각</th><th>상태</th><th>관리</th></tr></thead><tbody id="platformAdminRows"></tbody></table></div><div id="platformAdminEmpty" class="cloud-admin-message" hidden>표시할 교사 신청이 없습니다.</div></section></main></div>`;

const adminMain = document.querySelector('.cloud-admin-main');
const adminTitle = document.querySelector('.cloud-admin-title');
const guardedAdminContent = [adminTitle, document.querySelector('.cloud-admin-maintenance'), document.querySelector('#platformAdminSummary'), document.querySelector('.cloud-admin-card')].filter(Boolean);
const loginCard = document.createElement('section');
loginCard.className = 'cloud-admin-card platform-admin-login-card';
loginCard.innerHTML = `<div class="cloud-admin-card-head"><h2>플랫폼 관리자 로그인</h2></div><form id="platformAdminLoginForm" class="platform-admin-login-form"><label>Supabase 관리자 이메일<input name="email" type="email" autocomplete="username" required placeholder="관리자 이메일"></label><label>비밀번호<input name="password" type="password" autocomplete="current-password" required placeholder="Supabase 비밀번호"></label><p id="platformAdminLoginError" class="cloud-admin-alert error" role="alert" hidden></p><button type="submit" class="cloud-admin-action approve">로그인</button></form></section>`;
adminMain?.prepend(loginCard);
const setAdminAuthorizedView = (authorized) => {
  loginCard.hidden = authorized;
  guardedAdminContent.forEach((node) => { node.hidden = !authorized; });
  document.querySelector('#platformAdminLogout').hidden = !authorized;
  document.querySelector('#platformAdminEmail').hidden = !authorized;
};
setAdminAuthorizedView(false);

const maintenance = document.createElement('section');
maintenance.className = 'cloud-admin-maintenance';
maintenance.innerHTML = '<h2>선택 팀의 AI 대화 전체 초기화</h2><p>프로젝트와 연구팀을 선택하면 해당 팀의 학생 질문과 AI 답변 전체, 질문 활동 미리보기, 채팅에 첨부된 파일을 삭제합니다. 팀 주제·연구 유형·현재 연구 단계와 교사 자료는 유지됩니다. 삭제한 대화는 복구할 수 없습니다.</p><div class="form-two"><label>프로젝트<select id="resetChatProject"></select></label><label>연구팀<select id="resetChatTeam" disabled></select></label></div><button type="button" class="cloud-admin-action reject" id="resetTeamChat" disabled>선택 팀의 대화 전체 초기화</button><div class="topic-review-confirm" id="resetTeamChatConfirm" role="group" aria-label="팀 대화 전체 초기화 확인" hidden><p id="resetTeamChatConfirmText"></p><label for="resetTeamChatPhrase">계속하려면 ‘초기화’를 입력해 주세요.</label><input id="resetTeamChatPhrase" autocomplete="off" aria-label="초기화 확인 문구"><button type="button" id="confirmResetTeamChat" disabled>확인 후 전체 삭제</button><button type="button" id="cancelResetTeamChat">취소</button></div>';
guardedAdminContent.push(maintenance);
maintenance.hidden = true;
document.querySelector('#platformAdminSummary')?.before(maintenance);

const alertBox = document.querySelector('#platformAdminAlert');
alertBox?.setAttribute('role', 'status');
alertBox?.setAttribute('aria-live', 'polite');
const showMessage = (text, error = false) => {
  alertBox.textContent = text;
  alertBox.classList.toggle('error', error);
  alertBox.hidden = !text;
};
const statusLabel = (status) => ({ pending: '승인 대기', approved: '승인 완료', rejected: '승인 거절' }[status] || status);
const dateLabel = (value) => value ? new Date(value).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

async function loadTeachers() {
  const rows = document.querySelector('#platformAdminRows');
  rows.innerHTML = '<tr><td colspan="5" class="cloud-admin-message">교사 가입 목록을 불러오는 중입니다.</td></tr>';
  document.querySelector('#platformAdminEmpty').hidden = true;
  try {
    const result = await supabaseApi('/api/admin/teachers');
    const teachers = result.teachers || [];
    const pending = teachers.filter((teacher) => teacher.approval_status === 'pending').length;
    document.querySelector('#platformAdminSummary').innerHTML = `<span class="cloud-admin-pill"><b>${teachers.length}</b> 전체 교사</span><span class="cloud-admin-pill"><b>${pending}</b> 승인 대기</span><span class="cloud-admin-pill"><b>${teachers.filter((teacher) => teacher.approval_status === 'approved').length}</b> 승인 완료</span>`;
    rows.innerHTML = teachers.map((teacher) => {
      const actions = teacher.approval_status === 'pending'
        ? `<button class="cloud-admin-action approve" data-teacher-decision="approved" data-teacher-id="${teacher.id}">승인</button><button class="cloud-admin-action reject" data-teacher-decision="rejected" data-teacher-id="${teacher.id}">거절</button>`
        : `<button class="cloud-admin-action" data-teacher-decision="${teacher.approval_status === 'approved' ? 'rejected' : 'approved'}" data-teacher-id="${teacher.id}">${teacher.approval_status === 'approved' ? '승인 취소' : '다시 승인'}</button>`;
      return `<tr><td><strong>${escapeHtml(teacher.display_name || '이름 미입력')}</strong><small>${escapeHtml(teacher.school_name || '학교 미입력')}</small></td><td>${escapeHtml(teacher.email || '이메일 미입력')}</td><td>${dateLabel(teacher.created_at)}</td><td><span class="cloud-admin-state ${escapeHtml(teacher.approval_status)}">${statusLabel(teacher.approval_status)}</span>${teacher.disabled ? '<small>계정 비활성</small>' : ''}</td><td><div class="cloud-admin-actions">${actions}</div></td></tr>`;
    }).join('');
    document.querySelector('#platformAdminEmpty').hidden = teachers.length > 0;
    rows.querySelectorAll('[data-teacher-decision]').forEach((button) => button.addEventListener('click', async () => {
      const decision = button.dataset.teacherDecision;
      const teacher = teachers.find((item) => item.id === button.dataset.teacherId);
      if (!teacher) return;
      if (decision === 'rejected' && !window.confirm(`${teacher.display_name || teacher.email} 교사의 가입을 거절할까요?`)) return;
      button.disabled = true;
      try {
        await supabaseApi(`/api/admin/teachers/${encodeURIComponent(teacher.id)}/approval`, { method: 'PATCH', body: JSON.stringify({ status: decision }) });
        showMessage(decision === 'approved' ? `${teacher.display_name || teacher.email} 교사 가입을 승인했습니다.` : '교사 가입 상태를 변경했습니다.');
        await loadTeachers();
      } catch (error) { button.disabled = false; showMessage(error.message || '승인 상태를 변경하지 못했습니다.', true); }
    }));
  } catch (error) {
    rows.innerHTML = '';
    document.querySelector('#platformAdminEmpty').hidden = false;
    showMessage(error.message || '플랫폼 관리자 권한을 확인하지 못했습니다.', true);
  }
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

async function start() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) { setAdminAuthorizedView(false); return; }
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role, is_admin, disabled, approval_status').eq('id', user.id).maybeSingle();
  if (profileError || !profile || !(profile.is_admin || profile.role === 'admin') || profile.disabled || profile.approval_status !== 'approved') {
    await supabase.auth.signOut();
    setAdminAuthorizedView(false);
    const loginError = document.querySelector('#platformAdminLoginError');
    loginError.textContent = '이 Supabase 계정에는 승인된 플랫폼 관리자 권한이 없습니다.';
    loginError.hidden = false;
    return;
  }
  setAdminAuthorizedView(true);
  document.querySelector('#platformAdminLoginError').hidden = true;
  document.querySelector('#platformAdminEmail').textContent = user.email || '';
  await loadResetTargets();
  await loadTeachers();
}

async function loadResetTargets() {
  const projectSelect = document.querySelector('#resetChatProject');
  const teamSelect = document.querySelector('#resetChatTeam');
  const resetButton = document.querySelector('#resetTeamChat');
  projectSelect.innerHTML = '<option value="">프로젝트 선택</option>';
  teamSelect.innerHTML = '<option value="">연구팀 선택</option>';
  teamSelect.disabled = true; resetButton.disabled = true;
  const { data: projects, error } = await supabase.from('projects').select('id, name').order('name');
  if (error) { showMessage(`프로젝트를 불러오지 못했습니다: ${error.message}`, true); return; }
  for (const project of projects || []) {
    const option = document.createElement('option'); option.value = project.id; option.textContent = project.name; projectSelect.append(option);
  }
  showMessage(projects?.length ? '프로젝트와 연구팀을 차례로 선택하면 초기화 버튼이 활성화됩니다.' : '관리할 프로젝트가 없습니다.', !projects?.length);
}

document.querySelector('#resetChatProject').addEventListener('change', async (event) => {
  resetConfirm.hidden = true;
  const projectId = event.currentTarget.value;
  const teamSelect = document.querySelector('#resetChatTeam');
  teamSelect.innerHTML = '<option value="">연구팀 선택</option>';
  teamSelect.disabled = true; document.querySelector('#resetTeamChat').disabled = true;
  if (!projectId) return;
  const { data, error } = await supabase.from('teams').select('id, name, class_id').eq('project_id', projectId).order('name');
  if (error) { showMessage(`연구팀 목록을 불러오지 못했습니다: ${error.message}`, true); return; }
  for (const team of data || []) { const option = document.createElement('option'); option.value = team.id; option.textContent = team.name; option.dataset.classId = team.class_id || ''; teamSelect.append(option); }
  teamSelect.disabled = false;
  showMessage(data?.length ? '초기화할 연구팀을 선택해 주세요.' : '선택한 프로젝트에 연구팀이 없습니다.', !data?.length);
});

document.querySelector('#resetChatTeam').addEventListener('change', (event) => {
  resetConfirm.hidden = true;
  const selected = Boolean(event.currentTarget.value);
  document.querySelector('#resetTeamChat').disabled = !selected;
  document.querySelector('#resetTeamChatPhrase').value = '';
  document.querySelector('#confirmResetTeamChat').disabled = true;
  if (selected) showMessage('선택한 팀의 AI 대화 전체를 초기화할 수 있습니다. 실행 전 삭제 범위를 꼭 확인해 주세요.');
});

function rowsToLogin() {
  document.querySelector('#platformAdminSummary').innerHTML = '';
  document.querySelector('#platformAdminRows').innerHTML = '';
  document.querySelector('#platformAdminEmpty').hidden = true;
  const back = document.createElement('a');
  back.href = '/?cloud=1#teacher-login';
  back.className = 'cloud-admin-action';
  back.textContent = '관리자 로그인으로 이동';
  document.querySelector('#platformAdminAlert').append(' ', back);
}

document.querySelector('#platformAdminRefresh').addEventListener('click', loadTeachers);
document.querySelector('#platformAdminLoginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const errorNode = document.querySelector('#platformAdminLoginError');
  const fields = Object.fromEntries(new FormData(form));
  errorNode.hidden = true;
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: String(fields.email || '').trim().toLowerCase(), password: String(fields.password || '') });
    if (error) throw new Error('이메일 또는 비밀번호를 확인해 주세요.');
    await start();
  } catch (error) {
    errorNode.textContent = error.message || '로그인하지 못했습니다.';
    errorNode.hidden = false;
  } finally { button.disabled = false; form.querySelector('[name="password"]').value = ''; }
});
const resetConfirm = document.querySelector('#resetTeamChatConfirm');
document.querySelector('#resetTeamChatPhrase').addEventListener('input', (event) => {
  document.querySelector('#confirmResetTeamChat').disabled = event.currentTarget.value.trim() !== '초기화';
});
document.querySelector('#resetTeamChat').addEventListener('click', () => {
  const projectId = document.querySelector('#resetChatProject').value;
  const teamId = document.querySelector('#resetChatTeam').value;
  const projectName = document.querySelector('#resetChatProject').selectedOptions[0]?.textContent;
  const teamName = document.querySelector('#resetChatTeam').selectedOptions[0]?.textContent;
  if (!projectId || !teamId) { showMessage('프로젝트와 연구팀을 선택해 주세요.', true); return; }
  document.querySelector('#resetTeamChatPhrase').value = '';
  document.querySelector('#confirmResetTeamChat').disabled = true;
  document.querySelector('#resetTeamChatConfirmText').textContent = `${projectName} · ${teamName}\n학생 질문과 AI 답변 전체, 채팅 첨부파일, 질문 활동 미리보기가 영구 삭제됩니다. 연구 주제·연구 단계·교사 자료는 유지됩니다. 이 작업은 복구할 수 없습니다.`;
  resetConfirm.hidden = false;
  document.querySelector('#resetTeamChatPhrase').focus();
});
document.querySelector('#cancelResetTeamChat').addEventListener('click', () => { resetConfirm.hidden = true; document.querySelector('#resetTeamChatPhrase').value = ''; });
document.querySelector('#confirmResetTeamChat').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const projectId = document.querySelector('#resetChatProject').value;
  const teamId = document.querySelector('#resetChatTeam').value;
  const projectName = document.querySelector('#resetChatProject').selectedOptions[0]?.textContent;
  const teamName = document.querySelector('#resetChatTeam').selectedOptions[0]?.textContent;
  if (!projectId || !teamId) { resetConfirm.hidden = true; showMessage('프로젝트와 연구팀을 선택해 주세요.', true); return; }
  if (document.querySelector('#resetTeamChatPhrase').value.trim() !== '초기화') { showMessage('확인란에 ‘초기화’를 정확히 입력해 주세요.', true); return; }
  resetConfirm.hidden = true;
  button.disabled = true;
  const triggerButton = document.querySelector('#resetTeamChat');
  triggerButton.disabled = true;
  triggerButton.textContent = '팀 대화 삭제 중…';
  showMessage(`${projectName} · ${teamName}의 대화와 첨부파일을 초기화하고 있습니다.`);
  try {
    const request = supabase.functions.invoke('mentor-chat', { body: { action: 'admin-reset-team-chat', projectId, teamId, confirmText: '초기화' } });
    const { data, error } = await Promise.race([
      request,
      new Promise((_, reject) => setTimeout(() => reject(new Error('70초 안에 서버 응답이 오지 않았습니다. 처리 결과를 새로고침해 확인해 주세요.')), 70000))
    ]);
    if (error) {
      let message = error.message || '팀 대화를 초기화하지 못했습니다.';
      try { const detail = await error.context?.json(); if (detail?.error) message = detail.error; } catch {}
      throw new Error(message);
    }
    if (!data.resetComplete) {
      showMessage(`${data.warning || '대화 메시지는 초기화했지만 일부 첨부파일·활동 기록 정리가 남았습니다.'} 삭제된 질문 ${data.deletedMessages?.user || 0}건, AI 답변 ${data.deletedMessages?.assistant || 0}건. 같은 팀을 다시 선택해 한 번 더 초기화를 실행해 주세요.`, true);
    } else {
      showMessage(`완료: ${data.project} · ${data.team} 대화 전체를 초기화했습니다. 학생 질문 ${data.deletedMessages?.user || 0}건, AI 답변 ${data.deletedMessages?.assistant || 0}건, 채팅 첨부파일 ${data.deletedAttachments || 0}개, 질문 활동 ${data.deletedQuestionActivities || 0}건을 삭제했습니다. 팀 주제와 연구 단계는 유지됩니다.${data.auditRecorded ? '' : ' 초기화 작업 기록 저장은 실패했지만 대화 삭제는 완료됐습니다.'}`);
    }
  } catch (error) {
    showMessage(error.message || '작업에 실패했습니다. 서버 안내에 따라 처리 상태를 확인해 주세요.', true);
  } finally {
    button.disabled = false;
    triggerButton.disabled = !document.querySelector('#resetChatTeam').value;
    triggerButton.textContent = '선택 팀의 대화 전체 초기화';
    document.querySelector('#resetTeamChatPhrase').value = '';
  }
});
document.querySelector('#platformAdminLogout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  sessionStorage.removeItem('jitda-auth-portal');
  location.href = '/?cloud=1#teacher-login';
});
await start();
