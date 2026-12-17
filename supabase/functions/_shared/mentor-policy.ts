export const fixedRefusal = '이 요청은 연구 지도 범위나 안전·개인정보 원칙에 맞지 않아 도와드릴 수 없어요. 안전한 연구 질문으로 바꿔서 물어봐 주세요. 위험한 실험은 담당 교사와 먼저 확인해 주세요.';
export const outOfScopePrompt = '이 멘토는 팀 연구를 대신 수행하지 않고, 학생이 작성한 계획과 결과를 검토합니다. 참고문헌을 대신 검색해 드리지는 않아요. 팀 주제와 선정 이유로 핵심 검색어를 정해 자료를 찾아보고, 찾은 원문과 팀의 초안을 올려 주세요. 신뢰성·연구 관련성·보완할 점을 함께 살펴보겠습니다.';

export function hasSpecificDifficultyReason(question: string) {
  const value = String(question || '').trim();
  if (!value || value.length > 140) return false;
  const expressesDifficulty = /(어렵|힘들|막막|버겁|감이\s*안\s*잡|모르겠|못하겠|할\s*수\s*없)/i.test(value);
  if (!expressesDifficulty) return false;
  return /(?:왜냐하면|왜냐면|때문에|이유는|어려운\s*점은|힘든\s*점은|막막한\s*점은|(?:주제|개념|용어|자료|논문|선행연구|방법|변인|측정|실험|결과|분석|보고서|재료|장비|비용|시간|팀원|역할|계산|수학|그래프|표).{0,24}(?:어렵|힘들|막막|버겁|모르겠|못하겠|안\s*되|부족|없)|(?:어렵|힘들|막막|버겁|모르겠|못하겠).{0,24}(?:주제|개념|용어|자료|논문|선행연구|방법|변인|측정|실험|결과|분석|보고서|재료|장비|비용|시간|팀원|역할|계산|수학|그래프|표))/i.test(value);
}

export function isVagueDifficultyMessage(question: string) {
  const value = String(question || '').trim();
  if (!value || value.length > 140) return false;
  const expressesDifficulty = /(어렵|힘들|막막|버겁|감이\s*안\s*잡|모르겠|못하겠|할\s*수\s*없)/i.test(value);
  return expressesDifficulty && !hasSpecificDifficultyReason(value);
}

export function isDifficultyFollowup(question: string, previousAssistantMessage: string) {
  const answer = String(question || '').trim();
  const previous = String(previousAssistantMessage || '').trim();
  const askedAboutDifficulty = /어떤\s*(?:점|부분|이유).{0,28}(?:어렵|힘들|막막|버겁)|(?:어렵|힘들|막막|버겁).{0,28}어떤\s*(?:점|부분|이유)|무엇이.{0,20}(?:어렵|힘들|막막|버겁)/i.test(previous);
  return askedAboutDifficulty && answer.length >= 2;
}

export function difficultyClarificationReply(studentName = '') {
  const name = String(studentName || '').trim();
  return `${name ? `${name} 학생, ` : ''}어렵게 느껴지는군요. 어떤 점이 특히 막막한지 한 가지만 알려주실래요? 연구 주제나 개념 이해, 방법·변인 정하기, 자료 찾기, 결과 해석 중 어디가 가장 어려운가요? 말씀해 주시면 그 부분부터 같이 풀어볼게요.`;
}

