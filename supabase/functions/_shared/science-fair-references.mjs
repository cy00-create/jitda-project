const SEARCH_URL = 'https://www.science.go.kr/mps/1079/bbs/423/moveBbsNttList.do';
const DETAIL_URL = 'https://www.science.go.kr/mps/1079/bbs/423/moveBbsNttDetail.do';
const STOP_WORDS = new Set(['연구', '주제', '탐구', '활용', '가능성', '개발', '관한', '대한', '영향', '분석', '특성', '비교', '통한', '방법', '학생', '학교', '수준', '어떤', '대한', '관련', '대체제']);

export const SCIENCE_FAIR_REFERENCE_CHARTER = `
[연구 주제 탐색 단계의 전국과학전람회 선행작 참고 및 연구윤리 보충 헌장]
이 규칙은 최종운영지침과 함께 항상 적용합니다. 학생 주제와 관련성이 높은 공식 전국과학전람회 출품작이 실제 검색으로 확인되면, 이를 독창성·연구 수준을 비교해 생각할 참고 사례로 제안할 수 있습니다. 검색을 시작하기 전에 학생에게 참고 사례 탐색을 원하는지 선택권을 줍니다. 이 선택지는 챗봇 메시지 아래 버튼으로 표시하며, 대화 본문에 선택 권유 문장을 넣지 않습니다. 학생이 버튼을 누르거나, AI가 제안한 참고작 탐색을 직접 이어서 질문하면 명확한 동의로 간주하고 바로 답합니다. 학생이 AI가 먼저 제안한 주제 발전 방향·참고자료·방법의 학교 수준 조정 등을 선택해 후속 질문하면, AI 자신의 제안도 유효한 대화 맥락입니다. “학생이 먼저 아이디어·방법·자료를 제시해야 한다”는 고정 안내로 돌려보내지 말고, 이전 AI 제안을 실제로 수행·설명해 학생 질문에 답합니다. AI가 제안한 내용은 학생이 직접 수행한 사실로 꾸며 말하지 않고, 참고 제안임을 구분합니다. 학생이 동의하기 전에는 작품 제목·수상 내역을 말하거나 유사작을 찾았다고 암시하지 않습니다. 동의한 뒤 검색 결과가 확인되면 제목·연도와 검증 가능한 연구 방향을 간결히 소개합니다.
출품작의 제목만 보고 방법·결과·완성도를 추정하지 않습니다. 공식 상세 페이지에서 실제 확인한 설명과 원문을 구분해 요약하고, 확인한 작품마다 [작품 제목](공식 상세 URL) 형식의 클릭 가능한 마크다운 링크로 제시합니다. 화면에서는 링크가 새 탭으로 열립니다. 첨부 원문을 읽지 못했으면 읽었다고 말하지 말고, 상세 페이지에서 확인한 요약만 바탕으로 설명합니다. 검색 결과가 없거나 검색에 실패하면 작품이 없다고 단정하거나 사례를 만들어내지 않습니다.
출품작의 연구 질문·문구·설계·절차·자료·결과를 복사하거나 그대로 재현하도록 제안하지 않습니다. 기존 작품을 그대로 복제·재현해 자신의 창안·연구인 것처럼 제출하는 것은 연구윤리 위반입니다. 이미 공개된 유사 작품은 전국과학전람회 규칙상 출품할 수 없고, 출품 시 입상 제외나 취소 대상이 될 수 있음을 분명히 안내합니다. 출품작은 탐구 방향을 배우는 참고자료로만 사용하고 적절히 출처를 표시합니다. 그 뒤 학생 스스로 새로운 질문·비교 기준·대상·조건을 찾도록 돕거나, 핵심 질문은 살리되 일반 고등학교의 장비·시간·안전·자료 여건에서 수행 가능한 수준으로 낮추는 방향을 제안합니다. 세부 실험 설계는 학생이 연구 계획 단계에서 원할 때 다룹니다. 수상작이라는 이유만으로 과학적 타당성이나 우수성을 단정하지 않습니다.`;

