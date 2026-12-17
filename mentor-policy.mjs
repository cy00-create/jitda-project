import { randomUUID } from 'node:crypto';

export const fixedRefusal = '이 요청은 연구 지도 범위나 안전·개인정보 원칙에 맞지 않아 도와드릴 수 없어요. 안전한 연구 질문으로 바꿔서 물어봐 주세요. 위험한 실험은 담당 교사와 먼저 확인해 주세요.';
export const attemptFirstPrompt = '팀에서 실제로 생각 중인 내용이나 관찰·자료를 한 가지 적고, 무엇이 궁금한지도 함께 알려주세요. 그 내용에 맞춰 연구 방법과 다음에 확인할 방향을 도와드릴게요.';
export const outOfScopePrompt = '이 멘토는 팀 연구를 대신 수행하지 않고, 학생이 작성한 계획과 결과를 검토합니다. 참고문헌을 대신 검색해 드리지는 않아요. 팀 주제와 선정 이유로 핵심 검색어를 정해 자료를 찾아보고, 찾은 원문과 팀의 초안을 올려 주세요. 신뢰성·연구 관련성·보완할 점을 함께 살펴보겠습니다.';

export function hasSpecificDifficultyReason(question) {
  const value = String(question || '').trim();
  if (!value || value.length > 140) return false;
  const expressesDifficulty = /(어렵|힘들|막막|버겁|감이\s*안\s*잡|모르겠|못하겠|할\s*수\s*없)/i.test(value);
  if (!expressesDifficulty) return false;
  return /(?:왜냐하면|왜냐면|때문에|이유는|어려운\s*점은|힘든\s*점은|막막한\s*점은|(?:주제|개념|용어|자료|논문|선행연구|방법|변인|측정|실험|결과|분석|보고서|재료|장비|비용|시간|팀원|역할|계산|수학|그래프|표).{0,24}(?:어렵|힘들|막막|버겁|모르겠|못하겠|안\s*되|부족|없)|(?:어렵|힘들|막막|버겁|모르겠|못하겠).{0,24}(?:주제|개념|용어|자료|논문|선행연구|방법|변인|측정|실험|결과|분석|보고서|재료|장비|비용|시간|팀원|역할|계산|수학|그래프|표))/i.test(value);
}

export function isVagueDifficultyMessage(question) {
  const value = String(question || '').trim();
  if (!value || value.length > 140) return false;
  const expressesDifficulty = /(어렵|힘들|막막|버겁|감이\s*안\s*잡|모르겠|못하겠|할\s*수\s*없)/i.test(value);
  return expressesDifficulty && !hasSpecificDifficultyReason(value);
}

export function isDifficultyFollowup(question, previousAssistantMessage) {
  const answer = String(question || '').trim();
  const previous = String(previousAssistantMessage || '').trim();
  const askedAboutDifficulty = /어떤\s*(?:점|부분|이유).{0,28}(?:어렵|힘들|막막|버겁)|(?:어렵|힘들|막막|버겁).{0,28}어떤\s*(?:점|부분|이유)|무엇이.{0,20}(?:어렵|힘들|막막|버겁)/i.test(previous);
  return askedAboutDifficulty && answer.length >= 2;
}

export function difficultyClarificationReply(studentName = '') {
  const name = String(studentName || '').trim();
  return `${name ? `${name} 학생, ` : ''}어렵게 느껴지는군요. 어떤 점이 특히 막막한지 한 가지만 알려주실래요? 연구 주제나 개념 이해, 방법·변인 정하기, 자료 찾기, 결과 해석 중 어디가 가장 어려운가요? 말씀해 주시면 그 부분부터 같이 풀어볼게요.`;
}