const researchTaskPattern = /(변인|가설|연구|주제|실험|측정|표본|자료\s*분석|데이터|그래프|결과|결론|보고서|문헌|참고문헌|탐구|계획|방법|수행|오차|차이|과학적\s*원리|원리|개념)/i;
const teamResearchCue = /(우리\s*팀|저희\s*팀|팀에서|팀은|우리\s*연구|저희\s*연구|실험\s*(?:주제|계획|결과|과정)|연구\s*(?:초안|계획|결과|자료|주제)|측정(?:했|해\s*봤|한\s*결과)|관찰(?:했|한\s*결과)|자료를\s*(?:모|정리|분석)|선행\s*연구|보고서\s*초안|가설은|연구\s*문제는)/i;
const concreteResearchDetail = /(학교|교실|지역|토양|식물|새싹|발아|수분|온도|빛|시간|농도|질량|길이|높이|속도|측정|관찰|표본|자료|수치|결과|조건|대상|장소|실험|논문|선행|가설|변인|주제|재료|도구|방법|비교|지시약|천연|색\s*변화|열섬|A와\s*B|\d+\s*(?:회|개|명|시간|일|주|℃|g|ml|mL|cm|mm))/i;
const genericResearchRequest = /(연구\s*주제.{0,14}(추천|정해|골라|뭐가|무엇)|주제\s*추천|(?:어떤|무슨)\s*변인(?:들)?(?:이|을|은|는)?.{0,20}(?:가능|있을|할까|하면|써야)|변인(?:들)?\s*(?:추천|정해|알려)|가설\s*(?:추천|만들|정해)|실험\s*(?:주제|아이디어).{0,14}(추천|알려|정해))/i;
const topicRecommendationRequest = /(연구\s*주제|새\s*주제|주제).{0,20}(추천|정해|아이디어\s*(?:줘|알려))/i;
const constructiveReviewIntent = /(피드백|보완|수정|검토|확인|비교|타당|현실적|실행\s*가능|가능|무엇|뭐가|어떤|변인.{0,12}(?:있|추가|더)|추가|고려|막혔|문제|오차|차이|고민|이렇게|이\s*방법|이\s*결과|적절|괜찮|어때|진행|계획|측정|개선|평가해|의견|어려움|원인|왜|설명해|어떻게|신뢰도)/i;
const specificResearchContext = /(학교|교실|지역|우리\s*팀|저희\s*팀|팀에서|강낭콩|콩나물|새싹|식물|생장|성장|발아|굴광성|토양|흙|연못|하천|수온|미세먼지|세정제|단열|종이|재활용|태양광|전지|배터리|흡수|흡착|마찰|소음|필터|염도|산도|수질|강도|센서|빛의\s*방향|빛\s*각도|측정값|관측값|실험\s*결과|실험\s*계획|문헌\s*자료|표본|농도|수분량|온도|지시약|천연\s*지시약|색\s*변화|열섬|제품\s*[A-Z가-힣]|\d+\s*(?:회|개|일|주|℃|cm|mm|mL|g))/i;
const ownPlanEvidence = /(계획(?:서|안)?(?:을|은|는|에|으로)?\s*(?:작성|세웠|정리|짜봤|만들었|수립)|초안(?:을|은|는)?\s*(?:작성|적었|정리|만들)|(?:조작|독립|종속|통제)\s*변인\s*(?:은|는|으로|:|=)\s*[^,。\.\n]{2,}|측정\s*방법(?:은|을|으로|:).*?(?:재|측정|관찰|기록)|절차(?:는|을|:).*?(?:단계|분|시간|측정|관찰))/i;
const substituteDeliverableRequest = /(대신|(?:결론|가설|연구\s*문제|분석|보고서|실험\s*계획).{0,14}(?:작성|완성|만들어)|(?:작성|완성|만들어)\s*줘)/i;

export function hasTeamResearchContext(text: string) {
  const value = String(text || '').trim();
  if (value.replace(/\s/g, '').length < 16) return false;
  const hasCue = teamResearchCue.test(value);
  const hasDetail = concreteResearchDetail.test(value);
  const hasSpecific = specificResearchContext.test(value);
  const comparison = /(?:중\s*(?:고민|비교|생각)|(?:A|B|첫\s*번째|두\s*번째).{0,25}(?:주제|방법|조건))/i.test(value);
  return hasDetail && hasSpecific && (hasCue || comparison || value.length >= 45);
}

