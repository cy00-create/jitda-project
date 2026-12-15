import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPIC_REVIEW_RESPONSE_FORMAT, ensureTopicReviewHasSections, formatTopicReview } from './supabase/functions/_shared/topic-review-format.mjs';

test('평가, 세 개의 굵은 제목, 마무리 순서와 항목 기호를 적용한다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '민지 학생, 주제의 대상과 비교 기준이 분명하여 탐구에 적합합니다. 궁금한 점도 연구 질문으로 발전시킬 수 있습니다.',
    fit: ['토양 수분량과 발아율의 관계를 비교할 수 있습니다.', '학교 환경에서 관찰 가능한 주제입니다.'],
    improvements: ['어떤 변화에 초점을 둘지 주제 문장에서 조금 더 분명히 하면 좋겠습니다.'],
    nextQuestions: ['토양 수분량에 따라 어떤 차이가 나타날 것으로 예상하시나요?'],
    closing: '주제 문구를 다듬은 뒤 연구 계획 단계에서 측정 방법을 살펴보시면 좋겠습니다.'
  }));

  assert.match(formatted, /^민지 학생,/);
  assert.deepEqual([...formatted.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]), ['적합한 점', '보완이 필요한 점', '다음 점검 질문']);
  assert.ok(formatted.indexOf('민지 학생,') < formatted.indexOf('**적합한 점**'));
  assert.ok(formatted.indexOf('**적합한 점**') < formatted.indexOf('**보완이 필요한 점**'));
  assert.ok(formatted.indexOf('**보완이 필요한 점**') < formatted.indexOf('**다음 점검 질문**'));
  assert.match(formatted, /\*\*적합한 점\*\*\n• 토양 수분량과 발아율의 관계를 비교할 수 있습니다\.\n• 학교 환경에서 관찰 가능한 주제입니다\./);
  assert.match(formatted, /\n\n주제 문구를 다듬은 뒤/);
  assert.equal(formatTopicReview(formatted), formatted);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /최대 3문장/);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /정중한 경어체/);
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
  assert.match(formatted, /\n• 대상이 구체적입니다\.\n• 비교가 가능합니다\./);
  assert.match(formatted, /\n\n차근차근 다듬어 보시면 좋겠습니다\.$/);
});

test('필수 영역이 비어도 읽기 쉬운 경어체 항목을 제공한다', () => {
  const completed = ensureTopicReviewHasSections('간단히 살펴보았습니다.');
  assert.match(completed, /\*\*적합한 점\*\*\n•/);
  assert.match(completed, /\*\*보완이 필요한 점\*\*\n•/);
  assert.match(completed, /\*\*다음 점검 질문\*\*\n• 이 주제에서 가장 확인하고 싶은 점은 무엇인가요\?/);
});