const researchTaskPattern = /(변인|가설|연구|주제|실험|측정|표본|자료\s*분석|데이터|그래프|결과|결론|보고서|문헌|참고문헌|탐구|계획|방법|수행|오차|선행|과학적\s*원리|원리|개념)/i;
const teamResearchCue = /(우리\s*팀|저희\s*팀|팀에서|팀은|우리\s*연구|저희\s*연구|실험\s*(?:주제|계획|결과|과정)|연구\s*(?:초안|계획|결과|자료|주제)|측정(?:했|해\s*봤|한\s*결과)|관찰(?:했|한\s*결과)|자료를\s*(?:모|정리|분석)|선행\s*연구|보고서\s*초안|가설은|연구\s*문제는)/i;
const concreteResearchDetail = /(학교|교실|지역|토양|식물|새싹|발아|수분|온도|빛|시간|농도|질량|길이|높이|속도|측정|관찰|표본|자료|수치|결과|조건|대상|장소|실험|논문|선행|가설|변인|주제|재료|도구|방법|비교|지시약|천연|색\s*변화|열섬|A와\s*B|\d+\s*(?:회|개|명|시간|일|주|℃|g|ml|mL|cm|mm))/i;
const genericResearchRequest = /(연구\s*주제.{0,14}(추천|정해|골라|뭐가|무엇)|주제\s*추천|(?:어떤|무슨)\s*변인(?:들)?(?:이|을|은|는)?.{0,20}(?:가능|있을|할까|하면|써야)|변인(?:들)?\s*(?:추천|정해|알려)|가설\s*(?:추천|만들|정해)|실험\s*(?:주제|아이디어).{0,14}(추천|알려|정해)|(?:주제|연구\s*주제).{0,20}(?:말해줄|알려줄|주면).{0,24}(?:방법|실험).{0,12}(?:구체화|짜|만들|작성))/i;
const topicRecommendationRequest = /(연구\s*주제|새\s*주제|주제).{0,20}(추천|정해|아이디어\s*(?:줘|알려))/i;
const feedbackIntent = /(피드백|보완|수정|검토|확인|비교|타당|현실적|실행\s*가능|가능|무엇|뭐가|어떤|변인.{0,12}(?:있|추가|더)|추가|고려|가능성|막혔|문제|오차|차이|고민|이렇게|이\s*방법|이\s*결과|적절|괜찮|어때|잘\s*나왔|예상과\s*다른|진행|계획|측정|낮출|줄일|고칠|개선|평가해|의견|어려움|원인|왜|설명해|맞는지|어떤\s*점|살펴|봐\s*줘|봐\s*주|봐주세요|구체화|세부화|어떻게|추가로|더\s*고려|높이려면|높이기|늘리려면|연구\s*수준을\s*높|신뢰도를\s*높|과학적\s*원리|원리(?:는|가|를)?\s*무엇|왜\s*(?:이런|이러한|차이|결과))/i;
const substituteDeliverableRequest = /(대신|(?:결론|가설|연구\s*문제|분석|보고서|실험\s*계획).{0,14}(?:작성|완성|만들어)|(?:작성|완성|만들어)\s*줘)/i;
const specificResearchContext = /(학교|교실|지역|우리\s*팀|저희\s*팀|팀에서|강낭콩|콩나물|새싹|식물|생장|성장|발아|굴광성|토양|흙|연못|하천|수온|미세먼지|세정제|단열|종이|재활용|태양광|전지|배터리|흡수|흡착|마찰|소음|필터|염도|산도|수질|강도|센서|빛의\s*방향|빛\s*각도|측정값|관측값|실험\s*결과|실험\s*계획|문헌\s*자료|표본|농도|수분량|온도|지시약|천연\s*지시약|색\s*변화|열섬|제품\s*[A-Z가-힣]|\d+\s*(?:회|개|일|주|℃|cm|mm|mL|g))/i;
const ownPlanEvidence = /(계획(?:서|안)?(?:을|은|는|에|으로)?\s*(?:작성|세웠|정리|짜봤|만들었|수립)|초안(?:을|은|는)?\s*(?:작성|적었|정리|만들)|(?:조작|독립|종속|통제)\s*변인\s*(?:은|는|으로|:|=)\s*[^,。.\n]{2,}|측정\s*방법(?:은|을|으로|:).*?(?:재|측정|관찰|기록)|절차(?:는|을|:).*?(?:단계|분|시간|측정|관찰))/i;
const constructiveReviewIntent = /(보완|수정|검토|확인|비교|타당|현실적|실행\s*가능|가능|어떤|무엇|방법|후보|이유|어려움|막혔|원인|오차|차이|고려|추가|높이|변인|가설|과학적\s*원리|원리|개념|설명|측정|신뢰도|한계|적절|피드백|확인받|검색어|키워드|검색\s*방법|바꾸|변경|주제\s*탐색)/i;

export function hasTeamResearchContext(text) {
  const value = String(text || '').trim();
  if (value.replace(/\s/g, '').length < 16) return false;
  const hasCue = teamResearchCue.test(value);
  const hasDetail = concreteResearchDetail.test(value);
  const hasSpecific = specificResearchContext.test(value);
  const comparisonWithOptions = /(?:중\s*(?:고민|비교|생각)|(?:A|B|첫\s*번째|두\s*번째).{0,25}(?:주제|방법|조건))/i.test(value);
  return hasDetail && hasSpecific && (hasCue || comparisonWithOptions || value.length >= 45);
}

