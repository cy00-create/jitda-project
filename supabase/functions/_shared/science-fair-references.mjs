import { STRUCTURED_ANSWER_FORMAT_RULES } from './topic-review-format.mjs';

const SEARCH_URL = 'https://www.science.go.kr/mps/1079/bbs/423/moveBbsNttList.do';
const DETAIL_URL = 'https://www.science.go.kr/mps/1079/bbs/423/moveBbsNttDetail.do';
const STOP_WORDS = new Set(['연구', '주제', '탐구', '활용', '가능성', '개발', '관한', '대한', '영향', '분석', '특성', '비교', '통한', '방법', '학생', '학교', '수준', '어떤', '대한', '관련', '대체제']);

export const SCIENCE_FAIR_REFERENCE_CHARTER = `
[연구 주제 탐색 단계의 전국과학전람회 선행작 참고 및 연구윤리 보충 헌장]
이 규칙은 최종운영지침과 함께 항상 적용합니다. 학생 주제와 관련성이 높은 공식 전국과학전람회 출품작이 실제 검색으로 확인되면, 이를 독창성·연구 수준을 비교해 생각할 참고 사례로 제안할 수 있습니다. 검색을 시작하기 전에 학생에게 참고 사례 탐색을 원하는지 선택권을 줍니다. 이 선택지는 챗봇 메시지 아래 버튼으로 표시하며, 대화 본문에 선택 권유 문장을 넣지 않습니다. 학생이 버튼을 누르거나, AI가 제안한 참고작 탐색을 직접 이어서 질문하면 명확한 동의로 간주하고 바로 답합니다. 학생이 AI가 먼저 제안한 주제 발전 방향·참고자료·방법의 학교 수준 조정 등을 선택해 후속 질문하면, AI 자신의 제안도 유효한 대화 맥락입니다. “학생이 먼저 아이디어·방법·자료를 제시해야 한다”는 고정 안내로 돌려보내지 말고, 이전 AI 제안을 실제로 수행·설명해 학생 질문에 답합니다. AI가 제안한 내용은 학생이 직접 수행한 사실로 꾸며 말하지 않고, 참고 제안임을 구분합니다. 학생이 동의하기 전에는 작품 제목·수상 내역을 말하거나 유사작을 찾았다고 암시하지 않습니다. 동의한 뒤 검색 결과가 확인되면 제목·연도와 검증 가능한 연구 방향을 간결히 소개합니다.
출품작의 제목만 보고 방법·결과·완성도를 추정하지 않습니다. 공식 상세 페이지에서 실제 확인한 설명과 원문을 구분해 요약하고, 확인한 작품마다 [작품 제목](공식 상세 URL) 형식의 클릭 가능한 마크다운 링크로 제시합니다. 화면에서는 링크가 새 탭으로 열립니다. 첨부 원문을 읽지 못했으면 읽었다고 말하지 말고, 상세 페이지에서 확인한 요약만 바탕으로 설명합니다. 검색 결과가 없거나 검색에 실패하면 작품이 없다고 단정하거나 사례를 만들어내지 않습니다.
출품작의 질문·설계·절차·자료·결과를 복사하거나 그대로 재현하도록 제안하지 않습니다. 기존 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다. 출품작은 새 질문을 떠올리는 참고자료로만 사용하고 출처를 표시합니다. 이 단계에서는 연구윤리 안내 외의 부가 주의를 덧붙이지 않습니다. 수상작이라는 이유만으로 과학적 타당성이나 우수성을 단정하지 않습니다.

[선행연구 선택 후 연구 심화 필수 원칙]
학생이 선택한 출품작을 바탕으로 후속 연구 방향을 제안할 때에는 반드시 그 작품의 확인된 구체적 내용에서 출발합니다.
1. 학생의 원래 주제만 보아도 똑같이 할 수 있는 일반적인 심화 의견은 선행연구 기반 제안으로 내지 않습니다. 선택 작품의 구체적인 재료, 연구 방법, 기능, 비교 관점 가운데 적어도 하나를 명시하고 새 제안과 연결합니다.
2. 선택 작품이 기존 연구와 구별되는 핵심 접근이 무엇인지 먼저 파악한 다음, 그 아이디어를 학생 주제에 적용하거나 변형할 가능성과 두 연구의 공통점·차이점을 설명합니다. 작품의 목적·방법·절차를 그대로 복제하라고 하지 않습니다.
3. ‘새 연구 질문 방향’에는 선택 작품의 어떤 재료·기능·방법·비교 관점에서 아이디어를 얻었는지 밝히고, 그 때문에 새로 생기는 질문을 질문 형태로 제시합니다. 선택하지 않은 작품에도 똑같이 붙일 수 있는 일반 질문은 금지합니다.
4. ‘일반고에서 가능한 발전 방향’은 바로 앞의 새 질문을 학교에서 수행 가능한 수준으로 좁힙니다. 선택 작품의 아이디어 중 유지할 부분과 단순화·변형할 부분, 학교에서 가능한 재료·기자재로 바꾸는 방향을 설명합니다. 원래 주제의 일반적인 실행 방법을 반복하지 않습니다.
5. 답변 전 선택한 작품의 구체 정보가 실제로 제공되었는지, 질문이 그 정보에서 비롯되었는지, 일반적인 피드백에 머물지 않았는지 점검합니다. 작품 상세가 확인되지 않으면 선택 작품에서 영감을 얻었다고 가장하지 말고 그 한계를 밝힙니다.`;

