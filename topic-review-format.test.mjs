import test from 'node:test';
import assert from 'node:assert/strict';
import { STRUCTURED_ANSWER_FORMAT_RULES, TOPIC_REVIEW_RESPONSE_FORMAT, ensureTopicReviewHasSections, formatTopicReview, isTopicReviewRequest, removeUnconfirmedSection, sanitizeTopicExplorationAnswer } from './supabase/functions/_shared/topic-review-format.mjs';
import { SCIENCE_FAIR_ANSWER_FORMAT, SCIENCE_FAIR_REFERENCE_CHARTER, SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, ensureScienceFairEthicsLead, extractScienceFairDetail, formatScienceFairListAnswer, formatScienceFairReferenceContext, formatScienceFairSelectedWorkAnswer, isAIProposedDirectionFollowup, isScienceFairConsentPrompt, parseJsonPayload, parseScienceFairSearchResults, removeOptionalAttachmentDisclosure, removeScienceFairInvitation, scienceFairDeclinedReply, scienceFairSearchTerms, selectScienceFairReference, stripMarkdownEmphasisArtifacts, wantsScienceFairReferences } from './supabase/functions/_shared/science-fair-references.mjs';
import { canCreateTeamsInScope, filterTeamsToScope, groupTeamsByProjectClass, normalizeTeamScope } from './public/team-scope.mjs';
import { formatMentorInline, normalizeMentorAnswerText } from './public/mentor-markdown.mjs';
import { scienceFairOptionPrompts } from './public/science-fair-prompts.mjs';

test('평가, 세 개의 굵은 제목, 마무리 순서와 항목 기호를 적용한다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '민지 학생, 주제의 대상과 비교 기준이 분명하여 탐구에 적합합니다. 궁금한 점도 연구 질문으로 발전시킬 수 있습니다.',
    fit: ['토양 수분량과 발아율의 관계를 비교할 수 있습니다.', '학교 환경에서 관찰 가능한 주제입니다.'],
    improvements: ['어떤 변화에 초점을 둘지 주제 문장에서 조금 더 분명히 하면 좋겠습니다.'],
    nextQuestions: ['토양 수분량에 따라 어떤 차이가 나타날 것으로 예상하시나요?'],
    closing: '주제 문구를 다듬은 뒤 다음 단계로 이어가시면 좋겠습니다.'
  }));

  assert.match(formatted, /^민지 학생,/);
  assert.deepEqual([...formatted.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]), ['적합한 점', '보완이 필요한 점', '다음 점검 질문']);
  assert.ok(formatted.indexOf('민지 학생,') < formatted.indexOf('**적합한 점**'));
  assert.ok(formatted.indexOf('**적합한 점**') < formatted.indexOf('**보완이 필요한 점**'));
  assert.ok(formatted.indexOf('**보완이 필요한 점**') < formatted.indexOf('**다음 점검 질문**'));
  assert.match(formatted, /\*\*적합한 점\*\*\n\n• 토양 수분량과 발아율의 관계를 비교할 수 있습니다\.\n• 학교 환경에서 관찰 가능한 주제입니다\./);
  assert.doesNotMatch(formatted, /(^|\n)#{1,3}\s/);
  assert.match(formatted, /\n\n주제 문구를 다듬은 뒤/);
  assert.equal(formatTopicReview(formatted), formatted);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /최대 3문장/);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /정중한 경어체/);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /이름 학생/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /#, ##, ### 제목 문법은 출력하지 않습니다/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /독립된 줄/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /상·하위 항목/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /굵은 글씨/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /하위 설명만 들여쓴/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /굵게 표시/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /독립된 줄/);
  assert.match(STRUCTURED_ANSWER_FORMAT_RULES, /중복하지 않습니다/);
});

test('서문과 마무리를 각각 세 문장으로 제한하고 이전 계획 세부사항은 걸러낸다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '첫 문장입니다. 둘째 문장입니다. 셋째 문장입니다. 넷째 문장은 제외합니다.',
    fit: ['관찰 대상이 구체적입니다.'],
    improvements: ['측정 도구를 정하세요.', '연구 질문의 범위를 좁히시면 좋겠습니다.'],
    nextQuestions: ['무엇을 가장 확인하고 싶으신가요?'],
    closing: '첫 마무리입니다. 둘째 마무리입니다. 셋째 마무리입니다. 넷째는 제외합니다.'
  }));

  assert.ok(!formatted.includes('넷째 문장은 제외합니다'));
  assert.ok(!formatted.includes('넷째는 제외합니다'));
  assert.ok(!formatted.includes('측정 도구를 정하세요'));
  assert.match(formatted, /연구 질문의 범위를 좁히시면 좋겠습니다/);
});

test('일반 텍스트 답변도 같은 세 제목과 항목 형식으로 정돈한다', () => {
  const formatted = formatTopicReview('주제가 흥미롭고 탐구할 가치가 있습니다.\n\n**적합한 점**\n- 대상이 구체적입니다.\n- 비교가 가능합니다.\n\n**보완이 필요한 점**\n- 범위를 조금 좁혀 보세요.\n\n**다음 점검 질문**\n1. 무엇이 가장 궁금하신가요?\n\n차근차근 다듬어 보시면 좋겠습니다.');

  assert.deepEqual([...formatted.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]), ['적합한 점', '보완이 필요한 점', '다음 점검 질문']);
  assert.match(formatted, /\n\n• 대상이 구체적입니다\.\n• 비교가 가능합니다\./);
  assert.match(formatted, /\n\n차근차근 다듬어 보시면 좋겠습니다\.$/);
});