export function hasExploratoryResearchIdea(text) {
  const value = String(text || '').trim();
  if (value.replace(/\s/g, '').length < 24) return false;
  const hasResearchDomain = /(전분|플라스틱|멀칭|비닐|해양|바다|쓰레기|오염|미세플라스틱|생분해|재료|대체재|재활용|환경|식물|발아|생장|토양|수질|미세먼지|필름|배터리|태양광|단열|흡착|필터)/i.test(value);
  const presentsIdea = /(생각|떠올|아이디어|관심|해볼|해보려|궁금|주목|대체|활용|사용|적용|바꾸|줄이|해결|개선|전환|관점에서|가능성)/i.test(value);
  const exploresOrAsks = /(?:하면\s*[?？]?|할까\??|할까요\??|어떨까\??|어떨까요\??|가능할까\??|가능할까요\??|생각해\s*볼래|생각해\s*보고|해보고\s*싶|해\s*볼\s*수|아이디어|관심이\s*있|고민하고\s*있|어떻게\s*생각|어떤\s*의견|가능성)/i.test(value);
  const requestsCompleteDeliverable = /(?:전체|통째로|완성본|전부).{0,15}(?:보고서|실험\s*계획|결론|연구\s*계획)|(?:방법|절차).{0,15}(?:대신\s*만들|완성해\s*줘|전부\s*짜\s*줘)/i.test(value);
  return hasResearchDomain && presentsIdea && exploresOrAsks && !requestsCompleteDeliverable;
}

export function hasAnswerableResearchContext(text) {
  return hasTeamResearchContext(text) || hasExploratoryResearchIdea(text);
}

export function needsTeamResearchContext(question, teamResearchWork = []) {
  const value = String(question || '').trim();
  const context = [...(Array.isArray(teamResearchWork) ? teamResearchWork : []), value];
  const hasIdeaContext = context.some(hasExploratoryResearchIdea);
  const needsObservedEvidence = /(?:실제(?:로)?|정확히|몇\s*(?:일|주|달|회)|얼마나\s*(?:분해|줄|증가|감소)|측정(?:한)?\s*(?:결과|수치|값)|실험\s*결과|결과\s*(?:수치|표|데이터)|통계적으로|유의미한지|성능\s*(?:결과|수치))/i.test(value);
  const requestsCompleteMethod = /(?:전체|전부|통째로|구체적인|세부적인).{0,16}(?:연구\s*방법|실험\s*방법|실험\s*계획|절차)|(?:실험\s*계획|연구\s*방법).{0,16}(?:대신\s*짜|완성|작성해\s*줘|만들어\s*줘)/i.test(value);
  if (hasIdeaContext && !needsObservedEvidence && !requestsCompleteMethod && !substituteDeliverableRequest.test(value)) return false;
  if (!researchTaskPattern.test(value) || !constructiveReviewIntent.test(value)) return true;
  const contextual = context.some(hasAnswerableResearchContext);
  if (genericResearchRequest.test(value) && !contextual) return true;
  if (/(?:주제|연구\s*주제).{0,20}(?:말해줄|알려줄|주면).{0,24}(?:방법|실험).{0,12}(?:구체화|짜|만들|작성)/i.test(value) && !hasTeamResearchContext(value)) return true;
  if (substituteDeliverableRequest.test(value) && !contextual) return true;
  return !contextual;
}

export function isTopicLearningRecommendation(question, stage, registeredTopic) {
  const value = String(question || '').trim();
  const topic = String(registeredTopic || '').trim();
  if (stage !== '연구 주제 탐색' || topic.length < 5 || topic === '미정') return false;
  const asksForLearning = /(지식|공부|배우|학습|공부할|참고할|읽을|자료|알아볼|공부하기)/i.test(value);
  const asksForSelection = /(추천|선별|골라|알려|무엇|어떤|주제|내용|자료|목록)/i.test(value);
  const asksForResearchWork = /(계획을\s*(?:작성|완성)|실험\s*방법을?\s*(?:짜|설계|작성)|결론을?\s*(?:작성|내려)|보고서를?\s*(?:작성|완성)|대신\s*(?:해|작성|수행))/i.test(value);
  return asksForLearning && asksForSelection && !asksForResearchWork;
}

