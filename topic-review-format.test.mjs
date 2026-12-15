import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPIC_REVIEW_RESPONSE_FORMAT, ensureTopicReviewHasSections, formatTopicReview } from './supabase/functions/_shared/topic-review-format.mjs';

test('주제 검토를 단락별 굵은 제목과 경어체용 형식으로 구성한다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '민지 학생, 주제의 대상과 비교 기준이 분명하여 탐구에 적합합니다.',
    fit: [{ title: '비교 기준이 명확합니다', detail: '토양 수분량에 따른 발아율을 비교하여 질문에 답할 수 있습니다.' }],
    improvements: [{ title: '탐구 범위를 좁혀 보세요', detail: '현재 주제에서 어떤 조건의 차이를 중심으로 살필지 조금 더 구체화하시면 좋겠습니다.' }],
    nextQuestions: [{ title: '가장 궁금한 변화는 무엇인가요?', detail: '토양 수분량에 따라 발아율이 어떻게 달라질지 먼저 생각해 보시겠어요?' }],
    planningHandoff: '측정 방법과 세부 조건은 연구 계획 단계에서 함께 살펴보시면 좋겠습니다.'
  }));

  assert.match(formatted, /\*\*먼저 살펴본 점\*\*/);
  assert.match(formatted, /\*\*비교 기준이 명확합니다\*\*/);
  assert.match(formatted, /\*\*탐구 범위를 좁혀 보세요\*\*/);
  assert.match(formatted, /\*\*다음 점검 질문 1\*\*/);
  assert.match(formatted, /\*\*연구 계획 단계에서 이어서 살펴볼 내용\*\*/);
  assert.match(formatted, /\n\n\*\*/);
  assert.match(formatted, /좋겠습니다\.|보시겠어요\?/);
});

test('간단한 기존 JSON 항목도 제목이 있는 개별 단락으로 보여준다', () => {
  const formatted = formatTopicReview(JSON.stringify({
    intro: '지우 학생, 주제를 검토했습니다.',
    fit: ['관찰 대상이 구체적입니다.'],
    improvements: [],
    nextQuestions: ['어떤 결과가 가장 궁금하신가요?']
  }));

  assert.match(formatted, /\*\*적합한 점 1\*\*\n관찰 대상이 구체적입니다\./);
  assert.match(formatted, /\*\*다음 점검 질문 1\*\*\n어떤 결과가 가장 궁금하신가요\?/);
});

test('안전한 정중체 기본 섹션을 보장하고 지침에 경어체를 명시한다', () => {
  const completed = ensureTopicReviewHasSections('**주제 검토 의견**\n현재 설명을 살펴보았습니다.');
  assert.match(completed, /\*\*적합한 점\*\*/);
  assert.match(completed, /\*\*보완이 필요한 점\*\*/);
  assert.match(completed, /\*\*다음 점검 질문\*\*/);
  assert.match(completed, /무엇인가요\?/);
  assert.match(TOPIC_REVIEW_RESPONSE_FORMAT, /정중한 경어체/);
});
