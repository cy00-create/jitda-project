export const TOPIC_REVIEW_RESPONSE_FORMAT = `학생 이름을 부르는 자연스럽고 따뜻한 서문 2~3문장으로 확정 주제의 적합성과 장점을 먼저 설명한 뒤, 아래 JSON 객체 하나만 출력합니다. 모든 문장은 학생에게 직접 건네는 정중한 경어체로 작성하고, 반말이나 메모체는 사용하지 않습니다. 각 항목은 제목과 설명을 가진 객체로 작성합니다.
{
  "intro":"학생 이름을 부르는 경어체 서문 2~3문장",
  "fit":[{"title":"적합한 점의 핵심을 담은 짧은 제목","detail":"주제에서 확인되는 장점과 근거를 충분히 설명하는 경어체 문단"}],
  "improvements":[{"title":"보완점의 핵심을 담은 짧은 제목","detail":"현재 주제 자체에서 보완할 점과 그 이유를 구체적으로 설명하는 경어체 문단"}],
  "nextQuestions":[{"title":"질문의 요지를 담은 짧은 제목","detail":"학생이 이어서 생각해 볼 우선 질문을 경어체로 제시"}],
  "planningHandoff":"후속 세부 설계는 연구 계획 수립 단계에서 다룬다는 짧은 경어체 연결 문장"
}
보완점과 미확인 사항을 별도 섹션으로 중복하지 않습니다. ‘아직 확인하지 못한 부분’ 필드와 섹션은 만들지 않습니다. 지금 단계 너머의 변인 통제, 농도·첨가물, 가열·건조 조건, 측정 도구·단위·간격, 표본 수, 반복 횟수, 대조군, 세부 절차를 주제 탐색 단계에서 질문하거나 나열하지 말고 계획 단계에서 다룬다고만 연결합니다. 현재 단계의 적합성과 좋은 점은 유지하고, 항목별 설명을 충분히 제공하며 전체를 3~4문장으로 제한하지 않습니다.`;

const FUTURE_PLAN_DETAIL = /(변인\s*통제|통제\s*변인|조작\s*변인|종속\s*변인|농도|글리세린|식초|가열|건조\s*(시간|조건)|측정\s*(도구|단위|간격|방법)|표본\s*수|반복\s*(실험|횟수)|대조군|실험\s*절차|제작\s*조건)/i;

function cleanParagraph(value) {
  return String(value ?? '').replace(/\r/g, '').trim().replace(/\n{2,}/g, '\n').replace(/\n/g, ' ');
}

function reviewItems(value, limit, sectionTitle) {
  const values = (Array.isArray(value) ? value : [value]).filter(Boolean).slice(0, limit);
  return values.map((item, index) => {
    if (item && typeof item === 'object') {
      return {
        title: cleanParagraph(item.title) || `${sectionTitle} ${index + 1}`,
        detail: cleanParagraph(item.detail ?? item.body ?? item.content)
      };
    }
    return { title: `${sectionTitle} ${index + 1}`, detail: cleanParagraph(item) };
  }).filter((item) => item.detail);
}

export function formatTopicReview(raw) {
  const text = String(raw || '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) {
    if (!text) return '';
    const normalized = text.split('\n').map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      return /^(\*\*[^*]+\*\*|#{1,4}\s+.+|적합한 점|보완이 필요한 점|다음 점검 질문|연구 계획 수립 단계에서 확인)$/.test(trimmed)
        ? `**${trimmed.replace(/^#+\s*/, '').replace(/^\*\*|\*\*$/g, '')}**`
        : trimmed;
    }).join('\n');
    return `**주제 검토 의견**\n\n${normalized}`;
  }

  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    const intro = cleanParagraph(parsed.intro);
    const fit = reviewItems(parsed.fit, 3, '적합한 점');
    const improvements = reviewItems(parsed.improvements, 3, '보완할 점').filter((item) => !FUTURE_PLAN_DETAIL.test(`${item.title} ${item.detail}`));
    const questions = reviewItems(parsed.nextQuestions, 2, '다음 점검 질문');
    const paragraphs = [];
    if (intro) paragraphs.push(`**먼저 살펴본 점**\n${intro}`);
    fit.forEach((item) => paragraphs.push(`**${item.title}**\n${item.detail}`));
    improvements.forEach((item) => paragraphs.push(`**${item.title}**\n${item.detail}`));
    questions.forEach((item, index) => paragraphs.push(`**다음 점검 질문 ${index + 1}**\n${item.detail}`));
    const handoff = cleanParagraph(parsed.planningHandoff);
    if (handoff) paragraphs.push(`**연구 계획 단계에서 이어서 살펴볼 내용**\n${handoff}`);
    return paragraphs.join('\n\n') || '**주제 검토 의견**\n\n주제를 검토했습니다.';
  } catch {
    return `**주제 검토 의견**\n\n${text}`;
  }
}

export function ensureTopicReviewHasSections(review) {
  let output = String(review || '').trim();
  if (!/적합한 점/.test(output)) output += '\n\n**적합한 점**\n확정하신 주제의 탐구 가치와 구체성을 운영지침에 따라 검토했습니다.';
  if (!/보완이 필요한 점/.test(output) && !/보완할 점/.test(output)) output += '\n\n**보완이 필요한 점**\n현재 주제 설명에서 추가로 보완할 항목은 확인되지 않았습니다.';
  if (!/다음 점검 질문/.test(output)) output += '\n\n**다음 점검 질문**\n이 주제에서 가장 확인하고 싶은 점은 무엇인가요?';
  return output;
}