test('이전 Markdown 제목도 굵은 독립 소제목으로 변환하고 # 기호를 숨긴다', () => {
  const normalized = normalizeMentorAnswerText('첫 문단입니다.\n\n### 다음 단계\n\n본문입니다.');
  assert.equal(normalized, '첫 문단입니다.\n\n**다음 단계**\n\n본문입니다.');
  assert.doesNotMatch(normalized, /(^|\n)#{1,6}\s/);
});

test('필수 영역이 비어도 읽기 쉬운 경어체 항목을 제공한다', () => {
  const completed = ensureTopicReviewHasSections('간단히 살펴보았습니다.');
  assert.match(completed, /\*\*적합한 점\*\*\n\n•/);
  assert.match(completed, /\*\*보완이 필요한 점\*\*\n\n•/);
  assert.match(completed, /\*\*다음 점검 질문\*\*\n\n• 이 주제에서 가장 확인하고 싶은 점은 무엇인가요\?/);
});

test('이름 호칭을 서문에 유지하고 설계 세부사항과 미확인 섹션을 모두 제거한다', () => {
  const oldStyle = `주제의 적합성이 높습니다.\n\n**적합한 점**\n- 주제의 비교 기준이 명확합니다.\n\n**보완이 필요한 점**\n- 전분 종류만 바꾸는지, 농도·물·글리세린·식초·가열·건조 시간을 모두 동일하게 유지할지 정해야 합니다.\n- 반복 실험과 표본 수가 필요합니다.\n\n**아직 확인하지 못한 부분(추정하지 않음)**\n- 인장 강도를 어떤 방식으로 측정할지\n- 균열을 어떻게 기록하고 비교할 기준\n- 제조 조건과 반복 제작 횟수\n- 학교에서 사용할 수 있는 측정 도구나 재료\n\n**다음 점검 질문**\n- 이 주제에서 가장 궁금한 점은 무엇인가요?\n\n주제를 다듬어 가시면 좋겠습니다.`;
  const formatted = ensureTopicReviewHasSections(oldStyle, '김민지');

  assert.match(formatted, /^민지 학생,/);
  assert.doesNotMatch(formatted, /아직 확인하지 못한 부분|전분 종류만 바꾸|글리세린|반복 실험|표본 수|인장 강도|균열|제조 조건|측정 도구|재료/);
  assert.deepEqual([...formatted.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]), ['적합한 점', '보완이 필요한 점', '다음 점검 질문']);
});

test('주제 평가 요청을 새 형식으로 분류하고 주제 탐색 답변의 옛 세부 항목을 제거한다', () => {
  assert.equal(isTopicReviewRequest('연구 주제 탐색', '우리 주제의 현실성을 검토해 주세요.'), true);
  assert.equal(isTopicReviewRequest('연구 주제 탐색', '제가 정한 연구 주제는 어떤지 의견을 알려주세요.'), true);
  assert.equal(isTopicReviewRequest('연구 계획 수립', '우리 주제의 현실성을 검토해 주세요.'), false);
  const cleaned = sanitizeTopicExplorationAnswer('학교에서 진행하기에 의미 있는 주제입니다.\n\n**아직 확인하지 못한 부분**\n- 반복 제작 횟수\n- 측정 도구\n\n다음 단계에서 범위를 다듬어 주세요.');
  assert.doesNotMatch(cleaned, /아직 확인하지 못한 부분|반복 제작|측정 도구/);
  assert.match(cleaned, /학교에서 진행하기에 의미 있는 주제입니다/);
  assert.match(cleaned, /다음 단계에서 범위를 다듬어 주세요/);
});

test('모든 연구 단계 응답에서 미확인 섹션을 제거한다', () => {
  const cleaned = removeUnconfirmedSection('현재 주제를 검토했습니다.\n\n**아직 확인하지 못한 부분(추정하지 않음)**\n- 측정 도구\n- 반복 횟수\n\n다음 단계의 자료를 살펴보겠습니다.');
  assert.equal(cleaned, '현재 주제를 검토했습니다.\n\n다음 단계의 자료를 살펴보겠습니다.');
});

test('전람회 검색은 학생 동의 이후에만 실행하도록 의사를 판별한다', () => {
  const offer = '원하시면 전국과학전람회 출품작 중 관련 사례를 찾아 새 연구 질문을 생각해 볼까요?';
  assert.equal(wantsScienceFairReferences('네, 찾아줘.', offer), true);
  assert.equal(wantsScienceFairReferences('관련 출품작을 요약해 주세요.', offer), true);
  assert.equal(wantsScienceFairReferences('저는 균열과 방수성을 보고 싶어요.', offer), false);
  assert.equal(wantsScienceFairReferences('네, 찾아줘.', '어떤 물성이 가장 궁금하신가요?'), false);
  assert.equal(wantsScienceFairReferences('전국과학전람회 출품작에 전분 필름 관련한 주제 뭐뭐있었어?', '원하시면 전국과학전람회 출품작 관련 사례를 찾아볼까요?'), true);
  assert.equal(wantsScienceFairReferences('네, 전국과학전람회 출품작 중 우리 팀의 연구 주제와 관련된 작품을 찾아 간단히 요약해 주세요. 이를 그대로 재현하지 않고 새 연구 질문이나 일반고에서 가능한 발전 방향도 제안해 주세요.', ''), true);
  assert.equal(wantsScienceFairReferences('전국과학전람회 출품작에 전분 필름 관련한 주제 뭐뭐있었어?', '팀 연구 맥락을 먼저 설명해 주세요.'), true);
  assert.equal(isAIProposedDirectionFollowup('네, 일반고 수준으로 발전시켜 주세요.', '원하시면 새 연구 질문 찾기 또는 일반고 수준으로 발전시키기 중 골라주세요.'), true);
  assert.equal(isAIProposedDirectionFollowup('네, 전람회 출품작 참고하기를 선택합니다.', '연구 주제를 더 발전시킬지 선택할 수 있어요.'), true);
  assert.equal(isAIProposedDirectionFollowup('현재 필름의 방수성을 측정하려면?', '주제 후보를 알려주세요.'), false);
  assert.doesNotMatch(removeScienceFairInvitation('주제가 구체적입니다. 원하시면 전국과학전람회 출품작을 참고해 발전시켜 볼까요?'), /원하시면/);
});

test('검색 동의를 다시 묻는 답변에는 동의 버튼 모드를 유지한다', () => {
  assert.equal(isScienceFairConsentPrompt('채민 학생, 참고 사례를 찾아보겠습니다. 먼저 참고 사례 탐색에 동의하는지 확인해 주세요. 아래 버튼으로 선택하면 바로 탐색 결과를 보여드리겠습니다.'), true);
  assert.equal(isScienceFairConsentPrompt('2025년 출품작 2건의 공식 상세 내용을 정리했습니다.'), false);
});