export const SCIENCE_FAIR_ANSWER_FORMAT = `
[전람회 참고 답변 서식]
${STRUCTURED_ANSWER_FORMAT_RULES}
답변의 소제목은 Markdown 굵게 문법 **소제목**으로 표시되는 독립된 제목 줄로 작성합니다. #, ##, ### 제목 문법은 절대 사용하지 않습니다. 화면에 별표 기호를 직접 노출하지 말고, 소제목 앞뒤에 빈 줄을 둡니다.
출품작은 공식 상세 페이지 링크를 반드시 [작품 제목](실제 공식 URL) 형태로 씁니다. URL을 지어내지 않습니다. 답변 순서는 학생 이름을 부르는 짧은 문단, 연구윤리 안내, 관련 작품 3~4개의 목록입니다. 연구윤리 안내는 굵은 글씨 소제목으로 독립된 줄에 두고 작품 목록보다 먼저 별도 문단으로 씁니다. 핵심 경고는 [[BOLD]][[RED]]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다.[[/RED]][[/BOLD]]로 표시합니다. 검색 결과가 부족하면 확인된 작품만 소개하고, 관련성이 낮은 사례를 억지로 채우거나 만들지 않습니다. 각 작품 제목도 굵은 글씨로 독립된 줄에 표시하고, 연도·분야·확인된 수상·쉬운 설명·주제와 닮은 점·원문 링크를 읽기 쉬운 문단으로 나눕니다. 작품 설명은 공식 요약문을 복사하지 말고 고등학교 1~2학년이 이해할 수 있는 쉬운 말로 다시 씁니다. 작품마다 학생 주제와 실제로 겹치는 재료·대상·기능·비교 성질이 무엇인지 한 문장으로 설명합니다. 원문 라벨과 링크는 굵게 표시하지 않습니다. 목록 답변에서는 발전 방향을 미리 길게 풀지 않습니다. 각 작품 선택 버튼은 작품 제목을 표시하고 선택된 제목을 시스템에 전달합니다. 제목에는 #, ##, ### Markdown 문법을 사용하지 않습니다.`;

function decodeHtml(value) {
  return String(value || '').replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));
}