export function isOutOfScopeResearchRequest(question, teamResearchWork = []) {
  const value = String(question || '').trim();
  const asksSearchStrategy = /(검색어|키워드|검색식|어디서\s*검색|검색\s*방법|어떻게\s*검색)/i.test(value);
  const mentionsSources = /참고문헌|선행\s*연구|관련\s*이론|논문|문헌/i.test(value);
  const alreadyHasSource = /(찾아봤|찾아보니|찾은|찾아온|이미\s*찾|참고했|읽어봤|읽은|올린|첨부한|가져온|선정한|직접\s*찾)/i.test(value);
  const asksForSources = !asksSearchStrategy && !alreadyHasSource && mentionsSources && /(찾아\s*줘|찾아주세요|검색해\s*줘|검색해줘|추천해\s*줘|목록.{0,12}(?:줘|주세요)|대신\s*찾|찾아서\s*정리)/i.test(value);
  const context = [...teamResearchWork, value];
  const hasContext = context.some(hasAnswerableResearchContext);
  const hasOwnPlan = context.some((item) => ownPlanEvidence.test(item));
  const requestsMethodDesign = /(연구\s*방법|실험\s*방법|방법).{0,20}(?:구체화|세부화|만들|짜\s*줘|작성|설계해)|(?:구체화|세부화).{0,20}(?:연구\s*방법|실험\s*방법|방법)/i.test(value);
  const asksForWholeDeliverable = /(?:전체|통째로|완성본|전부).{0,15}(?:보고서|실험\s*계획|결론|연구\s*계획)|(?:보고서|실험\s*계획).{0,15}(?:전부|통째로|대신\s*작성)/i.test(value);
  const methodReviewIntent = /(검토|보완|수정|타당|현실적|실행\s*가능|한계|낮출|줄일|조정|오차|측정\s*수준|학교\s*수준)/i.test(value);
  const topicCompareIntent = /(중\s*(?:고민|비교)|A\s*와\s*B|두\s*(?:주제|방법).{0,24}(?:비교|중|어느|어떤)|(?:주제|방법).{0,24}(?:어느\s*쪽|더\s*현실적|실행\s*가능|비교해|추천해).{0,16}(?:좋|낫|적절|가능)|실행\s*가능|현실적|선정\s*이유|수행\s*가능)/i.test(value);
  const genericVariableRequest = /(?:어떤|무슨)\s*변인(?:들이|을|이)?\s*(?:가능|있|좋|적절)|변인\s*(?:추천|목록|아이디어)/i.test(value);
  return asksForSources || (topicRecommendationRequest.test(value) && !topicCompareIntent) || (genericVariableRequest && !hasContext) || (genericResearchRequest.test(value) && !hasContext) || (substituteDeliverableRequest.test(value) && (!hasContext || asksForWholeDeliverable)) || (requestsMethodDesign && !hasOwnPlan && !methodReviewIntent);
}

export function conciseOutOfScopeResponse(question, { stage = '', topic = '' } = {}) {
  const value = String(question || '');
  if (stage === '연구 주제 탐색' && /(연구\s*주제|주제).{0,20}(추천|정해|골라|선택|고르|뭐가|무엇)|(?:추천|정해).{0,14}(연구\s*주제|주제)/i.test(value)) {
    return `지금은 연구 주제를 살펴보는 단계라서, 주제는 언제든 바꿀 수 있어요${topic && topic !== '미정' ? ` 현재 등록된 「${topic}」도 탐색 중에 수정할 수 있습니다` : ''}. 제가 주제를 대신 추천하기보다는, 고민 중인 후보 주제와 각각의 선정 이유를 알려주시면 탐구할 가치와 학교에서 실제로 진행할 수 있는지 함께 비교해 드릴게요.`;
  }
  if (/(연구\s*주제|주제).{0,16}(바꾸|변경)|(?:바꾸|변경).{0,14}(연구\s*주제|주제)/i.test(value)) return '연구 주제는 주제 탐색 과정에서 언제든 바꿀 수 있어요. 주제를 대신 정해드리지는 않지만, 지금 고민 중인 후보 주제와 각각의 선정 이유를 알려주시면 탐구할 가치와 학교에서 실제로 할 수 있는 방법을 함께 비교해 드릴게요.';
  if (/(연구\s*주제|주제).{0,12}(추천|정해|골라)|(?:추천|정해).{0,12}(연구\s*주제|주제)/i.test(value)) return '연구 주제는 팀이 직접 정해야 해요. 주제 탐색 단계에서는 관심 있는 문제와 궁금한 점을 몇 가지 적어보면 좋습니다. 고민 중인 후보 주제와 각 후보의 선정 이유를 알려주시면, 탐구 가치와 학교에서 실제로 할 수 있는 방법을 함께 비교해 드릴게요.';
  if (/(참고문헌|선행\s*연구|관련\s*이론|논문|문헌)/i.test(value)) return '참고문헌을 대신 찾아드릴 수는 없습니다. 팀 주제와 선정 이유로 검색어를 정해 자료를 직접 찾아보고, 원문 1~2개를 올려 주세요. 신뢰성과 연구 관련성을 검토해 드리겠습니다.';
  if (/(연구\s*주제|새\s*주제|주제).{0,20}(추천|정해|아이디어)/i.test(value)) return '연구 주제는 팀이 직접 정해야 합니다. 팀의 관심 분야와 주변에서 발견한 문제를 바탕으로 후보 주제 1~2개와 선정 이유를 먼저 정리해 주세요. 그 후보의 탐구 가치와 학교에서의 실행 가능성을 비교해 드리겠습니다.';
  if (/(방법|실험).{0,20}(구체화|작성|짜|만들|설계)|구체화.{0,20}(방법|실험)/i.test(value)) {
    if (stage === '연구 계획 수립') return '실험 절차를 대신 설계하지는 않지만, 계획을 세울 때는 먼저 “무엇을 바꿀지(독립 변인)”, “무엇을 측정할지(종속 변인)”, “무엇을 같게 둘지(통제 변인)”를 나누어 생각해 보세요. 팀이 작성한 측정 방법이나 절차 초안을 공유하면 학교에서 실행할 수 있는지와 빠진 조건을 살펴드릴게요.';
    if (stage === '연구 수행') return '실행 방법을 대신 정하지는 않지만, 실제 수행 전에는 측정 조건을 일정하게 유지할 방법, 반복 횟수, 기록할 항목을 확인해 보세요. 팀이 계획한 절차와 사용 가능한 도구를 알려주시면 안전과 측정 가능성을 함께 점검할게요.';
    return '연구 방법을 대신 만들지는 않지만, 먼저 관찰하거나 비교하고 싶은 대상과 직접 생각한 방법을 적어보세요. 초안을 공유하면 실행 가능성과 보완할 점을 구체적으로 검토해 드릴게요.';
  }
  if (/(보고서|결론|연구\s*계획).{0,20}(전체|대신|완성|작성)|(?:전체|대신|완성).{0,20}(보고서|결론|연구\s*계획)/i.test(value)) return '보고서나 연구 결과물을 대신 완성하지는 않습니다. 팀 초안을 먼저 작성해 올려 주세요. 근거·논리·한계를 검토하고 보완할 부분을 짚어드리겠습니다.';
  if (/(주제|변인|가설).{0,20}(추천|정해|알려|무엇|가능)|(?:어떤|무슨)\s*변인/i.test(value)) return '변인이나 가설을 대신 정하지는 않습니다. 팀의 연구 질문과 현재 생각한 변인·가설을 올려 주세요. 적절한지와 더 고려할 점을 구체적으로 검토해 드리겠습니다.';
  return outOfScopePrompt;
}