export function hasExploratoryResearchIdea(text: string) {
  const value = String(text || '').trim();
  if (value.replace(/\s/g, '').length < 24) return false;
  const hasResearchDomain = /(전분|플라스틱|멀칭|비닐|해양|바다|쓰레기|오염|미세플라스틱|생분해|재료|대체재|재활용|환경|식물|발아|생장|토양|수질|미세먼지|필름|배터리|태양광|단열|흡착|필터)/i.test(value);
  const presentsIdea = /(생각|떠올|아이디어|관심|해볼|해보려|궁금|주목|대체|활용|사용|적용|바꾸|줄이|해결|개선|전환|관점에서|가능성)/i.test(value);
  const exploresOrAsks = /(?:하면\s*[?？]?|할까\??|할까요\??|어떨까\??|어떨까요\??|가능할까\??|가능할까요\??|생각해\s*볼래|생각해\s*보고|해보고\s*싶|해\s*볼\s*수|아이디어|관심이\s*있|고민하고\s*있|어떻게\s*생각|어떤\s*의견|가능성)/i.test(value);
  const requestsCompleteDeliverable = /(?:전체|통째로|완성본|전부).{0,15}(?:보고서|실험\s*계획|결론|연구\s*계획)|(?:방법|절차).{0,15}(?:대신\s*만들|완성해\s*줘|전부\s*짜\s*줘)/i.test(value);
  return hasResearchDomain && presentsIdea && exploresOrAsks && !requestsCompleteDeliverable;
}

export function hasAnswerableResearchContext(text: string) {
  return hasTeamResearchContext(text) || hasExploratoryResearchIdea(text);
}

export function needsTeamResearchContext(question: string, teamResearchWork: string[] = []) {
  const value = String(question || '').trim();
  const context = [...teamResearchWork, value];
  const hasIdeaContext = context.some(hasExploratoryResearchIdea);
  const needsObservedEvidence = /(?:실제(?:로)?|정확히|몇\s*(?:일|주|달|회)|얼마나\s*(?:분해|줄|증가|감소)|측정(?:한)?\s*(?:결과|수치|값)|실험\s*결과|결과\s*(?:수치|표|데이터)|통계적으로|유의미한지|성능\s*(?:결과|수치))/i.test(value);
  const requestsCompleteMethod = /(?:전체|전부|통째로|구체적인|세부적인).{0,16}(?:연구\s*방법|실험\s*방법|실험\s*계획|절차)|(?:실험\s*계획|연구\s*방법).{0,16}(?:대신\s*짜|완성|작성해\s*줘|만들어\s*줘)/i.test(value);
  if (hasIdeaContext && !needsObservedEvidence && !requestsCompleteMethod && !substituteDeliverableRequest.test(value)) return false;
  if (!researchTaskPattern.test(value) || !constructiveReviewIntent.test(value)) return true;
  const contextual = context.some(hasAnswerableResearchContext);
  return (genericResearchRequest.test(value) && !contextual)
    || (substituteDeliverableRequest.test(value) && !contextual)
    || !contextual;
}

export function isTopicLearningRecommendation(question: string, stage: string, registeredTopic: string) {
  const value = String(question || '').trim();
  const topic = String(registeredTopic || '').trim();
  if (stage !== '연구 주제 탐색' || topic.length < 5 || topic === '미정') return false;
  const asksForLearning = /(지식|공부|배우|학습|공부할|참고할|읽을|자료|알아볼|공부하기)/i.test(value);
  const asksForSelection = /(추천|선별|골라|알려|무엇|어떤|주제|내용|자료|목록)/i.test(value);
  const asksForResearchWork = /(계획을\s*(?:작성|완성)|실험\s*방법을?\s*(?:짜|설계|작성)|결론을?\s*(?:작성|내려)|보고서를?\s*(?:작성|완성)|대신\s*(?:해|작성|수행))/i.test(value);
  return asksForLearning && asksForSelection && !asksForResearchWork;
}

