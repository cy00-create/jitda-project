export const STRUCTURED_ANSWER_FORMAT_RULES = `
[필수 화면 출력 및 문단 구성]
- 답변 형식 안내가 지정되면 해당 순서와 고정 소제목을 정확히 따르고, 이전 형식 예시를 섞지 않습니다.
- 소제목은 반드시 **굵은 글씨**로 표시하고 독립된 줄에 둡니다. 소제목 앞뒤에는 빈 줄을 둡니다. #, ##, ### 제목 문법은 출력하지 않습니다.
- 별표 기호 자체는 화면에 노출하지 않고 굵은 글씨로 렌더링합니다.
- 소제목을 앞 문장 끝에 붙이거나 글머리 항목 속에 넣지 않습니다. 소제목 바로 아래 본문은 새 문단에서 시작합니다.
- 서로 다른 주요 내용은 별도 문단이나 별도 • 항목으로 분리합니다. 긴 문단에 작품 설명·학생 연구와의 연결·질문·발전 방향을 섞지 않습니다.
- 독립된 주요 질문·발전 방향은 • 항목으로, 그 항목을 구체화하는 하위 설명만 들여쓴 - 항목으로 표시합니다. 상·하위 내용을 같은 수준으로 나열하지 않습니다.
- 제목 아래 의미 없는 도입 문장을 반복하지 않습니다. 연구 질문과 발전 방향은 서로 다른 내용으로 작성하고 중복하지 않습니다.
- 답변의 세부 형식은 요청별로 지정된 최신 형식 안내를 우선합니다. 이전 응답 형식 예시를 그대로 답하지 않습니다.
- 답변의 주요 영역은 각각 독립된 굵은 소제목으로 구분하고, 본문과 분리합니다. 전람회 답변은 서문, 연구윤리, 작품 목록, 새 연구 질문 방향, 일반고 발전 방향의 역할을 섞지 않습니다.
- 소제목은 Markdown 굵게 표시(**소제목**) 문법으로만 표시합니다. 이 서식은 화면에서 굵은 글씨로 렌더링되며 별표 문자가 그대로 보이지 않습니다. #, ##, ### Markdown 제목 문법은 절대 사용하지 않습니다.
- 모든 소제목은 독립된 줄에 놓고 제목 앞뒤에는 빈 줄을 둡니다. 소제목을 앞 문장 끝이나 글머리 항목 안에 붙이지 않습니다.
- 출력 전 소제목 위치, 빈 줄, 상·하위 항목, 제목 역할, 내용 중복을 점검하고 형식이 맞지 않으면 수정합니다.`;

export const TOPIC_REVIEW_RESPONSE_FORMAT = `아래 형식을 순서와 제목까지 그대로 따르는 JSON 객체 하나만 출력합니다. ${STRUCTURED_ANSWER_FORMAT_RULES} intro는 질문한 학생의 성을 제외한 이름 뒤에 ‘학생,’을 붙여 부르고, closing은 정중한 경어체로 작성합니다. intro와 closing은 각각 최대 3문장만 작성합니다. 각 배열 항목은 각각 독립된 설명으로 작성하고, 서버가 항목 앞에 • 기호를 붙여 표시합니다. 제목 필드는 만들지 않습니다.
{
  "intro":"학생 이름을 부르며 주제 적합성을 평가하는 서문, 최대 3문장",
  "fit":["적합한 점과 근거를 담은 항목", "또 다른 강점과 근거"],
  "improvements":["현재 주제 자체에서 보완할 점과 이유"],
  "nextQuestions":["학생이 답해 볼 우선 점검 질문"],
  "closing":"격려와 다음 단계 안내를 담은 마무리, 최대 3문장"
}
출력 순서는 서문, ‘적합한 점’, ‘보완이 필요한 점’, ‘다음 점검 질문’, 마무리입니다. 세 소제목은 Markdown 굵게 표시 문법으로 각각 독립된 줄에 씁니다. #, ##, ###을 사용하지 않습니다. 모든 목록 항목은 각각 • 기호가 붙은 별도 항목으로 표시합니다. 모든 문장은 학생에게 직접 말하는 정중한 경어체로 작성하고, 서문에서는 질문한 학생을 성을 뺀 이름으로 ‘이름 학생,’처럼 불러 주세요. 주제에서 확인되는 장점과 학교 환경에서의 전반적인 실행 가능성을 설명합니다. ‘아직 확인하지 못한 부분’ 문구나 섹션은 절대 만들지 않습니다. 주제 선정 단계에서는 구체적인 실험 설계를 논하지 않습니다. 변인 통제, 농도·첨가물, 물·글리세린·식초, 가열·건조 시간, 반복 실험·표본 수, 인장 강도 측정 방식, 균열 기록 기준, 구체적인 측정 도구·재료, 대조군, 절차는 언급하거나 질문하지 않습니다. 실행 가능성은 학교에서 진행할 수 있는 주제인지의 높은 수준에서만 다루고, 세부 설계는 학생이 연구 계획 단계에서 요청할 때 다룹니다.`;