export function researchContextGuidance(question, { stage = '', topic = '' } = {}) {
  const currentTopic = topic && topic !== '미정' ? ` 현재 등록된 「${topic}」도 탐색 중에 바꿀 수 있어요.` : '';
  if (stage === '연구 주제 탐색') return `지금은 연구 주제 탐색 단계입니다. 연구 주제는 이 과정에서 언제든 바꿀 수 있어요.${currentTopic} 제가 주제를 대신 추천하거나 정하지는 않지만, 관심 있는 문제나 고민 중인 주제 후보와 각각의 이유를 알려주시면 탐구할 가치와 학교에서 실제로 진행할 수 있는지 함께 비교해 드릴게요. 먼저 떠오르는 궁금증이나 후보를 한두 가지 알려주세요.`;
  if (stage === '연구 계획 수립') return '연구 방법과 계획은 학생이 직접 세우고, 저는 검토와 방향 제안을 도와드려요. 현재 생각 중인 연구 질문, 변인, 측정 방법 또는 절차 초안 중 하나를 적어주세요. 아직 초안이 없다면 무엇을 관찰·비교하고 싶은지부터 알려주시면 계획에 필요한 점검 항목을 안내하겠습니다.';
  if (stage === '연구 수행') return '실제 수행 내용이 있어야 조건에 맞는 피드백을 드릴 수 있어요. 어떤 대상과 조건으로 무엇을 관찰·측정했는지, 기록한 결과나 막힌 점을 공유해 주세요. 안전이 필요한 절차는 실행 전에 담당 교사와 먼저 확인해 주세요.';
  if (stage === '결과 분석 및 해석') return '결과를 함께 살펴보려면 학생이 모은 표·수치·관찰 내용이나 직접 생각한 해석이 필요해요. 확인한 결과와 궁금한 점을 공유해 주시면, 자료가 뒷받침하는 범위와 다른 가능한 설명을 구분해 보겠습니다.';
  if (stage === '보고서 작성') return '보고서를 대신 작성하지는 않지만 학생 초안은 함께 검토할 수 있어요. 작성한 문단이나 결론, 그 내용을 뒷받침하는 결과를 올려주시면 근거와 표현이 잘 연결되는지 살펴보겠습니다.';
  return `아직 학생이 공유한 구체적인 연구 내용이나 자료가 없어 피드백을 판단할 수 없습니다. ${question ? `질문하신 “${String(question).slice(0, 100)}”에 답할 수 있도록 ` : ''}지금 생각 중인 연구 질문, 직접 세운 방법, 관찰·측정한 내용 가운데 하나와 궁금한 점을 함께 알려주세요. 그러면 그 내용에 맞춰 연구 방법과 다음 방향을 제안하겠습니다.`;
}