test('공식 검색 결과에서 출품작을 가려내고 제목·상세 요약·원문 링크를 파싱한다', () => {
  const listHtml = `<tbody class="singlerow" onclick="fn_moveBbsNttDetail('47852', '1')"><td>2025</td><td>화학</td><td><a title="제목">전분 종류에 따른 생분해 필름의 흡착 성능과 물성 비교</a></td><td>우수상</td></tbody>
    <tbody class="singlerow" onclick="fn_moveBbsNttDetail('47853', '1')"><td>2025</td><td>화학</td><td><a title="제목">(지도논문) 전분 필름 탐구 지도</a></td></tbody>`;
  const results = parseScienceFairSearchResults(listHtml, '전분');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, '47852');
  assert.equal(results[0].year, '2025');
  assert.equal(results[0].field, '화학');
  assert.equal(results[0].award, '우수상');
  assert.match(results[0].url, /nttSn=47852/);

  const detail = `<html><body><nav>전람회 통합검색</nav><h2>전분 종류에 따른 생분해 필름의 흡착 성능과 물성 비교</h2><p>대회명 제72회 전국과학전람회</p><p>서로 다른 전분 필름의 흡착 성능과 물성을 비교하고 활용 가능성을 탐구하였다.</p><p>첨부파일 sample.pdf</p></body></html>`;
  const summary = extractScienceFairDetail(detail, results[0].title);
  assert.match(summary, /서로 다른 전분 필름의 흡착 성능/);
  assert.doesNotMatch(summary, /첨부파일/);
  const context = formatScienceFairReferenceContext([{ ...results[0], summary }]);
  assert.match(context, /원문: \[전분 종류에 따른 생분해 필름의 흡착 성능과 물성 비교\]\(https:\/\/www\.science\.go\.kr/);
  assert.match(context, /공식 상세 설명/);
});

test('전람회 참고 헌장은 재현 금지와 새 질문·일반고 재설계를 요구한다', () => {
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /선택권을 줍니다/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /그대로 재현/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /연구윤리 위반/);
  assert.doesNotMatch(SCIENCE_FAIR_REFERENCE_CHARTER, /입상 제외|취소 대상|대회 출품 규정/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /새 질문/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /학생이 AI가 먼저 제안한/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /고정 안내로 돌려보내지 말고/);
  assert.match(SCIENCE_FAIR_REFERENCE_CHARTER, /버튼으로 표시하며/);
});

test('주제 검토 본문에 넣을 전람회 권유는 제거하고 UI 선택지로 남긴다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '민지 학생, 주제가 흥미롭고 구체적입니다.',
    fit: ['비교할 대상이 분명합니다.'], improvements: ['범위를 조금 좁히시면 좋겠습니다.'],
    nextQuestions: ['어느 기준이 가장 궁금하신가요?'],
    closing: '원하시면 전국과학전람회 출품작 중 관련 사례를 찾아 새 연구 질문을 생각하거나 일반 고등학교에서 가능한 수준으로 발전시켜 볼까요?'
  }), '김민지');
  assert.doesNotMatch(formatted, /전국과학전람회|원하시면/);
  assert.match(formatted, /주제를 다듬어 가시는 과정에서/);
});

