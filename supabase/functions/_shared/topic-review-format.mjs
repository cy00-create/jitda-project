export const TOPIC_REVIEW_RESPONSE_FORMAT = `아래 형식을 순서와 제목까지 그대로 따르는 JSON 객체 하나만 출력합니다. intro와 closing은 각각 정중한 경어체로 최대 3문장만 작성합니다. 각 배열의 항목은 각각 독립적인 짧은 설명으로 작성하고, 서버가 항목 앞에 • 기호를 붙여 표시합니다. 제목 필드는 만들지 않습니다.
{
  "intro":"주제의 적합성과 전체 평가를 담은 서문, 최대 3문장",
  "fit":["적합한 점과 근거를 담은 항목", "또 다른 강점과 근거"],
  "improvements":["현재 주제 자체에서 보완할 점과 이유"],
  "nextQuestions":["학생이 답해 볼 우선 점검 질문"],
  "closing":"격려와 다음 단계 안내를 담은 마무리, 최대 3문장"
}
출력 순서는 서문, ‘적합한 점’, ‘보완이 필요한 점’, ‘다음 점검 질문’, 마무리입니다. 세 제목은 굵게 표시하며, 제목을 바꾸거나 다른 제목·중간 제목을 추가하지 않습니다. 항목은 문장을 한 덩어리로 이어 쓰지 말고 각각 • 기호가 붙은 별도 항목으로 표시합니다. 모든 문장은 학생에게 직접 말하는 정중한 경어체로 작성하고, 반말이나 메모체는 사용하지 않습니다. 주제에서 확인되는 장점과 근거는 충분히 설명합니다. 보완점과 미확인 사항을 중복하지 말고, ‘아직 확인하지 못한 부분’ 섹션은 만들지 않습니다. 지금 단계 너머의 변인 통제, 농도·첨가물, 가열·건조 조건, 측정 도구·단위·간격, 표본 수, 반복 횟수, 대조군, 세부 절차는 질문하거나 나열하지 말고 계획 단계에서 다룬다고 마무리에 짧게 연결합니다.`;

const FUTURE_PLAN_DETAIL = /(변인\s*통제|통제\s*변인|조작\s*변인|종속\s*변인|농도|글리세린|식초|가열|건조\s*(시간|조건)|측정\s*(도구|단위|간격|방법)|표본\s*수|반복\s*(실험|횟수)|대조군|실험\s*절차|제작\s*조건)/i;

function cleanText(value) {
  return String(value ?? '').replace(/\r/g, '').trim().replace(/\s+/g, ' ');
}

function limitSentences(value, max = 3) {
  const text = cleanText(value);
  const sentences = text.match(/[^.!?。！？]+[.!?。！？]?/g) || [];
  return sentences.map((sentence) => sentence.trim()).filter(Boolean).slice(0, max).join(' ');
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
  }).filter(Boolean).filter((item) => !filterFutureDetails || !FUTURE_PLAN_DETAIL.test(item));
}

function section(title, items, fallback) {
  return `**${title}**\n${items.length ? items.map((item) => `• ${item}`).join('\n') : `• ${fallback}`}`;
}

function renderReview(parsed) {
  const intro = limitSentences(parsed.intro || '주제의 적합성과 탐구 가능성을 검토했습니다.');
  const fit = reviewItems(parsed.fit, 4);
  const improvements = reviewItems(parsed.improvements, 4, true);
  const questions = reviewItems(parsed.nextQuestions, 3);
  const closing = limitSentences(parsed.closing ?? parsed.planningHandoff ?? '주제를 구체화해 가시는 과정에서 필요한 부분을 차근차근 살펴보시면 좋겠습니다.');

  return [
    intro,
    section('적합한 점', fit, '주제의 탐구 가치와 구체성을 확인했습니다.'),
    section('보완이 필요한 점', improvements, '현재 주제에서 추가로 보완할 항목은 확인되지 않았습니다.'),
    section('다음 점검 질문', questions, '이 주제에서 가장 확인하고 싶은 점은 무엇인가요?'),
    closing
  ].filter(Boolean).join('\n\n');
}

export function formatTopicReview(raw) {
  const text = String(raw || '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return renderReview(JSON.parse(text.slice(start, end + 1)));
    } catch {}
  }

  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const sections = { intro: [], fit: [], improvements: [], nextQuestions: [], closing: [] };
  let active = 'intro';
  for (const line of lines) {
    const heading = line.replace(/^#{1,4}\s*/, '').replace(/^\*\*|\*\*$/g, '').replace(/[:：]$/, '').trim();
    if (/^적합한 점$/.test(heading)) { active = 'fit'; continue; }
    if (/^보완이 필요한 점$/.test(heading)) { active = 'improvements'; continue; }
    if (/^다음 점검 질문$/.test(heading)) { active = 'nextQuestions'; continue; }
    if (/^(마무리|마무리 문장|연구 계획 단계에서 이어서 살펴볼 내용)$/.test(heading)) { active = 'closing'; continue; }
    const item = line.replace(/^(?:[-*•]|\d+[.)])\s*/, '');
    const isListItem = /^(?:[-*•]|\d+[.)])\s*/.test(line);
    if (active === 'intro' && sections.intro.length && !isListItem) active = 'closing';
    if (active === 'nextQuestions' && !isListItem) active = 'closing';
    sections[active].push(item);
  }
  return renderReview({
    intro: sections.intro.join(' '),
    fit: sections.fit,
    improvements: sections.improvements,
    nextQuestions: sections.nextQuestions,
    closing: sections.closing.join(' ')
  });
}

export function ensureTopicReviewHasSections(review) {
  return formatTopicReview(review);
}