const FUTURE_PLAN_DETAIL = /(변인\s*통제|통제\s*변인|조작\s*변인|종속\s*변인|농도|글리세린|식초|전분\s*종류만\s*바꾸|가열|건조\s*(시간|조건)|(?:구체적|구체적인|세부)?\s*측정\s*(도구|단위|간격|방법|방식)|측정\s*(인장\s*강도|강도|방식|방법)|인장\s*강도|균열.{0,16}(기록|비교|기준)|표본\s*수|반복\s*(실험|횟수|제작)|대조군|실험\s*절차|제작\s*조건|제조\s*조건|학교에서\s*(?:사용할|쓸)\s*(?:수\s*있는\s*)?(?:측정\s*)?(?:도구|재료))/i;

function cleanText(value) {
  return String(value ?? '').replace(/\r/g, '').replace(/\*\*/g, '').trim().replace(/\s+/g, ' ');
}

function limitSentences(value, max = 3) {
  const text = cleanText(value);
  const sentences = text.match(/[^.!?。！？]+[.!?。！？]?/g) || [];
  return sentences.map((sentence) => sentence.trim()).filter(Boolean)
    .filter((sentence) => !FUTURE_PLAN_DETAIL.test(sentence)
      && !/아직\s*확인하지\s*못한\s*부분/i.test(sentence)
      && !/(?:원하시면|원하면|관련\s*사례를\s*찾아).{0,100}(?:전국\s*과학\s*전람회|과학\s*전람회|출품작).{0,100}(?:까요|볼까요|해볼까요|발전시켜\s*볼까요)/i.test(sentence))
    .slice(0, max).join(' ');
}

function reviewItems(value, max, filterFutureDetails = false) {
  const values = (Array.isArray(value) ? value : [value]).filter(Boolean).slice(0, max);
  return values.map((item) => {
    if (item && typeof item === 'object') {
      const title = cleanText(item.title);
      const detail = cleanText(item.detail ?? item.body ?? item.content);
      return [title, detail].filter(Boolean).join(': ');
    }
    return cleanText(item).replace(/^(?:[-*•]|\d+[.)])\s*/, '');
  }).filter(Boolean).filter((item) => !/아직\s*확인하지\s*못한\s*부분/i.test(item))
    .filter((item) => !filterFutureDetails || !FUTURE_PLAN_DETAIL.test(item));
}

function section(title, items, fallback) {
  return `**${title}**\n\n${items.length ? items.map((item) => `• ${item}`).join('\n') : `• ${fallback}`}`;
}

function studentGivenName(value) {
  const fullName = cleanText(value).replace(/\s*(?:학생|님)$/, '');
  if (!fullName || fullName === '학생') return fullName;
  const spacedName = fullName.match(/^[가-힣]{1,2}\s+([가-힣]{1,3})$/);
  if (spacedName) return spacedName[1];
  if (!/^[가-힣]{2,4}$/.test(fullName)) return fullName;
  const compoundSurnames = ['남궁', '황보', '제갈', '선우', '사공', '독고', '동방', '서문', '어금'];
  const compoundSurname = compoundSurnames.find((surname) => fullName.startsWith(surname) && fullName.length > surname.length);
  return [...fullName].slice(compoundSurname ? compoundSurname.length : 1).join('');
}

function addressStudent(intro, studentName) {
  const fullName = cleanText(studentName).replace(/\s*(?:학생|님)$/, '');
  const name = studentGivenName(fullName);
  let text = cleanText(intro);
  if (!name) return text;
  if (name === '학생') return text.startsWith('학생,') || /^[가-힣]{1,2}\s*[가-힣]{1,3}\s*학생[,，]/.test(text) ? text : `학생, ${text}`;
  const knownNames = [...new Set([fullName, name].filter(Boolean))];
  for (const knownName of knownNames) {
    const escaped = knownName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alreadyNamed = new RegExp(`^${escaped}(?:\\s*학생)?(?:님)?(?:[,，\\s]|$)`);
    if (alreadyNamed.test(text)) {
      return text.replace(new RegExp(`^${escaped}(?:\\s*학생)?(?:님)?\\s*[,，]?\\s*`), `${name} 학생, `);
    }
  }
  if (/^학생[,，]\s*/.test(text)) return `${name} 학생, ${text.replace(/^학생[,，]\s*/, '')}`;
  return `${name} 학생, ${text || '주제의 적합성과 탐구 가능성을 검토했습니다.'}`;
}