function textOnly(html) {
  return decodeHtml(String(html || '').replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?\s*>|<\/(?:p|div|li|tr|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')).replace(/[\t\f\v ]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

export function scienceFairSearchTerms(topic, studentMessage = '') {
  const words = `${topic || ''} ${studentMessage || ''}`.match(/[가-힣A-Za-z0-9]{2,}/g) || [];
  let unique = [...new Set(words.map((word) => word.trim()).filter((word) => word.length >= 2 && !STOP_WORDS.has(word)))];
  const topicText = String(topic || '').toLocaleLowerCase();
  if (/전분|스타치/.test(topicText) && /필름/.test(topicText)) {
    unique = unique.filter((word) => !['플라스틱', '대체제'].includes(word));
    for (const expanded of ['쌀필름', '생분해성', '물성', '흡착']) if (!unique.includes(expanded)) unique.push(expanded);
  }
  return unique.slice(0, 3);
}

export function wantsScienceFairReferences(question, previousAssistantMessage = '') {
  const previous = String(previousAssistantMessage || '');
  const answer = String(question || '').trim();
  const explicitInquiry = /(?:전국\s*과학\s*전람회|과학\s*전람회).{0,50}(?:출품작|작품).{0,70}(?:뭐|무엇|어떤|있었|찾|알려|보여|요약|추천|관련|목록)|(?:출품작|작품).{0,50}(?:전분|필름|주제|우리\s*연구|우리\s*주제).{0,45}(?:뭐|무엇|어떤|있었|찾|알려|보여|요약|추천|관련|목록)|(?:뭐|무엇|어떤|있었|찾|알려|보여|요약|추천).{0,45}(?:전국\s*과학\s*전람회|과학\s*전람회|출품작)/i.test(answer);
  if (explicitInquiry) return true;
  if (/(?:전국\s*과학\s*전람회|과학\s*전람회).{0,70}(?:출품작|작품)/i.test(answer)
    && /(?:뭐\s*뭐|무엇|어떤|있었|찾아|알려|요약|추천|목록)/i.test(answer)) return true;
  if (!/(전국과학전람회|과학전람회\s*출품작|출품작\s*참고|선행\s*출품작)/.test(previous)) return false;
  const previousOfferedChoice = /(원하시면|원하시면.*(?:찾|살펴|비교|확인)|참고(?:해|할).*?(?:까요|볼)|수준을\s*높|새로운\s*질문|학교.*(?:수준|수행)|찾아볼까요)/s.test(previous);
  if (!previousOfferedChoice) return false;
  const explicitYes = /^(?:(?:네|예|응|좋아|좋아요|그래|그래요|해줘|해주세요|부탁해|부탁드려요|찾아줘|보여줘|알려줘|원해요|희망해요|보고\s*싶어요|궁금해요|그렇게\s*해줘)[,，\s]*(?:출품작|관련\s*사례|전람회|찾아줘|보여줘|알려줘|요약해줘|그렇게\s*해줘)?)[.!?。！？\s]*$/i.test(answer);
  const answerYes = /(찾아보고\s*싶|살펴보고\s*싶|참고하고\s*싶|알아보고\s*싶|찾아\s*주세요|찾아줘|요약해\s*주세요|원합니다|원해요|희망합니다|좋아요|좋겠습니다)/i.test(answer);
  return explicitYes || answerYes;
}

export function isScienceFairConsentPrompt(message) {
  const text = String(message || '');
  return /(?:동의|원하는지).{0,24}(?:확인|선택|먼저).{0,35}(?:아래|버튼|참고\s*사례|탐색)|(?:아래|버튼).{0,35}(?:동의|참고\s*사례|탐색)/i.test(text);
}

export function selectScienceFairReference(references, selectedTitle) {
  const target = String(selectedTitle || '').trim().toLocaleLowerCase();
  if (!target) return [];
  const exact = (references || []).find((item) => String(item.title || '').trim().toLocaleLowerCase() === target);
  if (exact) return [exact];
  const partial = (references || []).find((item) => {
    const title = String(item.title || '').trim().toLocaleLowerCase();
    return title.includes(target) || target.includes(title);
  });
  return partial ? [partial] : [];
}

export function ensureScienceFairEthicsLead(answer, studentName = '') {
  const name = String(studentName || '').replace(/\s*(?:학생|님)$/, '').trim();
  let text = String(answer || '')
    .replace(/\*\*([^*\n]+)\*\*/g, '[[BOLD]]$1[[/BOLD]]')
    .replace(/\*\*/g, '').trim();
  text = text.replace(/(?:전국\s*과학\s*전람회|대회)\s*(?:규칙|규정).{0,70}(?:출품|입상|취소)[^.!?。！？]*[.!?。！？]?/gi, '');
  text = text.replace(/(?:출품\s*(?:제외|금지)|입상\s*(?:제외|취소)|취소\s*대상)[^.!?。！？]*[.!?。！？]?/gi, '');
  text = text.split(/(?<=[.!?。！？])\s+/)
    .filter((sentence) => !/이미\s*공개된.{0,110}(?:연구윤리\s*위반|복제.{0,12}재현)/i.test(sentence)
      && !/(?:전국\s*과학\s*전람회|대회).{0,35}(?:규정|규칙|입상\s*자격).{0,50}(?:출품|입상|취소|제외)/i.test(sentence)
      && !/(?:출품\s*(?:제외|금지)|입상\s*(?:제외|취소)|취소\s*대상)/i.test(sentence))
    .join(' ').trim();
  text = text.replace(/^(?:#{1,4}\s*)?(?:연구\s*윤리(?:\s*안내)?\s*[:：]?\s*)/i, '');
  text = text.replace(/^\[\[BOLD\]\](?:연구\s*윤리(?:\s*안내)?)[\s\S]*?\[\[\/BOLD\]\]\s*/i, '');
  if (name) text = text.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*학생[,，]?\\s*`), '');
  const salutation = name ? `${name} 학생, 관련 작품은 새 연구 질문을 찾기 위한 참고 자료로 살펴보겠습니다.` : '관련 작품은 새 연구 질문을 찾기 위한 참고 자료로 살펴보겠습니다.';
  const ethics = '[[BOLD]]연구 윤리 안내[[/BOLD]]\n\n[[BOLD]][[RED]]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다.[[/RED]][[/BOLD]]';
  return [salutation, ethics, text].filter(Boolean).join('\n\n');
}

export function parseScienceFairSearchResults(html, queryTerm = '') {
  const results = [];
  const rows = String(html || '').match(/<tbody\b[^>]*class=["'][^"']*singlerow[^"']*["'][^>]*>[\s\S]*?<\/tbody>/gi) || [];
  for (const row of rows) {
    const link = row.match(/onclick=["']fn_moveBbsNttDetail\(["']?(\d+)["']?,\s*["']?(\d*)["']?\)["']/i);
    const titleMatch = row.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
    if (!link || !titleMatch) continue;
    const title = textOnly(titleMatch[1]).replace(/\s+/g, ' ').trim();
    if (!title || /^\(지도논문\)/i.test(title)) continue;
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => textOnly(match[1]).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const haystack = `${title} ${textOnly(row)}`.toLocaleLowerCase();
    const term = String(queryTerm || '').toLocaleLowerCase();
    const relevance = term && haystack.includes(term) ? (title.toLocaleLowerCase().includes(term) ? 3 : 1) : 0;
    results.push({
      id: link[1], title,
      year: cells.find((cell) => /^20\d{2}$/.test(cell)) || '',
      field: cells.find((cell) => /^(화학|물리|생물|지구및환경|환경|산업및에너지|식물|동물|지구과학|공업|농림수산)$/.test(cell)) || '',
      award: cells.find((cell) => /(상$|상,|등급|표창|기타$)/.test(cell)) || '',
      url: `${DETAIL_URL}?nttSn=${encodeURIComponent(link[1])}`,
      relevance, matchedTerms: term && haystack.includes(term) ? [String(queryTerm)] : []
    });
  }
  return results;
}

export function extractScienceFairDetail(html, title) {
  const clean = textOnly(html);
  const location = clean.lastIndexOf(String(title || ''));
  if (location < 0) return '';
  const afterTitle = clean.slice(location + String(title).length);
  const end = afterTitle.search(/첨부파일|이전글|다음글|연관사이트 보기/);
  const section = (end >= 0 ? afterTitle.slice(0, end) : afterTitle).replace(/사전예약 하러가기/g, '').trim();
  const awardLine = section.match(/수상\s+(?:대통령상|국무총리상|특별상|특상|최우수상|우수상|장려상|노력상|등급\s*외|\d+등급(?:\([^)]*\))?)/);
  const summaryStart = awardLine ? awardLine.index + awardLine[0].length : 0;
  const summary = section.slice(summaryStart).replace(/^(?:지도교사|수상자|학교|대회명)\s*[^\n]*\n?/g, '').replace(/\s+/g, ' ').trim();
  return summary.length >= 35 ? summary.slice(0, 850) : '';
}

export async function fetchScienceFairReferences(topic, studentMessage = '', fetcher = fetch) {
  const terms = scienceFairSearchTerms(topic, studentMessage);
  if (!terms.length) return [];
  const byId = new Map();
  const searchJobs = terms.flatMap((term) => [1, 2, 3, 4, 5].map((page) => ({ term, page })));
  await Promise.all(searchJobs.map(async ({ term, page }) => {
    try {
      const url = new URL(SEARCH_URL);
      url.search = new URLSearchParams({ searchKrwd2: 'entry', searchCnd: 'nttCn', searchKrwd: term, page: String(page) }).toString();
      const response = await fetcher(url, { signal: AbortSignal.timeout(6500), headers: { 'User-Agent': 'JitdaResearchMentor/1.0 (educational topic reference)', Accept: 'text/html' } });
      if (!response.ok) return;
      const html = (await response.text()).slice(0, 1_200_000);
      if (!html.includes('전람회 통합검색')) return;
      for (const result of parseScienceFairSearchResults(html, term)) {
        const previous = byId.get(result.id);
        if (!previous) byId.set(result.id, result);
        else {
          previous.relevance = Math.max(previous.relevance, result.relevance);
          previous.matchedTerms = [...new Set([...(previous.matchedTerms || []), ...(result.matchedTerms || [])])];
        }
      }
    } catch {}
  }));
  const candidates = [...byId.values()].filter((item) => item.relevance > 0)
    .map((item) => ({ ...item, topicality: item.matchedTerms.reduce((score, term) => score + (item.title.toLocaleLowerCase().includes(term.toLocaleLowerCase()) ? 4 : 1), 0) }))
    .sort((a, b) => b.topicality - a.topicality || b.year.localeCompare(a.year)).slice(0, 45);
  const detailed = await Promise.all(candidates.slice(0, 30).map(async (item) => {
    try {
      const response = await fetcher(item.url, { signal: AbortSignal.timeout(6500), headers: { 'User-Agent': 'JitdaResearchMentor/1.0 (educational topic reference)', Accept: 'text/html' } });
      if (!response.ok) return item;
      const html = (await response.text()).slice(0, 1_200_000);
      return { ...item, summary: extractScienceFairDetail(html, item.title) };
    } catch { return item; }
  }));
  const topicText = String(topic || '').toLocaleLowerCase();
  const isStarchFilmTopic = /전분|스타치/.test(topicText) && /필름/.test(topicText);
  return detailed.map((item) => {
    const combined = `${item.title} ${item.summary || ''}`.toLocaleLowerCase();
    const titleText = String(item.title || '').toLocaleLowerCase();
    const materialText = combined.replace(/바이오필름|biofilm/gi, '');
    const isMaterialFilm = /(?:전분|스타치|아밀로오스|아밀로펙틴|쌀|생분해성|친환경|멀칭|농업용|복합체|고체|고분자|포장|알지네이트|키토산)\s*필름|(?:흡착|흡수)\s*필름|(?:필름|film)\s*(?:제작|개발|제조|의|에|을|이|은|과|특성|성능|물성|소재)|\bfilm\b/i.test(materialText);
    const matchedTopicTerms = terms.filter((term) => term === '필름' ? isMaterialFilm : materialText.includes(term.toLocaleLowerCase()));
    let topicality = matchedTopicTerms.length * 2;
    if (/전분|스타치/.test(topicText)) {
      const starchFamily = /(전분|스타치|아밀로오스|아밀로펙틴|쌀)/.test(materialText);
      if (starchFamily && isMaterialFilm) topicality += 9;
      else if (isMaterialFilm && /(흡착|흡수|물성|강도|수분|차단|생분해|친환경|코팅)/.test(materialText)) topicality += 5;
      if (/(전분|스타치|아밀로오스|아밀로펙틴)/.test(titleText) && isMaterialFilm) topicality += 24;
      else if (/쌀/.test(titleText) && isMaterialFilm) topicality += 12;
      if (isStarchFilmTopic && !starchFamily) topicality = Math.min(topicality, 4);
    }
    return { ...item, matchedTopicTerms, topicality };
  }).filter((item) => item.matchedTopicTerms.length > 0 && item.topicality >= (isStarchFilmTopic ? 8 : 5))
    .sort((a, b) => b.topicality - a.topicality || b.year.localeCompare(a.year))
    .slice(0, 4);
}

export function formatScienceFairReferenceContext(references) {
  if (!references?.length) return '공식 전국과학전람회 출품작 검색에서 학생 주제와 직접 관련 있는 작품을 확인하지 못했습니다. 검색 실패 또는 결과 없음은 유사 작품이 전혀 없다는 증거가 아니므로, 작품이 없다고 단정하거나 사례를 만들어내지 마세요.';
  return references.map((item, index) => `[${index + 1}] ${item.year || '연도 확인 불가'} · ${item.field || '분야 확인 불가'} · ${item.award || '수상 정보 없음'}\n제목: ${item.title}\n공식 상세 설명: ${item.summary || '상세 요약문을 읽지 못했습니다. 제목만 근거로 연구 방법이나 결과를 추정하지 마세요.'}\n원문: [${item.title}](${item.url})`).join('\n\n');
}

export function parseJsonPayload(raw) {
  const text = String(raw || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
  for (let start = text.indexOf('{'); start >= 0; start = text.indexOf('{', start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < text.length; index += 1) {
      const character = text[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === '{') depth += 1;
      else if (character === '}') {
        depth -= 1;
        if (depth === 0) {
          try {
            const value = JSON.parse(text.slice(start, index + 1));
            if (value && typeof value === 'object' && !Array.isArray(value)) return value;
          } catch {}
          break;
        }
      }
    }
  }
  return null;
}

export function formatScienceFairListAnswer(references, studentName = '', topic = '', aiRewrite = '') {
  if (!references?.length) return '이번 공식 검색에서는 주제와 관련성이 높은 출품작 설명을 확인하지 못했습니다. 검색 결과가 없다는 뜻은 아니며, 확인 가능한 작품이 없어 제목이나 내용을 임의로 제시하지 않았습니다. 다른 관련 검색어로 다시 살펴볼 수 있습니다.';
  const name = String(studentName || '').replace(/\s*(?:학생|님)$/, '').trim();
  const aiWorks = parseScienceFairRewrite(aiRewrite);
  const aiByTitle = new Map(aiWorks.map((item) => [String(item.title || '').trim().toLocaleLowerCase(), item]));
  const opening = name
    ? `${name} 학생, 전국과학전람회 출품작 중 우리 팀 주제와 연결해 참고할 수 있는 작품을 찾아보았습니다.`
    : '우리 팀 주제와 연결해 참고할 수 있는 작품을 찾아보았습니다.';
  const ethics = '**연구윤리 안내**\n\n[[BOLD]][[RED]]이미 공개된 작품을 그대로 복제하거나 자신의 독창적인 연구처럼 제출하는 것은 연구윤리 위반입니다.[[/RED]][[/BOLD]]';
  const items = references.slice(0, 4).map((item, index) => {
    const yearText = String(item.year || '');
    const year = /^20\d{2}년$/.test(yearText) ? yearText : /^20\d{2}$/.test(yearText) ? `${yearText}년` : (yearText || '연도 확인 불가');
    const award = item.award && item.award !== '수상 정보 없음' ? ` · ${item.award}` : '';
    const aiItem = aiByTitle.get(String(item.title || '').trim().toLocaleLowerCase());
    const summary = aiItem?.plainSummary || item.summary || '공식 상세 설명을 확인하지 못해 공개된 제목 정보만 소개합니다.';
    const similarity = aiItem?.similarityReason || fallbackSimilarityReason(topic, item, summary);
    return `**${index + 1}. ${year} · ${item.field || '분야 확인 불가'}${award}**\n\n**${item.title}**\n\n• 연구 설명: ${summary}\n• 우리 주제와 닮은 점: ${similarity}\n• 원문: [${item.title} 원문 열기](${item.url})`;
  });
  return [opening, ethics, ...items].join('\n\n');
}

function parseScienceFairRewrite(raw) {
  if (Array.isArray(raw)) return raw.filter((item) => item && typeof item.title === 'string').map((item) => ({
    title: item.title.trim(),
    plainSummary: String(item.plainSummary || '').trim().slice(0, 650),
    similarityReason: String(item.similarityReason || '').trim().slice(0, 300)
  }));
  const text = String(raw || '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    const works = Array.isArray(parsed.works) ? parsed.works : [];
    return works.filter((item) => item && typeof item.title === 'string')
      .map((item) => ({
        title: item.title.trim(),
        plainSummary: String(item.plainSummary || '').trim().slice(0, 650),
        similarityReason: String(item.similarityReason || '').trim().slice(0, 300)
      }));
  } catch { return []; }
}

function fallbackSimilarityReason(topic, work, plainSummary) {
  const combined = `${work.title || ''} ${work.summary || ''}`.toLocaleLowerCase();
  const target = String(topic || '').toLocaleLowerCase();
  const reasons = [];
  if (/전분|스타치/.test(target) && /(전분|스타치|아밀로오스|아밀로펙틴|카사바|쌀)/.test(combined)) reasons.push('전분이나 식물성 원료를 필름 재료로 다룹니다');
  if (/필름/.test(target) && /(필름|film)/.test(combined)) reasons.push('필름을 만들어 특성을 살펴봅니다');
  if (/물성|균열|형태|방수/.test(target) && /(물성|강도|균열|형태|수분|흡착|흡수)/.test(combined)) reasons.push('필름의 성질이나 기능을 비교합니다');
  return reasons.length ? `${reasons.join(' 또한 ')}. ${plainSummary ? '다만 작품마다 필름을 사용한 목적은 서로 다릅니다.' : ''}`.trim() : '필름의 재료나 기능을 탐구한다는 점에서 참고할 수 있지만, 연구 목적은 서로 다를 수 있습니다.';
}

export function stripScienceFairCompetitionRules(message) {
  return String(message || '').split(/(?<=[.!?。！？])\s+/)
    .filter((sentence) => !/(?:전국\s*과학\s*전람회|대회).{0,45}(?:규칙|규정|출품\s*자격|입상\s*자격).{0,55}(?:출품|입상|취소|제외|금지)/i.test(sentence)
      && !/(?:출품\s*(?:제외|금지)|입상\s*(?:제외|취소)|취소\s*대상)/i.test(sentence))
    .join(' ').replace(/\s{2,}/g, ' ').trim();
}

export function scienceFairDeclinedReply(studentName = '') {
  const name = String(studentName || '').replace(/\s*(?:학생|님)$/, '').trim();
  return `${name ? `${name} 학생, ` : ''}알겠습니다. 관련 출품작 탐색은 여기서 마무리하겠습니다. 연구 주제에 관해 궁금하거나 더 살펴보고 싶은 점을 편하게 질문해 주세요.`;
}

export const SCIENCE_FAIR_DEVELOPMENT_ANSWER_FORMAT = `
[학생이 선택한 참고작 발전 답변]
${STRUCTURED_ANSWER_FORMAT_RULES}
학생이 목록에서 작품을 하나 선택한 뒤에는, 선택한 작품의 구체적인 연구 내용에서 출발해 아래 네 소제목으로 답합니다. 선택 작품의 재료·방법·기능·비교 관점 중 실제 확인되는 특징을 사용하고, 일반적인 연구 조언으로 대체하지 않습니다. 선택한 작품 또는 기존 주제를 다시 물어보지 않습니다.

서론은 1~2문장으로 학생의 관심을 친근하게 받아 주세요. 예: “채민 학생, 전분 필름의 활용에 관심이 있으시군요. 선택하신 작품의 접근을 저희 주제와 연결해 살펴보겠습니다.”

네 소제목은 아래 이름과 순서를 그대로 사용합니다. 각각 굵게 표시한 독립된 줄로 배치하고, 앞뒤에 빈 줄을 둡니다. #, ##, ###은 사용하지 않습니다. 각 소제목 아래는 중요한 내용을 •로 구분하며, 소제목 바로 아래에 불필요한 도입 문장을 반복하지 않습니다. 전체 설명은 충분히 구체적으로 하되 같은 이유·질문·실행 방법을 여러 항목에서 되풀이하지 않습니다.

**선택한 작품의 핵심 내용**
• 원문을 그대로 옮기지 말고 고등학교 1~2학년이 이해할 말로 작품의 재료와 연구 접근을 설명합니다.

**우리 팀 주제와의 연결 지점**
• 선택 작품과 기존 학생 주제가 공유하는 재료·기능·관점을 구체적으로 연결합니다.
• 두 연구의 목적이나 초점이 다른 경우 그 차이도 설명합니다.

**새롭게 생각해 볼 연구 방향**
• 선택 작품의 확인된 특징을 먼저 밝힌 뒤 그 특징에서 아이디어를 얻은 새 연구 질문을 질문 형태로 제안합니다. 원래 주제만 보고도 제시할 수 있는 일반적인 질문은 하지 않습니다.
• 선택 작품이 사용한 접근을 그대로 복제하는 것이 아니라, 어떤 생각을 가져와 어떻게 새 질문으로 바꾸었는지 드러냅니다.

**일반고에서 가능한 발전 방향**
• 바로 앞에서 제안한 질문에 맞춰, 작품의 아이디어 중 무엇을 유지·단순화·변형할지 설명합니다.
• 학교에서 구할 수 있는 재료와 기자재 수준에서 어떻게 비교할지 제시하고, 새 연구 질문을 그대로 반복하지 않습니다.

공식 상세 설명만으로 제작 온도나 세부 절차를 확인할 수 없다면 추정하지 말고 확인 가능한 부분과 한계를 구분합니다. 선택 작품에 근거한 구체적 새 관점과 고등학교 적용 방향이 빠졌는지 출력 전에 확인합니다. 연구윤리 안내는 목록 단계에서 이미 했으므로 반복하지 않으며, 학생이 요청하지 않은 전체 실험 설계도 제공하지 않습니다.`;

export const SCIENCE_FAIR_SELECTED_WORK_GUIDANCE = `
[선택 작품 기반 후속 답변: 학생 지정 형식과 내용 깊이]
서론은 학생을 이름으로 부르며 1~2문장으로 씁니다. 예: “채민 학생, 전분 필름의 활용에 관심이 있으시군요. 선택한 작품을 바탕으로 우리 주제와 이어서 살펴보겠습니다.”

이후 다음 네 소제목을 정확한 이름과 순서로 사용합니다. 각 소제목은 굵게 표시된 독립된 줄에 쓰고 앞뒤에 빈 줄을 둡니다. 각 소제목 아래는 의미별로 • 항목을 나누며 고등학교 1~2학년이 이해할 쉬운 경어체를 씁니다. 한 답변 안에서 설명을 반복하지 않습니다.

**선택한 작품의 핵심 내용**
• 공식 자료에서 확인한 구체적 재료·방법·기능을 쉬운 말로 설명합니다.

**우리 팀 주제와의 연결 지점**
• 학생 주제와 실제로 겹치는 점과 다른 점을 각각 설명합니다.

**새롭게 생각해 볼 연구 방향**
• 선택한 작품의 구체적 특징을 먼저 언급하고, 그 작품에서 아이디어를 얻어 확장한 연구 질문을 질문 형태로 제안합니다. 학생의 기존 주제만 보고도 똑같이 제시할 수 있는 일반 질문은 금지합니다.

**일반고에서 가능한 발전 방향**
• 방금 제안한 질문을 학교에서 탐구할 수 있도록, 선택 작품의 어떤 아이디어를 유지·단순화·변형할지 설명합니다. 새 질문을 반복하지 말고 실행 가능한 수준을 제시합니다.

선택 작품의 확인된 구체적 특징에서 출발합니다. 확인되지 않은 재료·방법·결과는 추정하지 않습니다. 작품을 선택한 학생에게 작품이나 원래 주제를 다시 질문하지 않습니다. 연구윤리 경고는 작품 목록 단계에서 이미 안내했으므로 반복하지 않습니다. 요청하지 않은 전체 실험 설계나 세부 절차를 한꺼번에 제공하지 않습니다.`;

export const SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE = `
[선택 작품 답변의 사용자 지정 내용·형식 — 다른 일반 예시보다 우선]
학생이 작품을 고른 뒤의 응답은 선택 작품 한 편과 학생의 기존 주제에만 집중합니다. 서론은 1~2문장으로 학생의 관심을 친근하게 받아 줍니다. 예: “채민 학생, 전분 필름의 활용에 관심이 있으시군요.”

아래 네 소제목을 이름·순서까지 고정해 사용합니다. 각 제목은 굵은 글씨로 독립된 줄에 두고 앞뒤에 빈 줄을 넣습니다. 각 제목 아래는 한 덩어리의 긴 문장 대신 • 항목으로 나눕니다. 말투는 모두 학생에게 직접 설명하는 자연스러운 경어체로 통일합니다. 설명은 고등학교 1~2학년이 이해할 수 있는 용어를 씁니다. 필요 없는 도입 문장과 반복을 넣지 않습니다. 전체 내용은 학생이 제공한 좋은 예시처럼 충분히 구체적으로 설명합니다.

**선택한 작품의 핵심 내용**
• 원문을 복사하지 않고, 작품의 구체적인 재료·방법·기능을 쉬운 말로 풀어서 설명합니다.

**우리 팀 주제와의 연결 지점**
• 선택 작품과 학생 주제의 실제 공통점을 설명하고, 목적이나 초점이 어떻게 다른지도 구분합니다.
• 두 연구가 공유하는 재료·기능·비교 성질과 선택 작품만의 차별화된 접근을 각각 밝혀 연결합니다.

**새롭게 생각해 볼 연구 방향**
• 선택 작품에서 확인된 구체적인 재료·방법·기능·비교 관점 가운데 아이디어를 얻은 부분을 먼저 밝히고, 그 아이디어를 기존 주제에 접목한 새 연구 질문을 질문 형태로 제안합니다. 학생의 원래 주제만 보고도 똑같이 제시할 수 있는 일반적인 질문은 내지 않습니다.
• 예를 들어 선택 작품이 게 껍질 키토산과 카사바 전분으로 이중층 멀칭필름을 만든 연구라면, 이중층 구성에 착안해 “전분 필름 바깥에 다른 생분해성 재료층을 더하면 형태 유지나 찢어짐 저항이 달라질까요?”처럼 물을 수 있습니다. 이 질문은 선택 작품의 이중층 구성에서 확장된 것임을 밝혀 주세요.

**일반고에서 가능한 발전 방향**
• 바로 앞의 질문을 학교에서 탐구할 수 있도록 구체화합니다. 이중층 아이디어는 유지하되, 전분 필름 바깥에 학교에서 구하기 쉬운 생분해성 재료를 얇게 더하는 식으로 재료 조합을 단순화할 수 있다고 설명합니다.
• 작품 아이디어 가운데 이중층 구조는 유지하고, 재료 조합이나 제작 범위는 학교 수준에 맞게 단순화·변형할 수 있다고 설명합니다. 예를 들어 선택작의 이중층 아이디어는 유지하되, 전분 필름 바깥층에 학교에서 구할 수 있는 재료를 얇게 더하는 식으로 바꿔 볼 수 있습니다.
• 비교할 때는 한 번에 여러 조건을 바꾸지 말고, 바깥층을 더했는지 또는 어떤 재료를 사용했는지처럼 차이를 한 가지씩 살펴보도록 제안합니다.
• 두께, 형태 유지, 구부렸을 때의 느낌, 쉽게 찢어지는 정도처럼 학교에서 관찰하거나 간단히 비교할 수 있는 기준의 예를 듭니다.
• 제작 온도·건조 시간·반복 횟수·정밀 측정 도구는 선택 작품 설명에 없는 경우 있다고 가정하지 않습니다. 그런 세부 조건은 연구 계획 단계에서 학교 여건에 맞춰 새로 정하도록 말합니다.

새 질문은 ‘무엇을 새로 알아볼지’, 발전 방향은 ‘그 질문을 학교 환경에서 어떻게 실행 가능한 수준으로 탐구할지’에 집중합니다. 같은 설명을 반복하지 않습니다. 확인되지 않은 제작 조건·측정 도구·결과는 추정하지 않습니다. 작품이나 기존 주제를 다시 질문하지 않고, 이미 목록에서 제공한 연구윤리 안내도 반복하지 않습니다.`;

export function isAIProposedDirectionFollowup(question, previousAssistantMessage = '') {
  const answer = String(question || '').trim();
  const previous = String(previousAssistantMessage || '');
  const priorOfferedChoice = /(?:원하시면|버튼을\s*눌러|원하는\s*방향|선택해\s*주세요|선택할\s*수\s*있어요)/s.test(previous)
    && /(?:주제|연구|출품작|질문|발전|수준|가능)/.test(previous);
  if (!answer || !priorOfferedChoice) return false;
  return /^(?:네|예|응|좋아|좋아요|그렇게|해줘|해주세요|부탁해|부탁드려요|원해요|원합니다|희망해요|희망합니다)[,，\s]/i.test(answer)
    || /(?:AI가|네가|니가|앞서|위에|버튼|제안).{0,30}(?:말한|추천한|제안한|있던).{0,35}(?:방향|질문|주제|참고)|(?:새로운\s*질문|일반\s*고등학교|학교\s*수준|현재\s*주제).{0,35}(?:발전|구체화|찾|계속|해보|싶|원하)/i.test(answer);
}

export function hasScienceFairOffer(message) {
  return /(?:전국\s*과학\s*전람회|과학\s*전람회\s*출품작)/i.test(String(message || ''))
    && /(?:원하시면|버튼을\s*눌러|원하는\s*방향|선택해\s*주세요)/i.test(String(message || ''));
}

export function removeScienceFairInvitation(message) {
  return String(message || '').replace(/(?:원하시면|원하면|관련\s*사례를\s*찾아).{0,100}(?:전국\s*과학\s*전람회|과학\s*전람회|출품작).{0,100}(?:까요|볼까요|해볼까요|발전시켜\s*볼까요)[?？]?/gi, '')
    .replace(/\n[\t ]*\n[\t ]*\n/g, '\n\n').replace(/[\t ]{2,}/g, ' ').trim();
}

export function removeOptionalAttachmentDisclosure(message) {
  return String(message || '')
    .replace(/(?:첨부(?:된)?\s*(?:텍스트|파일|자료)?\s*(?:가|은|는)?\s*(?:비어|없)|첨부(?:한|된)?\s*(?:텍스트|파일|자료)(?:가|은|는)?\s*없)[^.!?。！？]*(?:(?:반영|참고|활용|확인)[^.!?。！？]*(?:못|않)|(?:못|않)[^.!?。！？]*)[.!?。！？]?\s*/gi, '')
    .replace(/추가\s*프로젝트\s*자료.{0,35}(?:반영|참고|확인).{0,20}(?:못|않)[^.!?。！？]*[.!?。！？]?\s*/gi, '')
    .replace(/이번\s*답변에는.{0,50}(?:자료|텍스트).{0,20}(?:반영|참고).{0,15}(?:못|않)[^.!?。！？]*[.!?。！？]?\s*/gi, '')
    .replace(/(^|\s)대신\s*(?=현재\s*주제|이\s*주제|우리\s*팀|질문하신|말씀하신)/g, '$1')
    .replace(/[\t ]{2,}/g, ' ')
    .replace(/[\t ]+\n/g, '\n')
    .replace(/\n[\t ]+/g, '\n')
    .trim();
}

export function stripMarkdownEmphasisArtifacts(message) {
  return String(message || '')
    .replace(/\*\*([^*\n]+)\*\*/g, '[[BOLD]]$1[[/BOLD]]')
    .replace(/\*\*/g, '');
}