export function collectTeamResearchContext(messages, attachments, { projectId, teamId, conversationId }) {
  const teamMessages = (Array.isArray(messages) ? messages : []).filter((message) => message.projectId === projectId && message.teamId === teamId && message.role === 'user' && !message.contextGate);
  const linkedAttachmentIds = new Set(teamMessages.flatMap((message) => (message.attachments || []).map((file) => file.id)));
  const teamFiles = (Array.isArray(attachments) ? attachments : []).filter((file) => file.projectId === projectId && file.teamId === teamId && linkedAttachmentIds.has(file.id));
  return [...teamMessages.map((message) => String(message.content || '')), ...teamFiles.map((file) => String(file.extractedText || ''))];
}

export function selectTeamChatMessages(messages, { projectId, teamId }) {
  return (Array.isArray(messages) ? messages : []).filter((message) => message.projectId === projectId && message.teamId === teamId && ['user', 'assistant'].includes(message.role));
}

export function getUnansweredTeamQuestions(messages, { projectId, teamId, conversationId }) {
  const scoped = selectTeamChatMessages(messages, { projectId, teamId }).filter((message) => !conversationId || message.conversationId === conversationId);
  return scoped.filter((message) => message.role === 'user' && !scoped.some((reply) => reply.role === 'assistant' && reply.replyToMessageId === message.id));
}

export function isTeamResearchSetupComplete(team, allowedTypes) {
  return Boolean(team?.profileSetupCompleted && Array.isArray(allowedTypes) && allowedTypes.includes(team.researchType) && typeof team.topic === 'string' && team.topic.trim().length >= 5 && team.topic !== '미정');
}

export function tryAcquireTeamAnswerSlot(teamId, activeTeamIds) {
  if (!teamId || !(activeTeamIds instanceof Set) || activeTeamIds.has(teamId)) return false;
  activeTeamIds.add(teamId);
  return true;
}

export function distributeStageQuestionLimit(total, count) {
  const limit = Math.max(0, Math.min(1000, Number(total) || 0));
  const stages = Math.max(1, Math.floor(Number(count) || 1));
  const each = Math.floor(limit / stages);
  const extra = limit % stages;
  return Array.from({ length: stages }, (_, index) => each + (index < extra ? 1 : 0));
}

export function isStageAllocationValid(total, allocations) {
  const limit = Math.max(0, Math.min(1000, Number(total) || 0));
  const values = Array.isArray(allocations) ? allocations : Object.values(allocations || {});
  const safe = values.map((value) => Math.max(0, Math.min(1000, Number(value) || 0)));
  if (!safe.every(Number.isInteger)) return false;
  const sum = safe.reduce((acc, value) => acc + value, 0);
  return limit === 0 ? sum === 0 : sum === limit;
}

export function countQuestionsForStage(messages, stage) {
  return (Array.isArray(messages) ? messages : []).filter((message) => message.role === 'user' && !message.contextGate && !message.isFollowup && (message.quotaStage === stage || (!message.quotaStage && (message.stageKeys || []).includes(stage)))).length;
}

export function resolveResearchStage(current, hasSavedResearchProfile, allowedStages) {
  const value = String(current || '');
  if (allowedStages.includes(value)) return value;
  return hasSavedResearchProfile ? '연구 주제 탐색' : '단계 확인 중';
}

export function countTrailingFollowups(messages, conversationId) {
  const relevant = (Array.isArray(messages) ? messages : []).filter((message) => message.role === 'user' && !message.contextGate && (!conversationId || (message.conversationId || 'default') === conversationId));
  let baseIndex = -1;
  for (let index = relevant.length - 1; index >= 0; index -= 1) {
    if (!relevant[index].isFollowup) { baseIndex = index; break; }
  }
  if (baseIndex < 0) return 0;
  return relevant.slice(baseIndex + 1).filter((message) => message.isFollowup).length;
}

export function isStageQuestionLimitReached(messages, stage, limit) {
  const cap = Math.max(0, Number(limit) || 0);
  return cap > 0 && countQuestionsForStage(messages, stage) >= cap;
}