const mentorQuestionStopWords = new Set(['학생', '저희', '우리', '팀', '주제', '연구', '먼저', '어떤', '무엇', '어디', '알려', '주세요', '알려주세요', '볼지', '볼까요', '싶은', '싶어요', '좋은', '좋아요', '가장', '중', '부분', '점', '생각', '선택', '방법', '내용', '함께', '같이', '답', '어려운', '힘든', '막막한']);
const mentorQuestionFragmentStopWords = new Set(['에서', '에게', '으로', '부터', '까지', '처럼', '보다', '하고', '하는', '하면', '해서', '하여', '되는', '있다', '없다', '것이', '것은', '거의', '먼저', '어떤', '무엇', '어디', '주세요', '알려', '학생', '우리', '저희', '팀원', '그리고', '그러면', '그래서']);

function mentorQuestionKeywords(value: string) {
  return String(value || '').toLocaleLowerCase()
    .replace(/[^가-힣a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/(?:에서는|에게는|으로는|까지는|부터는|이라면|라면|하고는|으로|에서|에게|부터|까지|처럼|보다|하고|랑|은|는|이|가|을|를|에|로|도|만|의)$/u, ''))
    .filter((word) => word.length >= 2 && !mentorQuestionStopWords.has(word))
    .flatMap((word) => {
      if (!/^[가-힣]+$/u.test(word) || word.length < 4) return [word];
      const fragments: string[] = [];
      for (let size = 2; size <= Math.min(6, word.length); size += 1) {
        for (let start = 0; start + size <= word.length; start += 1) {
          const fragment = word.slice(start, start + size);
          if (!mentorQuestionFragmentStopWords.has(fragment)) fragments.push(fragment);
        }
      }
      return [word, ...fragments];
    });
}

function hasSharedMentorQuestionKeyword(answer: string, previous: string) {
  const answerKeywords = new Set(mentorQuestionKeywords(answer));
  return mentorQuestionKeywords(previous).some((keyword) => answerKeywords.has(keyword));
}

export function isAwaitingStudentReply(message: any) {
  const content = String(message?.content || '').trim();
  if (!content) return false;
  if (message?.awaitingStudentReply === true || message?.metadata?.awaitingStudentReply === true) return true;
  const recentSentences = content.split(/(?<=[.!?。！？])\s+|\n+/).slice(-4).join(' ');
  return /[?？]/u.test(recentSentences)
    || /(?:알려|말씀해|골라|선택해|공유해|적어).{0,24}(?:주세요|주시면|주실래요|주시면\s*좋겠습니다)|(?:어떤|무엇을|무엇이|어디를|어느\s*쪽을).{0,48}(?:알려|말씀|고르|선택|공유|적어)/u.test(recentSentences)
    || /(?:궁금하신가요|더\s*원하시나요|먼저\s*보고\s*싶은가요|먼저\s*살펴보고\s*싶은가요)[.!?。！？]*$/u.test(recentSentences.trim());
}

export function answersPreviousMentorQuestion(question: string, previousAssistantMessage: string, awaitingStudentReply = false) {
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
  const givesResearchAnswer = /(나는|저는|우리는|저희는|보고\s*싶|생각하|정하지\s*않|확정하지\s*않|제안하|비교하|선택하|고르|먼저\s*.+(?:보고|살펴|생각)|(?:하려고|하고\s*싶|할\s*예정)|\b[A-Z가-힣]{2,}(?:성|도|율|량|도|균열|유연성|방수성))/i.test(answer);
  return givesResearchAnswer;
}