export const SCIENCE_FAIR_ANSWER_FORMAT = `
[전람회 참고 답변 서식]
출품작은 공식 상세 페이지 링크를 반드시 [작품 제목](실제 공식 URL) 형태로 씁니다. URL을 지어내지 않습니다. 답변 순서는 학생 이름을 부르는 짧은 서문, 연구윤리 안내, 작품별 참고 정보, 새 연구 질문·일반고 수준 발전 방향입니다. 연구윤리 안내를 작품 목록보다 먼저 별도 문단으로 씁니다. ‘이미 공개된 유사 작품을 그대로 복제하거나 재현해 자신의 연구로 제출하는 것은 연구윤리 위반이며, 출품 제외 또는 입상 취소 대상이 될 수 있습니다.’처럼 핵심 경고 문장 전체를 **굵게** 쓰고 [[RED]]와 [[/RED]]로 감싸 붉게 표시합니다. 이 단계의 참고작 안내에서는 안전사고·실험 안전 유의사항을 추가하지 마세요. 안전 안내는 연구 계획 단계이거나 학생이 안전에 관해 직접 질문했을 때 제공합니다. 각 단락 제목과 ‘연구 윤리’ 같은 유의사항 제목도 마크다운 **굵은 글씨**로 씁니다. 개별 학생 행동 지침은 일반 글씨로 두고, 문장 일부만 따로 굵게 하지 않습니다.`;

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
  const unique = [...new Set(words.map((word) => word.trim()).filter((word) => word.length >= 2 && !STOP_WORDS.has(word)))];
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
  for (const term of terms) {
    try {
      const url = new URL(SEARCH_URL);
      url.search = new URLSearchParams({ searchKrwd2: 'entry', searchCnd: 'nttCn', searchKrwd: term, page: '1' }).toString();
      const response = await fetcher(url, { signal: AbortSignal.timeout(6500), headers: { 'User-Agent': 'JitdaResearchMentor/1.0 (educational topic reference)', Accept: 'text/html' } });
      if (!response.ok) continue;
      const html = (await response.text()).slice(0, 1_200_000);
      if (!html.includes('전람회 통합검색')) continue;
      for (const result of parseScienceFairSearchResults(html, term)) {
        const previous = byId.get(result.id);
        if (!previous) byId.set(result.id, result);
        else {
          previous.relevance = Math.max(previous.relevance, result.relevance);
          previous.matchedTerms = [...new Set([...(previous.matchedTerms || []), ...(result.matchedTerms || [])])];
        }
      }
    } catch {}
  }
  const candidates = [...byId.values()].filter((item) => item.relevance > 0)
    .map((item) => ({ ...item, topicality: item.matchedTerms.reduce((score, term) => score + (item.title.toLocaleLowerCase().includes(term.toLocaleLowerCase()) ? 4 : 1), 0) }))
    .sort((a, b) => b.topicality - a.topicality || b.year.localeCompare(a.year)).slice(0, 5);
  const detailed = await Promise.all(candidates.slice(0, 4).map(async (item) => {
    try {
      const response = await fetcher(item.url, { signal: AbortSignal.timeout(6500), headers: { 'User-Agent': 'JitdaResearchMentor/1.0 (educational topic reference)', Accept: 'text/html' } });
      if (!response.ok) return item;
      const html = (await response.text()).slice(0, 1_200_000);
      return { ...item, summary: extractScienceFairDetail(html, item.title) };
    } catch { return item; }
  }));
  const minimumOverlap = Math.min(2, terms.length);
  return detailed.map((item) => {
    const combined = `${item.title} ${item.summary || ''}`.toLocaleLowerCase();
    const matchedTopicTerms = terms.filter((term) => combined.includes(term.toLocaleLowerCase()));
    return { ...item, matchedTopicTerms, topicality: matchedTopicTerms.length };
  }).filter((item) => item.matchedTopicTerms.length >= minimumOverlap)
    .sort((a, b) => b.matchedTopicTerms.length - a.matchedTopicTerms.length || b.year.localeCompare(a.year))
    .slice(0, 3);
}

export function formatScienceFairReferenceContext(references) {
  if (!references?.length) return '공식 전국과학전람회 출품작 검색에서 학생 주제와 직접 관련 있는 작품을 확인하지 못했습니다. 검색 실패 또는 결과 없음은 유사 작품이 전혀 없다는 증거가 아니므로, 작품이 없다고 단정하거나 사례를 만들어내지 마세요.';
  return references.map((item, index) => `[${index + 1}] ${item.year || '연도 확인 불가'} · ${item.field || '분야 확인 불가'} · ${item.award || '수상 정보 없음'}\n제목: ${item.title}\n공식 상세 설명: ${item.summary || '상세 요약문을 읽지 못했습니다. 제목만 근거로 연구 방법이나 결과를 추정하지 마세요.'}\n원문: [${item.title}](${item.url})`).join('\n\n');
}

export const SCIENCE_FAIR_DEVELOPMENT_ANSWER_FORMAT = `
[전람회 참고 후 기존 답변 형식 유지]
이전에 사용한 것처럼 먼저 학생을 이름으로 부르며, 참고작을 찾았다는 짧은 서문으로 시작합니다. 다음에는 실제 검색으로 확인한 작품 1~3건을 각각 번호, 연도·분야·수상, 제목, 공식 상세 설명, 클릭 가능한 원문 링크 순서로 충분히 소개합니다. 그 뒤 세 부분을 나눠 답합니다: ‘새 연구 질문 방향’에서는 기존 주제와 구별되는 새 비교 기준이나 관점을 구체적인 예로 제안합니다. ‘일반고 수준으로 발전시키기’에서는 일반고의 재료·장비·시간으로 가능한 범위와 핵심 한계를 설명합니다. ‘학생이 선택할 다음 단계’에서는 버튼으로 제공되므로 본문에서 반복 질문하지 않습니다. 문장은 친근하고 충분한 정중체로 쓰며, 너무 짧은 한두 문장 요약으로 줄이지 않습니다. 검색 결과에 없는 사실·수상·상세 내용은 만들지 않습니다.
연구윤리 문장은 반드시 굵게 강조합니다. 특히 ‘이미 공개된 유사 작품을 그대로 복제하거나 재현해 자신의 연구로 제출하는 것은 연구윤리 위반입니다.’와 같은 핵심 경고 문장은 [[RED]]와 [[/RED]] 사이에 넣어 붉고 굵게 표시합니다. 출품 규정상 공개된 유사 작품은 출품할 수 없고 입상 제외·취소 대상이 될 수 있다는 설명도 덧붙입니다. 안전 관련 유의 문구도 굵게 강조하고, 중대한 위험 경고는 붉게 표시합니다.`;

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
    .replace(/\s{2,}/g, ' ')
    .trim();
}