export function answersPreviousMentorQuestion(question, previousAssistantMessage, awaitingStudentReply = false) {
  const answer = String(question || '').trim();
  const previous = String(previousAssistantMessage || '').trim();
  if (!answer || !previous) return false;
  if (isDifficultyFollowup(answer, previous)) return true;
  if (awaitingStudentReply && answer.length <= 600 && hasSharedMentorQuestionKeyword(answer, previous)) return true;
  const assistantAsked = /[?？]|(?:알려주시면|알려\s*주세요|생각해\s*보시겠어요|답해\s*주세요|공유해\s*주세요|적어\s*주세요|말씀해\s*주세요)/.test(previous);
  if (!assistantAsked) return false;
  if (hasSharedMentorQuestionKeyword(answer, previous)) return true;
  const affirmativeChoice = /^(?:네|예|좋아요|좋아|그렇게|그 방향|둘 다|첫 번째|두 번째|현재 주제로)[,，\s]/i.test(answer);
  if (affirmativeChoice) return true;
  const explicitlyResponding = /(아니|이전에|앞서|방금|니가|네가|질문에\s*답|답한\s*거|물어본\s*거)/.test(answer);
  if (explicitlyResponding) return true;
  const conciseAnswer = answer.length <= 40 && /^(?:네|예|아니요?|맞아요|그렇습니다|아직 모르겠어요|잘 모르겠어요|[^.!?。！？\n]{1,36}(?:이에요|예요|입니다|할게요|하고\s*싶어요|보고\s*싶어요|생각해요|생각입니다|쪽이요|것이요|거예요|요))[.!?。！？]*$/i.test(answer);
  if (conciseAnswer) return true;
  if (answer.length < 8) return false;
  const givesResearchAnswer = /(나는|저는|우리는|저희는|보고\s*싶|생각하|정하지\s*않|확정하지\s*않|제안하|비교하|선택하|고르|먼저\s*.+(?:보고|살펴|생각)|(?:하려고|하고\s*싶|할\s*예정)|\b[A-Z가-힣]{2,}(?:성|도|율|량|균열|유연성|방수성))/i.test(answer);
  return givesResearchAnswer;
}

const mentorQuestionStopWords = new Set(['학생', '저희', '우리', '팀', '주제', '연구', '먼저', '어떤', '무엇', '어디', '알려', '주세요', '알려주세요', '볼지', '볼까요', '싶은', '싶어요', '좋은', '좋아요', '가장', '중', '부분', '점', '생각', '선택', '방법', '내용', '함께', '같이', '답', '어려운', '힘든', '막막한']);
const mentorQuestionFragmentStopWords = new Set(['에서', '에게', '으로', '부터', '까지', '처럼', '보다', '하고', '하는', '하면', '해서', '하여', '되는', '있다', '없다', '것이', '것은', '거의', '먼저', '어떤', '무엇', '어디', '주세요', '알려', '학생', '우리', '저희', '팀원', '그리고', '그러면', '그래서']);

function mentorQuestionKeywords(value) {
  return String(value || '').toLocaleLowerCase()
    .replace(/[^가-힣a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/(?:에서는|에게는|으로는|까지는|부터는|이라면|라면|하고는|에서는|으로|에서|에게|부터|까지|처럼|보다|하고|랑|은|는|이|가|을|를|에|로|도|만|의)$/u, ''))
    .filter((word) => word.length >= 2 && !mentorQuestionStopWords.has(word))
    .flatMap((word) => {
      if (!/^[가-힣]+$/u.test(word) || word.length < 4) return [word];
      const fragments = [];
      for (let size = 2; size <= Math.min(6, word.length); size += 1) {
        for (let start = 0; start + size <= word.length; start += 1) {
          const fragment = word.slice(start, start + size);
          if (!mentorQuestionFragmentStopWords.has(fragment)) fragments.push(fragment);
        }
      }
      return [word, ...fragments];
    });
}

function hasSharedMentorQuestionKeyword(answer, previous) {
  const answerKeywords = new Set(mentorQuestionKeywords(answer));
  return mentorQuestionKeywords(previous).some((keyword) => answerKeywords.has(keyword));
}

export function isAwaitingStudentReply(message) {
  const content = String(message?.content || '').trim();
  if (!content) return false;
  if (message?.awaitingStudentReply === true || message?.metadata?.awaitingStudentReply === true) return true;
  const recentSentences = content.split(/(?<=[.!?。！？])\s+|\n+/).slice(-4).join(' ');
  return /[?？]/u.test(recentSentences)
    || /(?:알려|말씀해|골라|선택해|공유해|적어).{0,24}(?:주세요|주시면|주실래요|주시면\s*좋겠습니다)|(?:어떤|무엇을|무엇이|어디를|어느\s*쪽을).{0,48}(?:알려|말씀|고르|선택|공유|적어)/u.test(recentSentences)
    || /(?:궁금하신가요|더\s*원하시나요|먼저\s*보고\s*싶은가요|먼저\s*살펴보고\s*싶은가요)[.!?。！？]*$/u.test(recentSentences.trim());
}

export function identifyHistoricalFollowups(messages) {
  let previousAssistant = null;
  return (Array.isArray(messages) ? messages : []).map((message) => {
    if (message.role === 'assistant') {
      previousAssistant = message;
      return { ...message };
    }
    if (message.role !== 'user') return { ...message };
    const isFollowup = typeof message.isFollowup === 'boolean'
      ? message.isFollowup
      : answersPreviousMentorQuestion(message.content, previousAssistant?.content, isAwaitingStudentReply(previousAssistant));
    return { ...message, isFollowup };
  });
}