function renderReview(parsed, studentName = '') {
  const intro = limitSentences(addressStudent(parsed.intro || '주제의 적합성과 탐구 가능성을 검토했습니다.', studentName))
    || addressStudent('주제의 적합성과 탐구 가능성을 검토했습니다.', studentName);
  const fit = reviewItems(parsed.fit, 4, true);
  const improvements = reviewItems(parsed.improvements, 4, true);
  const questions = reviewItems(parsed.nextQuestions, 3, true);
  const closing = limitSentences(parsed.closing ?? parsed.planningHandoff ?? '주제를 다듬어 가시는 과정에서 필요한 점을 차근차근 살펴보시면 좋겠습니다.')
    || '주제를 다듬어 가시는 과정에서 필요한 점을 차근차근 살펴보시면 좋겠습니다.';

  return [
    intro,
    section('적합한 점', fit, '주제의 탐구 가치와 구체성을 확인했습니다.'),
    section('보완이 필요한 점', improvements, '현재 주제에서 추가로 보완할 항목은 확인되지 않았습니다.'),
    section('다음 점검 질문', questions, '이 주제에서 가장 확인하고 싶은 점은 무엇인가요?'),
    closing
  ].filter(Boolean).join('\n\n');
}

function removeUnknownSection(text) {
  const output = [];
  let skipping = false;
  const lines = String(text || '').split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
  const plain = line.trim().replace(/^\*\*|\*\*$/g, '').replace(/[:：]$/, '').trim();
    if (/^아직\s*확인하지\s*못한\s*부분/.test(plain)) { skipping = true; continue; }
    if (skipping && !plain) {
      let next = index + 1;
      while (next < lines.length && !lines[next].trim()) next += 1;
      const nextLine = lines[next] || '';
      const nextHeading = nextLine.trim().replace(/^\*\*|\*\*$/g, '').replace(/[:：]$/, '').trim();
      const isNextSection = /^(적합한 점|보완이 필요한 점|다음 점검 질문|마무리|마무리 문장)$/.test(nextHeading);
      const isListItem = /^(?:[-*•]|\d+[.)])\s*/.test(nextLine.trim());
      if (!isNextSection && !isListItem) skipping = false;
      if (skipping) continue;
    }
    if (skipping && /^(적합한 점|보완이 필요한 점|다음 점검 질문|마무리|마무리 문장)$/.test(plain)) skipping = false;
    if (!skipping) output.push(line);
  }
  return output.join('\n');
}

export function isTopicReviewRequest(stage, question) {
  if (stage !== '연구 주제 탐색') return false;
  return /(주제|탐구|연구).{0,40}(검토|평가|피드백|보완|적합|현실성|실행\s*가능|괜찮|어때|의견|생각|타당|수정|봐주|어떤지)|(?:검토|평가|피드백|보완).{0,25}(주제|탐구|연구)|이\s*주제.{0,24}(어때|괜찮|적합|현실적|가능|어떤지|생각)/i.test(String(question || ''));
}

export function sanitizeTopicExplorationAnswer(raw) {
  return removeUnknownSection(String(raw || '').split('\n').filter((line) => !FUTURE_PLAN_DETAIL.test(line)).join('\n'))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function removeUnconfirmedSection(raw) {
  return removeUnknownSection(String(raw || '')).replace(/\n{3,}/g, '\n\n').trim();
}

export function formatTopicReview(raw, studentName = '') {
  const text = String(raw || '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return renderReview(JSON.parse(text.slice(start, end + 1)), studentName); }
    catch {}
  }

  const lines = removeUnknownSection(text).split('\n').map((line) => line.trim()).filter(Boolean);
  const sections = { intro: [], fit: [], improvements: [], nextQuestions: [], closing: [] };
  let active = 'intro';
  for (const line of lines) {
    const heading = line.replace(/^\*\*|\*\*$/g, '').replace(/[:：]$/, '').replace(/[（(].*?[）)]/g, '').trim();
    if (/^적합한 점/.test(heading)) { active = 'fit'; continue; }
    if (/^보완이 필요한 점/.test(heading)) { active = 'improvements'; continue; }
    if (/^다음 점검 질문/.test(heading)) { active = 'nextQuestions'; continue; }
    if (/^(마무리|마무리 문장|연구 계획 단계에서 이어서 살펴볼 내용)/.test(heading)) { active = 'closing'; continue; }
    const isListItem = /^(?:[-*•]|\d+[.)])\s*/.test(line);
    if ((active === 'intro' && sections.intro.length && !isListItem) || (active === 'nextQuestions' && !isListItem)) active = 'closing';
    sections[active].push(line.replace(/^(?:[-*•]|\d+[.)])\s*/, ''));
  }
  return renderReview({
    intro: sections.intro.join(' '),
    fit: sections.fit,
    improvements: sections.improvements,
    nextQuestions: sections.nextQuestions,
    closing: sections.closing.join(' ')
  }, studentName);
}

export function ensureTopicReviewHasSections(review, studentName = '') {
  return formatTopicReview(review, studentName);
}