test('전람회 상세 답변은 원래처럼 작품별 요약·원문 링크와 구체적 발전 방향을 제공한다', () => {
  const context = formatScienceFairReferenceContext([{ year: '2025', field: '화학', award: '우수상', title: '전분 종류에 따른 복합체 필름의 흡착 성능', summary: '전분 종류별 흡착 성능과 물성을 비교한 연구입니다.', url: 'https://www.science.go.kr/mps/1079/bbs/423/moveBbsNttDetail.do?nttSn=47852' }]);
  assert.match(context, /원문: \[전분 종류에 따른 복합체 필름의 흡착 성능\]\(https:\/\/www\.science\.go\.kr/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /새롭게 생각해 볼 연구 방향/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /일반고에서 가능한 발전 방향/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /선택한 작품 한 편과 학생의 기존 주제를 연결/);
});

test('실제 참고작 네 개를 목록으로 전달하고 선택된 제목 하나만 후속 분석에 연결한다', () => {
  const references = [
    { title: '전분 복합체 필름 흡착 연구', year: '2025', field: '화학', url: 'https://www.science.go.kr/a' },
    { title: '전분 생분해성 필름 물성 비교', year: '2024', field: '화학', url: 'https://www.science.go.kr/b' },
    { title: '식물성 필름의 수분 차단 특성', year: '2023', field: '환경', url: 'https://www.science.go.kr/c' },
    { title: '친환경 포장 필름 활용성 탐구', year: '2022', field: '화학', url: 'https://www.science.go.kr/d' }
  ];
  const context = formatScienceFairReferenceContext(references);
  assert.equal((context.match(/^\[/gm) || []).length, 4);
  assert.deepEqual(selectScienceFairReference(references, references[1].title).map((item) => item.title), [references[1].title]);
  assert.match(SCIENCE_FAIR_ANSWER_FORMAT, /관련 작품 3~4개/);
  assert.match(SCIENCE_FAIR_ANSWER_FORMAT, /굵은 글씨로 독립된 줄/);
  assert.doesNotMatch(SCIENCE_FAIR_ANSWER_FORMAT, /대회 출품|입상 자격|출품 제외|취소 대상/);
});

test('작품 선택 신호는 검색 결과 한 편만 발전 피드백으로 넘긴다', () => {
  const references = [
    { title: '전분 복합체 필름 흡착 연구', year: '2025', summary: '복합 필름을 비교했다.' },
    { title: '전분 생분해성 필름 물성 비교', year: '2024', summary: '전분 필름을 제작했다.' },
    { title: '식물성 필름의 수분 차단 특성', year: '2023', summary: '수분 차단을 조사했다.' },
    { title: '친환경 포장 필름 활용성 탐구', year: '2022', summary: '포장 활용을 살펴봤다.' }
  ];
  assert.deepEqual(selectScienceFairReference(references, '식물성 필름의 수분 차단 특성').map((item) => item.year), ['2023']);
  assert.equal(selectScienceFairReference(references, '목록에 없는 작품').length, 0);
});

test('출품작 선택 목록 끝에 관심 없음 버튼을 제공해 대화를 주제 질문으로 되돌린다', () => {
  const options = scienceFairOptionPrompts({ scienceFairOptions: 'select', scienceFairReferences: [
    { title: '전분 필름 연구' }, { title: '쌀 필름 연구' }
  ] });
  assert.equal(options.length, 3);
  assert.deepEqual(options.slice(0, 2).map((option) => option[2]), ['전분 필름 연구', '쌀 필름 연구']);
  assert.equal(options[2][1], '관심 없습니다.');
  assert.equal(options[2][3], 'decline');
  assert.match(options[2][0], /작품 탐색은 여기서 마치겠습니다/);
  assert.match(options[2][0], /연구 주제에 관해 궁금한 점이 있으면 편하게 질문/);
});

test('저장된 작품 목록은 있지만 작품 정보 메타데이터가 없는 경우 원문 링크에서 작품별 선택 버튼을 복원한다', () => {
  const message = {
    scienceFairOptions: 'select',
    content: '• 원문: [갑각류 폐기물 유래 키토산 기반 저비용 생분해성 농업용 멀칭필름 개발 연구 원문 열기](https://www.science.go.kr/first)\n• 원문: [전분 필름의 활용 가능성 연구 원문 열기](https://www.science.go.kr/second)'
  };
  const options = scienceFairOptionPrompts(message);
  assert.equal(options.length, 3);
  assert.deepEqual(options.slice(0, 2).map((option) => option[1]), [
    '1. 갑각류 폐기물 유래 키토산 기반 저비용 생분해성 농업용 멀칭필름 개발 연구',
    '2. 전분 필름의 활용 가능성 연구'
  ]);
  assert.deepEqual(options.slice(0, 2).map((option) => option[2]), [
    '갑각류 폐기물 유래 키토산 기반 저비용 생분해성 농업용 멀칭필름 개발 연구',
    '전분 필름의 활용 가능성 연구'
  ]);
  assert.ok(options.slice(0, 2).every((option) => option[3] === 'select'));
});

test('윤리 고지 문단을 작품 목록보다 앞에 한 번만 두고 대회 문구와 Markdown 별표를 제거한다', () => {
  const answer = ensureScienceFairEthicsLead('채민 학생, 먼저 연구윤리 안내를 드립니다. 이미 공개된 유사 작품을 그대로 복제하여 자신의 연구로 제출하는 것은 연구윤리 위반입니다. 전국과학전람회 규정상 출품 제외 또는 입상 취소 대상입니다. **참고 작품**을 확인해 주세요. [1] 전분 필름 제목', '이채민');
  assert.match(answer, /^이채민 학생,/);
  assert.ok(answer.indexOf('[[BOLD]]') < answer.indexOf('참고 작품'));
  assert.match(answer, /\[\[BOLD\]\]\[\[RED\]\]※ 연구 윤리 안내 ※\[\[\/RED\]\]\[\[\/BOLD\]\]\n\n\[\[BOLD\]\]\[\[RED\]\]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구 윤리 위반입니다\./);
  assert.doesNotMatch(answer, /전국과학전람회 규정|입상 취소|출품 제외|\*\*/);
  assert.match(answer, /\[\[BOLD\]\]참고 작품\[\[\/BOLD\]\]/);
  assert.ok(answer.indexOf('※ 연구 윤리 안내 ※') < answer.indexOf('[1] 전분 필름 제목'));
  assert.match(answer, /\[\[BOLD\]\]\[\[RED\]\][\s\S]*여러분만의 탐구 과정과 결과를 담아 작성해야 합니다\./);
  const renderedEthics = answer.split('\n').map((line) => formatMentorInline(line)).join('\n');
  assert.match(renderedEthics, /<strong><strong class="mentor-critical-warning">※ 연구 윤리 안내 ※<\/strong><\/strong>/);
  assert.match(renderedEthics, /<strong><strong class="mentor-critical-warning">이미 공개된 작품을 그대로 복제/);
  assert.doesNotMatch(stripMarkdownEmphasisArtifacts('핵심 **문장** 강조'), /\*\*/);
  assert.match(answer, /선행 연구나 참고 자료를 활용할 때는 반드시 정확한 출처를 밝히고, 여러분만의 탐구 과정과 결과를 담아 작성해야 합니다\./);
});

test('참고작 목록 응답은 윤리 안내를 먼저 줄바꿈하고 별표 원문 없이 작품 링크 문단을 만든다', () => {
  const answer = formatScienceFairListAnswer([
    { title: '쌀필름을 활용한 캡슐피막 제작 가능성에 대한 연구', year: '2020', field: '화학', award: '우수상', summary: '쌀필름을 활용한 캡슐 연구입니다.', url: 'https://www.science.go.kr/a' },
    { title: '전분 종류에 따른 흡착 필름 물성 연구', year: '2025', field: '화학', award: '우수상', summary: '전분 종류별 물성을 살폈습니다.', url: 'https://www.science.go.kr/b' },
    { title: '키토산과 카사바 전분 멀칭필름', year: '2025', field: '환경', award: '', summary: '카사바 전분 필름의 물성을 비교했습니다.', url: 'https://www.science.go.kr/c' }
  ], '이채민');
  const rendered = formatMentorInline(normalizeMentorAnswerText(answer));
  assert.match(answer, /^이채민 학생,/);
  assert.ok(answer.indexOf('※ 연구 윤리 안내 ※') < answer.indexOf('쌀필름을 활용한 캡슐피막'));
  assert.match(answer, /\n\n\[\[BOLD\]\]\[\[RED\]\]※ 연구 윤리 안내 ※\[\[\/RED\]\]\[\[\/BOLD\]\]\n\n\[\[BOLD\]\]\[\[RED\]\]이미 공개된 작품/);
  assert.match(answer, /여러분만의 탐구 과정과 결과를 담아 작성해야 합니다\.\[\[\/RED\]\]\[\[\/BOLD\]\]\n\n\*\*1\. 2020년/);
  assert.match(rendered, /<strong><strong class="mentor-critical-warning">※ 연구 윤리 안내 ※<\/strong><\/strong>/);
  assert.match(rendered, /<strong><strong class="mentor-critical-warning">이미 공개된 작품을 그대로 복제/);
  assert.equal((answer.match(/• 원문: \[/g) || []).length, 3);
  assert.equal((rendered.match(/target="_blank"/g) || []).length, 3);
  assert.doesNotMatch(rendered, /\*\*/);
  assert.doesNotMatch(answer, /전국과학전람회 규정|入상 취소|입상 취소|출품 제외/);
  assert.equal((answer.match(/• 연구 설명:/g) || []).length, 3);
  assert.equal((answer.match(/• 우리 주제와 닮은 점:/g) || []).length, 3);
  assert.equal((answer.match(/• 원문: \[/g) || []).length, 3);
  assert.equal((answer.match(/\n• 원문: \[/g) || []).length, 3);
  assert.match(answer, /• 연구 설명: 쌀필름을 활용한 캡슐 연구예요\./);
  assert.match(answer, /• 연구 설명: 전분 종류별 물성을 살펴봤어요\./);
  assert.match(answer, /찾아봤어요\./);
  assert.doesNotMatch(answer, /\n\n원문:/);
  assert.match(answer, /이채민 학생,[\s\S]*?\n\n\[\[BOLD\]\]\[\[RED\]\]※ 연구 윤리 안내 ※/);
  assert.match(answer, /여러분만의 탐구 과정과 결과를 담아 작성해야 합니다\.[\s\S]*?\n\n\*\*1\. 2020년/);
});

test('작품 요약을 고등학생 눈높이로 풀고 실제 연구 주제와 닮은 점을 설명한다', () => {
  const references = [{ title: '전분 종류에 따른 복합체 필름 흡착 성능 비교', year: '2025년', field: '화학', award: '우수상', summary: '공식 원문의 어려운 전문 설명입니다.', url: 'https://www.science.go.kr/film-study' }];
  const rewrite = [{ title: references[0].title, plainSummary: '전분 종류를 바꾸어 오염 물질을 흡착하는 필름의 성능과 성질을 비교한 연구입니다.', similarityReason: '우리 주제처럼 전분으로 필름을 만들고, 필름의 성질을 살펴본 점이 닮았습니다.' }];
  const answer = formatScienceFairListAnswer(references, '이채민', '플라스틱 대체제 전분 필름 활용 가능성', rewrite);
  const rendered = formatMentorInline(normalizeMentorAnswerText(answer));
  assert.match(answer, /전분 종류를 바꾸어 오염 물질을 흡착하는 필름의 성능/);
  assert.match(answer, /우리 주제처럼 전분으로 필름을 만들고/);
  assert.match(answer, /\*\*전분 종류에 따른 복합체 필름 흡착 성능 비교\*\*/);
  assert.match(rendered, /원문: <a class="mentor-source-link"/);
  assert.doesNotMatch(rendered, /<strong>원문:/);
  assert.doesNotMatch(rendered, /<strong><a class="mentor-source-link"/);
  assert.match(rendered, /<strong>전분 종류에 따른 복합체 필름 흡착 성능 비교<\/strong>/);
});

test('관심 없음 선택은 작품 탐색을 멈추고 연구 주제 질문을 이어가도록 답한다', () => {
  const answer = scienceFairDeclinedReply('이채민');
  assert.match(answer, /^이채민 학생,/);
  assert.match(answer, /탐색은 여기서 마무리/);
  assert.match(answer, /연구 주제에 관해 궁금하거나 더 살펴보고 싶은 점/);
});

test('중첩 works JSON 페이로드에서 학생용 작품 설명을 안전하게 추출한다', () => {
  const payload = '확인했습니다. ```json\n{"answer":"작품 목록입니다.","works":[{"title":"전분 필름 연구","plainSummary":"전분을 바꾸어 성질을 비교했습니다.","similarityReason":"전분으로 필름을 만든 점이 닮았습니다."}],"citations":[]}\n```';
  const parsed = parseJsonPayload(payload);
  assert.equal(parsed.answer, '작품 목록입니다.');
  assert.equal(parsed.works[0].title, '전분 필름 연구');
  assert.equal(parsed.works[0].similarityReason, '전분으로 필름을 만든 점이 닮았습니다.');
});

test('연구 주제 핵심 낱말로 공식 검색어 후보를 고른다', () => {
  assert.deepEqual(scienceFairSearchTerms('플라스틱 대체제 전분 필름 활용 가능성'), ['전분', '필름', '쌀필름']);
});

test('수업과 학급을 선택하면 해당 범위의 연구팀만 표시한다', () => {
  const teams = [
    { id: 'a', projectId: 'science', classId: 'class-37' },
    { id: 'b', projectId: 'science', classId: 'class-38' },
    { id: 'c', projectId: 'club', classId: 'class-37' }
  ];
  assert.deepEqual(filterTeamsToScope(teams, { projectId: 'science', classId: 'class-37', classProjectId: 'science' }).map((team) => team.id), ['a']);
  assert.deepEqual(filterTeamsToScope(teams, { projectId: '__all_projects__', classId: 'science::class-37', classProjectId: '' }).map((team) => team.id), ['a']);
  assert.deepEqual(filterTeamsToScope(teams, { projectId: 'science', classId: 'club::class-37', classProjectId: 'club' }).map((team) => team.id), ['a', 'b']);
  assert.deepEqual(filterTeamsToScope([{ id: 7, projectId: 8, classId: 9 }], { projectId: '8', classId: '9', classProjectId: '8' }).map((team) => team.id), [7]);
  assert.deepEqual(normalizeTeamScope({ projectId: 'science', classId: 'science::class-37' }), { projectId: 'science', allProjects: false, classId: 'class-37', classProjectId: 'science', teamId: '' });
});

test('학생 관리의 기본 전체 범위는 선택 학급 없이 팀 편성 화면을 렌더링한다', () => {
  assert.equal(canCreateTeamsInScope({ id: 'science', type: 'course' }, null), false);
  assert.equal(canCreateTeamsInScope({ id: 'science', type: 'course' }, { id: 'class-37' }), true);
  assert.equal(canCreateTeamsInScope({ id: 'fair', type: 'event' }, null), true);
  assert.equal(canCreateTeamsInScope({ id: 'science', type: 'course' }, { id: 'class-37' }, 'team-1'), false);
});

test('과학과제연구 팀과 학술제 팀 입장 코드를 수업·학급별로 분류한다', () => {
  const projects = [
    { id: 'course', name: '과학과제연구', type: 'course', classes: [{ id: 'class-37', name: '3-7' }] },
    { id: 'fair', name: '학술제', type: 'event', classes: [] }
  ];
  const groups = groupTeamsByProjectClass([
    { id: 'course-team', projectId: 'course', classId: 'class-37', name: 'A팀' },
    { id: 'fair-team', projectId: 'fair', classId: '', name: '융합팀' }
  ], projects);
  assert.deepEqual(groups.map((group) => [group.projectName, group.className, group.teams.length]), [
    ['과학과제연구', '3-7', 1], ['학술제', '프로젝트 전체 연구팀', 1]
  ]);
});

test('공식 작품 링크는 안전하게 새 탭으로 열리고 핵심 경고는 붉고 굵게 표시한다', () => {
  const rendered = formatMentorInline('출처: [전분 필름 작품](https://www.science.go.kr/detail?a=1&b=2) [[BOLD]]연구 윤리[[/BOLD]] [[BOLD]]안전 사고[[/BOLD]] 연구 윤리 위반을 기억해 주세요. 기존 작품을 그대로 복제해 제출하지 마세요. [[BOLD]][[RED]]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다.[[/RED]][[/BOLD]] <script>alert(1)</script>');
  assert.match(rendered, /href="https:\/\/www\.science\.go\.kr\/detail\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"/);
  assert.match(rendered, /<strong>연구 윤리<\/strong>/);
  assert.match(rendered, /<strong>안전 사고<\/strong>/);
  assert.match(rendered, /연구 윤리 위반을 기억해 주세요\. 기존 작품을 그대로 복제해 제출하지 마세요\./);
  assert.doesNotMatch(rendered, /<strong>연구 윤리 위반<\/strong>/);
  assert.doesNotMatch(rendered, /<strong>그대로 복제<\/strong>/);
  assert.match(rendered, /<strong class="mentor-critical-warning">이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다\.<\/strong>/);
  assert.doesNotMatch(rendered, /<script>/);
  assert.match(SCIENCE_FAIR_ANSWER_FORMAT, /여러분만의 탐구 과정과 결과를 담아 작성해야 합니다/);
});

test('붙어서 온 답변에서 출처 정보, 항목과 섹션 제목을 다시 문단으로 나눈다', () => {
  const collapsed = '채민 학생, 참고작 탐색에 동의해 주셔서 감사합니다. 전국과학전람회 공식 자료를 바탕으로 우리 팀 주제와 관련된 작품을 찾아 정리했습니다. 아래 내용은 참고용 사례이며 연구 방향을 배우는 자료로 활용해 주세요. 1. 2025 · 화학 · 우수상 제목: 전분 종류에 따른 복합체 필름 연구 공식 상세 설명: 전분 종류별 성능과 물성을 비교한 연구입니다. 원문: [전분 필름 연구](https://www.science.go.kr/example) • 이 작품은 전분 종류에 따른 차이를 살펴봅니다. 새 연구 질문 방향 • 어떤 비교 기준이 새로울지 생각할 수 있습니다. 일반고 수준으로 발전시키기 • 학교에서 가능한 자료와 방법으로 범위를 좁힐 수 있습니다.';
  const normalized = normalizeMentorAnswerText(collapsed);

  assert.match(normalized, /\n+\*\*1\. 2025년 · 화학 · 우수상\*\*\n\n\*\*제목:\*\* 전분 종류/);
  assert.match(normalized, /\n\n\*\*공식 상세 설명:\*\* 전분 종류별/);
  assert.match(normalized, /\n• 원문: \[전분 필름 연구\]/);
  assert.match(normalized, /\n• 이 작품은/);
  assert.match(normalized, /\n+\*\*새 연구 질문 방향\*\*\n+\n+•/);
  assert.match(normalized, /\n+\*\*일반고에서 가능한 발전 방향\*\*\n+\n+•/);
});

test('선택 후 답변의 발전 방향 제목과 이전 호칭도 앞 문장에 붙어 있으면 각각 새 문단으로 나눈다', () => {
  const collapsed = '작품에서 폐기물을 필름 소재로 바꾼 점은 참고할 수 있습니다. 새 연구 질문 방향 우리 팀은 전분 종류와 방수성의 관계를 질문할 수 있습니다. 일반고에서 가능한 발전 방향 학교에서 구할 수 있는 전분으로 필름을 비교할 수 있습니다.';
  const normalized = normalizeMentorAnswerText(collapsed);
  assert.match(normalized, /참고할 수 있습니다\.\n\n\*\*새 연구 질문 방향\*\*\n\n우리 팀은/);
  assert.match(normalized, /관계를 질문할 수 있습니다\.\n\n\*\*일반고에서 가능한 발전 방향\*\*\n\n학교에서/);

  const olderHeading = normalizeMentorAnswerText('이 작품은 소재를 재활용한 연구입니다. 새 연구 질문 방향 추가 관점을 생각해 봅니다. 일반고 수준으로 발전시키기 교실에서 할 수 있는 질문으로 좁혀 봅니다.');
  assert.match(olderHeading, /\*\*일반고에서 가능한 발전 방향\*\*\n\n교실에서/);

  const hashTitles = normalizeMentorAnswerText('작품 요약입니다. ### 새 연구 질문 방향 질문 예시입니다. ### 일반고에서 가능한 발전 방향 학교에서 가능한 접근입니다.');
  assert.match(hashTitles, /작품 요약입니다\.\n\n\*\*새 연구 질문 방향\*\*\n\n질문 예시/);
  assert.match(hashTitles, /\*\*일반고에서 가능한 발전 방향\*\*\n\n학교에서 가능한 접근/);
  assert.doesNotMatch(hashTitles, /(^|\n)#{1,3}\s/);
});

test('번호·연도·분야·수상 정보가 1.2025처럼 붙어도 작품별 문단으로 분리한다', () => {
  const compact = '채민 학생, 참고작을 정리했습니다. 1.2025 화학 우수상 제목: 전분 필름 연구 공식 상세 설명: 흡착 성능과 물성을 비교했습니다. 원문: [작품](https://www.science.go.kr/example)';
  const normalized = normalizeMentorAnswerText(compact);
  assert.match(normalized, /\n\n\*\*1\. 2025년 · 화학 · 우수상\*\*\n\n\*\*제목:\*\* 전분 필름 연구/);
  assert.match(normalized, /\n\n\*\*공식 상세 설명:\*\* 흡착 성능/);
  assert.match(normalized, /\n• 원문:/);
});

test('원문 앞 점 표시를 통일하고 원문 라벨을 점과 같은 줄에 둔다', () => {
  const normalized = normalizeMentorAnswerText('작품 설명입니다.\n·\n원문: [작품](https://www.science.go.kr/example)');
  assert.equal(normalized, '작품 설명입니다.\n• 원문: [작품](https://www.science.go.kr/example)');
  assert.doesNotMatch(normalized, /\n\s*원문:/);
});

test('전람회 참고는 연구윤리를 먼저 안내하고 주제 탐색 단계 안전 안내를 제외한다', () => {
  assert.match(SCIENCE_FAIR_ANSWER_FORMAT, /연구 윤리 안내 제목.*굵고 붉게 표시합니다/);
  assert.doesNotMatch(SCIENCE_FAIR_ANSWER_FORMAT, /안전사고|대회 규정|입상 자격|출품 제외/);
  assert.match(SCIENCE_FAIR_ANSWER_FORMAT, /각 작품 선택 버튼은 작품 제목을 표시/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /선택한 작품 한 편과 학생의 기존 주제를 연결/);
});

test('선택 작품 후속 답변은 지정 문단 구조와 네 개의 고정 소제목을 사용한다', () => {
  const headings = [
    '선택한 작품의 핵심 내용',
    '우리 팀 주제와의 연결 지점',
    '새롭게 생각해 볼 연구 방향',
    '일반고에서 가능한 발전 방향'
  ];
  for (const heading of headings) assert.ok(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE.includes(`**${heading}**`));
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /학생 이름을 부르는 서론을 한 문장/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /실제 확인된 작품 설명의 구체적 재료/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /원래 주제만 보고도 할 수 있는 일반 질문과 구분합니다/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /위 질문을 학교에서 탐구 가능한 수준으로 바꾸는 방법/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /서로 같은 내용을 반복하지 않습니다/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /서로 다른 항목 사이에도 빈 줄을 하나 둡니다/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /네 번째 영역 뒤에 학생 주제의 의미와 다음 생각할 점을 담은 마무리 문단/);
});

test('선택 작품 답변만 지정한 서론·제목·하이픈 항목 줄바꿈으로 정돈한다', () => {
  const source = '이채민 학생, 선택하신 작품을 살펴보겠습니다. 선택 작품은 전분 필름을 만든 연구입니다.\n핵심은 층 구조로 기능을 나눈 접근입니다.\n**선택한 작품의 핵심 내용**\n• 첫 번째 내용입니다.\n• 두 번째 내용입니다.\n**우리 팀 주제와의 연결 지점**\n- 연결 내용입니다.\n**새롭게 생각해 볼 연구 방향**\n- 새 질문입니다.\n**일반고에서 가능한 발전 방향**\n- 학교에서 할 수 있는 내용입니다.\n마무리 문단입니다.';
  const formatted = formatScienceFairSelectedWorkAnswer(source);

  assert.equal(formatted, '이채민 학생, 선택하신 작품을 살펴보겠습니다.\n\n선택 작품은 전분 필름을 만든 연구입니다.\n\n핵심은 층 구조로 기능을 나눈 접근입니다.\n\n**선택한 작품의 핵심 내용**\n\n- 첫 번째 내용입니다.\n\n- 두 번째 내용입니다.\n\n**우리 팀 주제와의 연결 지점**\n\n- 연결 내용입니다.\n\n**새롭게 생각해 볼 연구 방향**\n\n- 새 질문입니다.\n\n**일반고에서 가능한 발전 방향**\n\n- 학교에서 할 수 있는 내용입니다.\n\n마무리 문단입니다.');
  assert.doesNotMatch(formatted, /•/);
});

test('화면에 보인 것처럼 소제목이 문장이나 글머리표 끝에 붙은 긴 선택 답변도 실제 서버 처리 순서로 바로잡는다', () => {
  const source = '이채민 학생, 선택하신 작품을 바탕으로 우리 주제와 연결해 살펴보겠습니다. 선택하신 작품은 게 껍질에서 얻은 키토산과 카사바 전분으로 이중층 멀칭 필름을 만들고 성질을 확인한 연구입니다. 즉 서로 다른 재료를 층으로 나누어 필름의 기능을 조절한 점이 핵심입니다. 우리 팀 주제와 전분 필름이라는 재료가 닮았지만 사용 상황에는 차이가 있습니다. **선택한 작품의 핵심 내용**\n• 키토산과 전분을 함께 사용했습니다.\n• 두 재료를 층으로 나누었습니다.\n• 필름의 여러 성질을 살펴봤습니다. **우리 팀 주제와의 연결 지점**\n• 두 연구 모두 전분 필름을 다룹니다.\n• 우리 팀은 활용 기준이 더 넓습니다. **새롭게 생각해 볼 연구 방향**\n• 바깥층을 더했을 때 성질이 달라지는지 질문할 수 있습니다. **일반고에서 가능한 발전 방향**\n• 학교에서 구하기 쉬운 재료로 바깥층 유무를 비교할 수 있습니다.\n• 모양 유지와 찢어짐을 관찰할 수 있습니다.\n\n마지막으로 우리 팀의 다음 탐구 질문을 정리합니다.';
  const formatted = stripMarkdownEmphasisArtifacts(formatScienceFairSelectedWorkAnswer(source));
  const expectedHeadings = [
    '선택한 작품의 핵심 내용',
    '우리 팀 주제와의 연결 지점',
    '새롭게 생각해 볼 연구 방향',
    '일반고에서 가능한 발전 방향'
  ];

  for (const heading of expectedHeadings) {
    assert.ok(formatted.includes(`[[BOLD]]${heading}[[/BOLD]]`));
    assert.match(formatted, new RegExp(`\\n\\n\\[\\[BOLD\\]\\]${heading}\\[\\[\\/BOLD\\]\\]\\n\\n- `));
  }
  assert.match(formatted, /^이채민 학생,[^\n]+\n\n선택하신 작품은/);
  assert.match(formatted, /연구입니다\.\n\n즉 서로 다른 재료/);
  assert.match(formatted, /- 키토산과 전분을 함께 사용했습니다\.\n\n- 두 재료를 층으로 나누었습니다\./);
  assert.match(formatted, /관찰할 수 있습니다\.\n\n마지막으로 우리 팀/);
  assert.doesNotMatch(formatted, /•|\*\*/);
});

test('사용자가 보낸 상세 샘플 원칙이 선택 작품 후속 답변 지침에 우선 반영된다', () => {
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /학생 이름을 부르는 서론을 한 문장/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /작품의 핵심 접근을 요약하는 짧은 문단을 별도로 씁니다/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /키토산과 카사바 전분/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /이중층 생분해성 멀칭필름/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /다른 생분해성 재료층을 더하면 형태 유지/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /찢어짐 저항/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /전분 필름 바깥에 다른 생분해성 재료층을 더하면 형태 유지나 찢어짐 저항이 달라질까요\?/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /이 질문이 선택작의 이중층 구성에서 나왔음/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /원래 주제만 보고도 할 수 있는 일반 질문과 구분합니다/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /바깥층 유무나 재료 종류 등 우선 한 가지 차이/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /형태 유지, 구부렸을 때의 느낌, 쉽게 찢어지는 정도/);
});

test('선택 작품 후속 형식은 학생 예시처럼 친근한 서론과 구체적인 발전 설명을 포함한다', () => {
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /학생 이름을 부르는 서론을 한 문장/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /키토산과 카사바 전분/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /이중층 생분해성 멀칭필름/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /전분 필름 바깥에 다른 생분해성 재료/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /찢어짐 저항/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /학교에서 구할 수 있는 생분해성 재료/);
  assert.match(SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, /새롭게 생각해 볼 연구 방향/);
});

test('선택지 후속 응답에서 첨부가 없다는 불필요한 안내를 제거하고 실제 답변은 보존한다', () => {
  const answer = '채민 학생, 첨부 텍스트가 비어 있어 이번 답변에는 추가 프로젝트 자료를 반영하지 못했습니다. 대신 현재 주제인 「플라스틱 대체제 전분 필름 활용 가능성」을 검증 가능한 연구 질문으로 좁히는 방법을 정리해 드리겠습니다. 먼저 비교하려는 전분 종류와 필름 특성의 관계를 질문으로 표현해 보세요.';
  const cleaned = removeOptionalAttachmentDisclosure(answer);
  assert.doesNotMatch(cleaned, /첨부 텍스트가 비어|추가 프로젝트 자료를 반영하지 못/);
  assert.doesNotMatch(cleaned, /대신 현재 주제/);
  assert.match(cleaned, /^채민 학생, 현재 주제인/);
  assert.match(cleaned, /검증 가능한 연구 질문으로 좁히는 방법/);
  assert.match(cleaned, /비교하려는 전분 종류/);
});

test('연구윤리와 각 작품 소개는 빈 줄로 분리하고 문구 제거기가 줄바꿈을 보존한다', () => {
  const source = '이채민 학생, 전국과학전람회 출품작 중 우리 팀 주제와 연결해 참고할 수 있는 작품을 찾아보았습니다. [[BOLD]][[RED]]※ 연구 윤리 안내 ※[[/RED]][[/BOLD]] [[BOLD]][[RED]]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구 윤리 위반입니다. 선행 연구나 참고 자료를 활용할 때는 반드시 정확한 출처를 밝히고, 여러분만의 탐구 과정과 결과를 담아 작성해야 합니다.[[/RED]][[/BOLD]] [[BOLD]]1. 2025년 · 화학 · 우수상[[/BOLD]] 전분 종류에 따른 흡착 필름 연구 원문: [작품 원문](https://www.science.go.kr/example) [[BOLD]]2. 2020년 · 산업및에너지 · 우수상[[/BOLD]] 쌀필름 캡슐피막 연구';
  const cleaned = removeOptionalAttachmentDisclosure(source);
  const normalized = normalizeMentorAnswerText(cleaned);
  assert.match(normalized, /찾아보았습니다\.\n\n\[\[BOLD\]\]\[\[RED\]\]※ 연구 윤리 안내 ※/);
  assert.match(normalized, /작성해야 합니다\.[\s\S]*?\[\[\/RED\]\]\[\[\/BOLD\]\]\n\n\[\[BOLD\]\]1\. 2025년 · 화학 · 우수상/);
  assert.match(normalized, /흡착 필름 연구\n• 원문:/);
  assert.match(normalized, /\n\n\[\[BOLD\]\]2\. 2020년 · 산업및에너지 · 우수상/);
  assert.doesNotMatch(cleaned, /첨부.*(?:없|비어).*반영하지 못/);
});

test('제목만 저장된 예전 답변도 빈 화면 대신 정중한 안내 항목을 보여준다', () => {
  const recovered = ensureTopicReviewHasSections('**적합한 점**\n\n**보완이 필요한 점**\n\n**다음 점검 질문(우선 1~2개부터 답해 주세요)**', '김민지');
  assert.match(recovered, /^민지 학생,/);
  assert.match(recovered, /\*\*적합한 점\*\*\n\n•/);
  assert.match(recovered, /\*\*보완이 필요한 점\*\*\n\n•/);
  assert.match(recovered, /\*\*다음 점검 질문\*\*\n\n•/);
  assert.doesNotMatch(recovered, /다음 점검 질문\(/);
});

test('서문에서는 성을 빼고 학생의 이름만 친근하게 부른다', () => {
  const fullNameIntro = formatTopicReview(JSON.stringify({
    intro: '김민지 학생, 이 주제는 탐구 가치가 있습니다.',
    fit: ['비교 기준이 분명합니다.'],
    improvements: ['주제 범위를 조금 더 좁히시면 좋겠습니다.'],
    nextQuestions: ['무엇이 가장 궁금하신가요?'],
    closing: '차근차근 구체화해 보시면 좋겠습니다.'
  }), '김민지');
  const bareIntro = formatTopicReview(JSON.stringify({
    intro: '주제의 적합성이 높습니다.', fit: [], improvements: [], nextQuestions: [], closing: ''
  }), '김민지');
  const compoundSurname = formatTopicReview(JSON.stringify({
    intro: '남궁민지 학생, 주제의 적합성을 검토했습니다.', fit: [], improvements: [], nextQuestions: [], closing: ''
  }), '남궁민지');

  assert.match(fullNameIntro, /^민지 학생,/);
  assert.match(bareIntro, /^민지 학생,/);
  assert.match(compoundSurname, /^민지 학생,/);
  assert.doesNotMatch(fullNameIntro, /^김민지 학생,/);
  assert.doesNotMatch(compoundSurname, /^남궁민지 학생,/);
});