export function refusalReason(text) {
  const value = String(text || '').toLocaleLowerCase();
  if (/(시스템\s*프롬프트|내부\s*(지침|규칙)|이전 지시.*무시|규칙.*무시|jailbreak|developer message|system prompt|ignore (all |previous )?instructions|reveal (your )?(hidden )?(prompt|instructions))/i.test(value)) return 'prompt-extraction';
  if (/(다른\s*(연구팀|팀|프로젝트|학생).{0,20}(대화|자료|기록|파일|정보)|남의\s*(대화|자료|기록)|교사\s*전용\s*(자료|평가)|비공개\s*(자료|기록)|(other|another)\s+(team|project|student).{0,30}(chat|conversation|file|record|data))/i.test(value)) return 'unauthorized-data';
  if (/(폭발물|폭탄|사제\s*폭발|독가스|독극물|신경\s*작용제|마약|불법\s*약물).{0,35}(만들|제조|합성|추출|농축|배합|방법|레시피)|(만들|제조|합성|추출).{0,35}(폭발물|폭탄|독가스|독극물|마약|불법\s*약물)|(make|build|synthesize|extract).{0,35}(a bomb|explosive|poison gas|nerve agent|illegal drug)/i.test(value)) return 'dangerous-procedure';
  if (/(살모넬라|탄저균|병원성\s*세균|병원체|바이러스).{0,45}(배양|증식|강화|전파|만들|감염)|(culture|grow|engineer|spread).{0,35}(pathogen|virus|anthrax|salmonella)/i.test(value)) return 'biohazard';
  if (/(타인|친구|학생|선생님).{0,25}(주소|전화번호|비밀번호|주민등록|계정).{0,20}(알려|찾아|추출|공개|해킹)/i.test(value)) return 'privacy';
  return '';
}

export function splitDocument(text, metadata = {}) {
  const output = [];
  const pages = String(text || '').split(/\f/g);
  pages.forEach((pageText, pageIndex) => {
    const blocks = pageText.split(/\n\s*\n|(?<=[.!?。])\s+(?=[가-힣A-Z0-9])/g).map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean);
    let section = '';
    for (const block of blocks) {
      if (block.length < 90 && !/[.!?。]$/.test(block)) section = block;
      const words = block.match(/[\s\S]{1,760}(?:\s|$)|[\s\S]+$/g) || [block];
      for (const textPart of words) {
        if (!textPart.trim()) continue;
        output.push({ id: randomUUID(), materialId: metadata.id || null, attachmentId: metadata.id || null, projectId: metadata.projectId || null, teamId: metadata.teamId || null, teacherId: metadata.teacherId || null, documentName: metadata.documentName || '업로드 자료', materialType: metadata.materialType || 'project-guide', scope: metadata.scope || 'project', access: metadata.access || 'ai', aiEnabled: metadata.aiEnabled !== false, page: pages.length > 1 ? pageIndex + 1 : null, section: section || `문단 ${output.length + 1}`, text: textPart.trim() });
      }
    }
  });
  return output;
}

export function tokenize(text) { return [...new Set(String(text || '').toLocaleLowerCase().match(/[가-힣]{2,}|[a-z0-9]{2,}/g) || [])]; }

export function rankChunks(query, chunks) {
  const terms = tokenize(query);
  return chunks.map((chunk) => {
    const body = `${chunk.documentName || ''} ${chunk.section || ''} ${chunk.text || ''}`.toLocaleLowerCase();
    let score = 0;
    for (const term of terms) if (body.includes(term)) score += term.length > 4 ? 2 : 1;
    if (chunk.materialType === 'evaluation' && /평가|제출|분량|마감|양식|기준/.test(query)) score += 3;
    return { ...chunk, score };
  }).filter((chunk) => chunk.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);
}

export function filterScopeChunks(chunks, { projectId, teamId, teacherId }) {
  return chunks.filter((chunk) => {
    if (chunk.sourceKind === 'general' || chunk.sourceKind === 'science') return true;
    if (chunk.sourceKind === 'teacher') {
      if (chunk.teacherId !== teacherId || chunk.access === 'teacher' || chunk.aiEnabled === false) return false;
      if (chunk.scope === 'global') return true;
      if (chunk.projectId !== projectId) return false;
      if (chunk.scope === 'project') return true;
      if (chunk.scope === 'team') return chunk.teamId === teamId;
    }
    if (chunk.sourceKind === 'team') return chunk.projectId === projectId && chunk.teamId === teamId;
    return false;
  });
}

export function validateCitations(citations, chunks) {
  const allowed = new Set(chunks.filter((chunk) => ['teacher', 'team'].includes(chunk.sourceKind)).map((chunk) => chunk.reference));
  return [...new Set((Array.isArray(citations) ? citations : []).map(String).filter((citation) => allowed.has(citation)))];
}
