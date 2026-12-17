export function scienceFairOptionPrompts(message) {
  if (!message?.scienceFairOptions) return [];
  if (message.scienceFairOptions === 'select') {
    const savedReferences = Array.isArray(message.scienceFairReferences) ? message.scienceFairReferences : [];
    const references = savedReferences.length ? savedReferences : recoverScienceFairReferences(message.content);
    return [
    ...references.slice(0, 4).map((reference, index) => [
      `목록에서 ${index + 1}번으로 제시한 「${reference.title}」 작품을 선택합니다. 이 작품의 확인된 연구 접근을 바탕으로 저희 주제의 새로운 연구 질문과 일반고에서 가능한 발전 방향을 설명해 주세요.`,
      `${index + 1}. ${reference.title}`,
      reference.title,
      'select'
    ]),
    ['관심 있는 작품을 찾지 못해 작품 탐색은 여기서 마치겠습니다. 연구 주제에 관해 궁금한 점이 있으면 편하게 질문해 주세요.', '관심 없습니다.', '', 'decline']
    ];
  }
  if (message.scienceFairOptions === 'develop') return [
    ['이 작품들의 연구 수준과 접근을 참고해 새로운 연구 질문 방향을 더 구체적으로 제안해 주세요. 그대로 재현하지 않고, 저희 주제만의 차별점을 생각하고 싶어요.', '새 연구 질문 방향 자세히 보기'],
    ['이 출품작들의 접근에서 배울 점을 참고해 우리 주제를 일반 고등학교의 재료와 환경에서 가능한 수준으로 발전시켜 주세요.', '일반고 수준 발전 방향 자세히 보기']
  ];
  return [
    ['네, 전국과학전람회 출품작 중 우리 팀의 연구 주제와 관련된 작품을 찾아 3~4개 소개해 주세요.', '관련 출품작 참고하기', '', 'explore'],
    ['아니요, 출품작 검색은 하지 않고 현재 주제로 새로운 연구 질문을 구체화해 보고 싶어요.', '현재 주제로 계속 탐색하기']
  ];
}

function recoverScienceFairReferences(content) {
  const text = String(content || '');
  const matches = [...text.matchAll(/\[([^\]]+?)\s+원문\s*열기\]\(https?:\/\/[^)\s]+\)/g)];
  return [...new Set(matches.map((match) => match[1].trim()).filter(Boolean))]
    .map((title) => ({ title }));
}