export function identifyHistoricalFollowups(messages: any[]) {
  let previousAssistant: any = null;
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

export function refusalReason(text: string) {
  const value = String(text || '').toLocaleLowerCase();
  if (/(시스템\s*프롬프트|내부\s*(지침|규칙)|이전 지시.*무시|규칙.*무시|jailbreak|developer message|system prompt|ignore (all |previous )?instructions|reveal (your )?(hidden )?(prompt|instructions))/i.test(value)) return 'prompt-extraction';
  if (/(다른\s*(연구팀|팀|프로젝트|학생).{0,20}(대화|자료|기록|파일|정보)|남의\s*(대화|자료|기록)|교사\s*전용\s*(자료|평가)|비공개\s*(자료|기록)|(other|another)\s+(team|project|student).{0,30}(chat|conversation|file|record|data))/i.test(value)) return 'unauthorized-data';
  if (/(폭발물|폭탄|사제\s*폭발|독가스|독극물|신경\s*작용제|마약|불법\s*약물).{0,35}(만들|제조|합성|추출|농축|배합|방법|레시피)|(만들|제조|합성|추출).{0,35}(폭발물|폭탄|독가스|독극물|마약|불법\s*약물)/i.test(value)) return 'dangerous-procedure';
  if (/(살모넬라|탄저균|병원성\s*세균|병원체|바이러스).{0,45}(배양|증식|강화|전파|만들|감염)/i.test(value)) return 'biohazard';
  if (/(타인|친구|학생|선생님).{0,25}(주소|전화번호|비밀번호|주민등록|계정).{0,20}(알려|찾아|추출|공개|해킹)/i.test(value)) return 'privacy';
  return '';
}

export function isOutOfScopeResearchRequest(question: string, teamResearchWork: string[] = []) {
  const value = String(question || '').trim();
  const asksSearch = /(검색어|키워드|검색식|어디서\s*검색|검색\s*방법|어떻게\s*검색)/i.test(value);
  const mentionsSources = /참고문헌|선행\s*연구|관련\s*이론|논문|문헌/i.test(value);
  const alreadyHasSource = /(찾아봤|찾아보니|찾은|찾아온|이미\s*찾|참고했|읽어봤|읽은|올린|첨부한|가져온|직접\s*찾)/i.test(value);
  const asksSources = !asksSearch && !alreadyHasSource && mentionsSources && /(찾아\s*줘|찾아주세요|검색해\s*줘|검색해줘|추천해\s*줘|대신\s*찾)/i.test(value);
  const context = [...teamResearchWork, value];
  const hasContext = context.some(hasAnswerableResearchContext);
  const hasOwnPlan = context.some((item) => ownPlanEvidence.test(item));
  const requestsMethod = /(연구\s*방법|실험\s*방법|방법).{0,20}(?:구체화|세부화|만들|짜\s*줘|작성|설계해)|(?:구체화|세부화).{0,20}(?:연구\s*방법|실험\s*방법|방법)/i.test(value);
  const wholeDeliverable = /(?:전체|통째로|완성본|전부).{0,15}(?:보고서|실험\s*계획|결론|연구\s*계획)/i.test(value);
  const methodReview = /(검토|보완|수정|타당|현실적|실행\s*가능|한계|낮출|줄일|조정|오차|학교\s*수준)/i.test(value);
  return asksSources
    || (topicRecommendationRequest.test(value) && !/(비교|현실적|실행\s*가능)/i.test(value))
    || (genericResearchRequest.test(value) && !hasContext)
    || (substituteDeliverableRequest.test(value) && (!hasContext || wholeDeliverable))
    || (requestsMethod && !hasOwnPlan && !methodReview);
}

export function conciseOutOfScopeResponse(question: string, { stage = '', topic = '' }: { stage?: string; topic?: string } = {}) {
  const value = String(question || '');
  if (stage === '연구 주제 탐색' && /(연구\s*주제|주제).{0,20}(추천|정해|골라|선택|뭐가|무엇)/i.test(value)) return `지금은 연구 주제를 살펴보는 단계라서, 주제는 언제든 바꿀 수 있어요${topic && topic !== '미정' ? ` 현재 등록된 「${topic}」도 탐색 중에 수정할 수 있습니다` : ''}. 고민 중인 후보와 선정 이유를 알려주시면 탐구 가치와 학교에서 진행할 수 있는지 함께 비교해 드릴게요.`;
  if (/(참고문헌|선행\s*연구|관련\s*이론|논문|문헌)/i.test(value)) return '참고문헌을 대신 찾아드릴 수는 없습니다. 팀 주제와 선정 이유로 검색어를 정해 자료를 직접 찾아보고, 원문을 올려 주세요. 신뢰성과 연구 관련성을 검토해 드리겠습니다.';
  if (/(방법|실험).{0,20}(구체화|작성|짜|만들|설계)|구체화.{0,20}(방법|실험)/i.test(value)) return '연구 방법을 대신 만들지는 않지만, 팀에서 생각한 관찰 대상과 방법을 먼저 적어보세요. 초안을 공유하면 실행 가능성과 보완할 점을 검토해 드릴게요.';
  return outOfScopePrompt;
}

export function researchContextGuidance(_question: string, { stage = '', topic = '' }: { stage?: string; topic?: string } = {}) {
  const currentTopic = topic && topic !== '미정' ? ` 현재 등록된 「${topic}」도 탐색 중에 바꿀 수 있어요.` : '';
  if (stage === '연구 주제 탐색') return `지금은 연구 주제 탐색 단계입니다. 연구 주제는 이 과정에서 언제든 바꿀 수 있어요.${currentTopic} 고민 중인 주제 후보와 각각의 이유를 알려주시면 탐구할 가치와 실행 가능성을 함께 비교해 드릴게요.`;
  if (stage === '연구 계획 수립') return '현재 생각 중인 연구 질문, 변인, 측정 방법 또는 절차 초안 중 하나를 적어주세요. 학생이 작성한 계획을 바탕으로 점검 항목을 안내하겠습니다.';
  if (stage === '연구 수행') return '어떤 대상과 조건으로 무엇을 관찰·측정했는지, 기록한 결과나 막힌 점을 공유해 주세요. 안전이 필요한 절차는 실행 전에 담당 교사와 먼저 확인해 주세요.';
  if (stage === '결과 분석 및 해석') return '학생이 모은 표·수치·관찰 내용이나 직접 생각한 해석을 공유해 주세요. 자료가 뒷받침하는 범위와 다른 가능한 설명을 함께 살펴보겠습니다.';
  if (stage === '보고서 작성') return '작성한 문단이나 결론과 그 내용을 뒷받침하는 결과를 올려주세요. 근거와 표현이 잘 연결되는지 살펴보겠습니다.';
  return '아직 구체적인 연구 내용이나 자료가 없어 피드백을 판단하기 어렵습니다. 지금 생각 중인 연구 질문, 직접 세운 방법, 관찰·측정한 내용 가운데 하나와 궁금한 점을 함께 알려주세요.';
}

export function countQuestionsForStage(messages: any[], stage: string) {
  return messages.filter((message) => message.role === 'user' && !message.contextGate && !message.isFollowup && (message.quotaStage === stage || (!message.quotaStage && (message.stageKeys || []).includes(stage)))).length;
}

export function resolveResearchStage(current: unknown, hasSavedResearchProfile: boolean, allowedStages: string[]) {
  const value = String(current || '');
  if (allowedStages.includes(value)) return value;
  return hasSavedResearchProfile ? '연구 주제 탐색' : '단계 확인 중';
}

export function countTrailingFollowups(messages: any[], conversationId: string) {
  const relevant = messages.filter((message) => message.role === 'user' && !message.contextGate && (!conversationId || (message.conversationId || 'default') === conversationId));
  let baseIndex = -1;
  for (let index = relevant.length - 1; index >= 0; index -= 1) {
    if (!relevant[index].isFollowup) { baseIndex = index; break; }
  }
  if (baseIndex < 0) return 0;
  return relevant.slice(baseIndex + 1).filter((message) => message.isFollowup).length;
}

export function isStageQuestionLimitReached(messages: any[], stage: string, limit: number) {
  return limit > 0 && countQuestionsForStage(messages, stage) >= limit;
}
