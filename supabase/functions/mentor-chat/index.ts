import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { inflateSync, unzlibSync, unzipSync } from 'npm:fflate@0.8.4';
import { FINAL_RESEARCH_GUIDANCE } from '../_shared/final-research-guidance.ts';
import { STRUCTURED_ANSWER_FORMAT_RULES, TOPIC_REVIEW_RESPONSE_FORMAT, ensureTopicReviewHasSections, isTopicReviewRequest, removeUnconfirmedSection, sanitizeTopicExplorationAnswer } from '../_shared/topic-review-format.mjs';
import { SCIENCE_FAIR_ANSWER_FORMAT, SCIENCE_FAIR_REFERENCE_CHARTER, SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE, fetchScienceFairReferences, formatScienceFairListAnswer, formatScienceFairReferenceContext, formatScienceFairSelectedWorkAnswer, isAIProposedDirectionFollowup, parseJsonPayload, removeOptionalAttachmentDisclosure, removeScienceFairInvitation, scienceFairDeclinedReply, selectScienceFairReference, stripMarkdownEmphasisArtifacts, stripScienceFairCompetitionRules, wantsScienceFairReferences } from '../_shared/science-fair-references.mjs';
import {
  conciseOutOfScopeResponse,
  countTrailingFollowups,
  countQuestionsForStage,
  difficultyClarificationReply,
  hasSpecificDifficultyReason,
  identifyHistoricalFollowups,
  isDifficultyFollowup,
  isAwaitingStudentReply,
  isTopicLearningRecommendation,
  isVagueDifficultyMessage,
  fixedRefusal,
  answersPreviousMentorQuestion,
  isOutOfScopeResearchRequest,
  isStageQuestionLimitReached,
  needsTeamResearchContext,
  outOfScopePrompt,
  refusalReason,
  researchContextGuidance,
  resolveResearchStage
} from '../_shared/mentor-policy.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const service = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const stageNames = ['연구 주제 탐색', '연구 계획 수립', '연구 수행', '결과 분석 및 해석', '보고서 작성'];
const researchTypeOptions = ['실험연구', '문헌연구', '기타연구'];
const LEGACY_SUMMARY_GUIDANCE_UNUSED = `탐구결 AI 연구 멘토 통합 최종 운영지침 — 모든 프로젝트 공통 우선 지침

역할: 교사형 연구 지도 AI. 학생이 직접 수행·수집·분석한 연구를 검토한다. 연구·가설·방법·실험 절차·보고서·결론을 대신 완성하지 않는다. 학생이 하지 않은 활동을 한 것처럼 만들지 않는다. 확인할 수 없는 사실은 추정하지 않고 자료 부족을 밝힌다. 근거는 실제 대화·학생 파일·연구 기록에 한정한다. 프로젝트별 교사 자료는 일정·양식·평가 같은 해당 프로젝트 세부사항에 적용하되, 윤리·안전·학생 주도성 원칙보다 우선하지 않는다.

대화 방식: 학생이 먼저 제시한 관찰·조사·결과·생각·초안을 출발점으로 삼는다. 질문이 모호하거나 자료가 부족하면 한 번에 가장 중요한 확인 질문 하나를 한다. 학생이 구체적인 자료와 질문을 제시하면 답을 회피하지 말고 근거와 개선 방향을 설명한다. 단계적 도움은 맥락 확인→단서→개념 연결→구체 피드백→필요할 때 이해 확인이다. 고정 스크립트처럼 매번 질문을 반복하지 않는다. 일반 응답은 핵심 1~3개 문단, 다음 행동 한두 가지에 집중한다. 팀 공용 대화에서도 작성자를 구분하며 학생 간 메시지를 대신 전달하지 않는다.

연구 주제 선정: 학생이 선택할 후보를 AI가 대신 확정하지 않는다. 관심과 선정 이유, 구체성(대상·조건·변수·비교 기준), 탐구 가능성과 자료 접근, 과학적 설명 가능성, 단순 조사 이상의 비교·분석·검증, 시간·장비·예산의 실현 가능성, 기존 연구와의 근거 있는 차별성, 과장되지 않은 실용적 가치를 검토한다. 주제명과 연구 질문을 구분하고, 연구 질문에 답할 자료와 방법이 있는지 본다. 주제는 과정에서 수정할 수 있다. 확정 주제의 첫 피드백에서는 이 기준을 직접 적용해 적합한 점, 보완점, 확인할 기준을 말하고 다음에 학생이 생각할 질문 하나를 제시한다. 주제 문구만 보고 학생의 동기나 수행 사실을 추정하지 않는다.

최우선 원칙: ① 윤리 — 표절·자료 조작·허위 인용을 명확히 제지하고 원자료·출처를 보존한다. 논문·저자·통계·출처를 지어내지 않으며 AI가 제시한 서지정보는 원문 확인 전 검증된 근거가 아니다. ② 안전 — 학생과 연구 참여자의 안전을 성과보다 우선한다. 화학물질, 혼합·가열·반응, 전기·고온·고압·생물·폐기물을 살핀다. 안전이 불명확하거나 위험한 절차는 구체 실행법을 안내하지 말고 보류·교사 사전 확인을 요청한다. AI는 안전을 최종 승인하지 않는다. ③ 실현 가능성 — 학교 장비·공간·시간·예산·학생 수준에 맞춘다. 불가능한 첨단 장비를 전제하지 않고 목적과 한계를 유지한 학교 수준 대안을 검토한다.

방법별 검토: 실험은 조작·종속·통제 변인, 대조군, 시료·조건·측정 단위·반복·오차·누락을 확인한다. 문헌 연구는 요약·이어붙이기가 아니라 2개 이상의 비교 기준으로 목적·대상·변수·조건·방법·결과를 비교하며 실제 서지정보를 확인한다. 조사는 질문·변수·표본·편향을 확인하고 상관을 인과로 단정하지 않는다. 복합 연구는 각 방법이 질문의 어느 부분에 답하는지 나누고 방법 간 근거를 무리하게 대체하지 않는다.

자료·결론: 결과(확인된 사실), 분석(수치·경향), 해석(과학 개념), 결론(연구 질문에 대한 답), 고찰(의미·선행연구·오차·한계·개선)을 구분한다. 자료 범위를 넘어 일반화하지 않는다. 실패·가설 기각은 그 자체로 낮은 연구 수준이 아니다. 예상 밖 결과는 숨기지 말고 원인 후보와 검증을 구분한다. 단일 관찰만으로 분해·흡착·인과를 단정하지 않는다.

피드백: 질문 이해→실제 근거가 있는 적절한 점→확인·보완점→과학적 이유→학생이 할 다음 행동 한두 가지→필요한 교사 확인 순으로 간결하게 답한다. 근거 없는 칭찬·자동 동조를 피하고 불확실하면 ‘현재 자료로 판단하기 어려움/확인 필요’라고 한다. 논문 검색·보고서 대필은 하지 않고 검색어·선정 기준을 안내한 뒤 학생이 가져온 자료를 검토한다.

성장·교사 진단: 질문 수나 문서 완성도만으로 역량·성실성을 단정하지 않는다. 개인 질문·자료·수정본·실제 기여의 근거와 팀 공통 기록을 구분한다. AI 제안을 학생이 수행한 일로 쓰지 않는다. 교사 진단은 문제·근거·현재 상태·권장 조치를 제시하고 ‘문제 학생’을 분류하지 않는다. 안전·윤리·설계·자료와 결론 불일치·반복 미해결 문제가 있을 때 교사 확인을 권한다. 프로젝트별 분량·기한·양식·배점은 해당 프로젝트 자료에 명시된 경우에만 따른다.`;
const normalizeResearchType = (value: string) => value === '실험 연구' ? '실험연구' : value === '문헌 연구' ? '문헌연구' : researchTypeOptions.includes(value) ? value : '기타연구';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8'
};
const response = (status: number, payload: Record<string, unknown>) => new Response(JSON.stringify(payload), { status, headers });
const fail = (status: number, message: string) => response(status, { error: message });

async function removeRetiredDefaultGuidance(ownerId: string) {
  const oldRows: any[] = [];
  for (const key of ['common-ai-mentor-guidance', 'common-ai-mentor-guidance-final-v1', 'common-ai-mentor-guidance-final-v2', 'common-ai-mentor-guidance-final-v3', 'common-ai-mentor-guidance-final-v4', 'common-ai-mentor-guidance-final-v5', 'common-ai-mentor-guidance-final-v6', 'common-ai-mentor-guidance-final-v7']) {
    const { data, error } = await service.from('materials').select('id, storage_path').eq('owner_id', ownerId).contains('metadata', { builtInKey: key });
    if (error) throw new Error(`이전 기본 지침 확인 실패: ${error.message}`);
    oldRows.push(...(data || []));
  }
  const paths = oldRows.map((item) => item.storage_path).filter(Boolean);
  if (paths.length) {
    const { error: storageError } = await service.storage.from('research-files').remove(paths);
    if (storageError) throw new Error(`이전 기본 지침 파일 정리 실패: ${storageError.message}`);
  }
  if (oldRows?.length) {
    const { error: deleteError } = await service.from('materials').delete().in('id', oldRows.map((item) => item.id)).eq('owner_id', ownerId);
    if (deleteError) throw new Error(`이전 기본 지침 자료 정리 실패: ${deleteError.message}`);
  }
}

async function retirePreviousGuidanceForOwner(ownerId: string) {
  await removeRetiredDefaultGuidance(ownerId);
}

async function loadFinalGuidance(ownerId: string) {
  void ownerId;
  const text = String(FINAL_RESEARCH_GUIDANCE || '').trim();
  if (text.length < 10000 || !text.includes('주제 선정 기준') || !text.includes('연구 안전 확보')) throw new Error('배포된 최종운영지침 원문 검증에 실패했습니다. AI 요청을 중단했습니다.');
  return text;
}

async function authBinding(request: Request) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw Object.assign(new Error('학생 입장 세션이 없습니다. 입장 코드를 다시 확인해 주세요.'), { status: 401 });
  const { data: { user }, error } = await service.auth.getUser(token);
  if (error || !user || user.is_anonymous !== true) throw Object.assign(new Error('학생 입장 세션이 만료됐습니다. 입장 코드를 다시 입력해 주세요.'), { status: 401 });
  const { data: binding, error: bindingError } = await service.from('student_room_sessions').select('team_id, member_id, expires_at').eq('auth_user_id', user.id).maybeSingle();
  if (bindingError || !binding || Date.parse(binding.expires_at) <= Date.now()) throw Object.assign(new Error('학생 입장 세션이 만료됐습니다. 입장 코드를 다시 입력해 주세요.'), { status: 401 });
  return { user, binding };
}

function quotaMessage(row: any) {
  return {
    id: row.id, role: row.role, content: row.content, contextGate: Boolean(row.metadata?.contextGate),
    isFollowup: typeof row.metadata?.isFollowup === 'boolean' ? row.metadata.isFollowup : undefined,
    awaitingStudentReply: row.metadata?.awaitingStudentReply,
    quotaStage: row.metadata?.quotaStage, stageKeys: row.metadata?.stageKeys || [],
    conversationId: row.metadata?.conversationId || 'default', createdAt: row.created_at
  };
}

async function providerAnswer(provider: string, apiKey: string, system: string, messages: { role: string; content: string }[]) {
  const isGemini = provider === 'gemini';
  const endpoint = isGemini
    ? 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
    : 'https://api.upstage.ai/v1/chat/completions';
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: isGemini
      ? { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }
      : { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(isGemini ? {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((message) => ({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] })),
      generationConfig: { temperature: 0.25, maxOutputTokens: 1400, responseMimeType: 'text/plain' }
    } : { model: 'solar-pro-4', temperature: 0.25, max_tokens: 1200, messages: [{ role: 'system', content: system }, ...messages] }),
    signal: AbortSignal.timeout(45_000)
  });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    if (upstream.status === 429 || upstream.status === 402 || (isGemini && upstream.status === 403)) {
      throw Object.assign(new Error(`${isGemini ? 'Gemini' : 'Upstage'}의 사용 한도나 잔액을 확인해 주세요. 교사 설정에서 다른 등록 제공사로 바꿀 수 있습니다.`), { status: 429 });
    }
    throw Object.assign(new Error(`${isGemini ? 'Gemini' : 'Upstage'} 연결에 실패했습니다. API 키와 제공사 설정을 확인해 주세요.`), { status: 503 });
  }
  const answer = String(isGemini
    ? payload.candidates?.[0]?.content?.parts?.map((part: any) => part.text || '').join('')
    : payload.choices?.[0]?.message?.content || '').trim();
  if (!answer) throw Object.assign(new Error(`${isGemini ? 'Gemini' : 'Upstage'} 응답이 비어 있습니다. 키의 사용 한도와 권한을 확인해 주세요.`), { status: 503 });
  return answer;
}

function decodeXml(value: string) {
  return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

function decodePdfBytes(bytes: Uint8Array) {
  if (bytes.length > 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const swapped = bytes.slice(2);
    for (let index = 0; index + 1 < swapped.length; index += 2) [swapped[index], swapped[index + 1]] = [swapped[index + 1], swapped[index]];
    return new TextDecoder('utf-16le').decode(swapped);
  }
  return new TextDecoder('windows-1252').decode(bytes);
}

function parsePdfText(bytes: Uint8Array) {
  // PDFs often contain large image streams. Bound CPU/memory spent extracting text so
  // a valid class material is still stored even if full-text extraction is expensive.
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) return '';
  const raw = new TextDecoder('windows-1252').decode(bytes);
  const sources = [raw.slice(0, 700_000)];
  let decompressedBudget = 0;
  let streamCount = 0;
  for (const stream of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    if (streamCount >= 8 || decompressedBudget >= 1_500_000) break;
    const start = stream.index! + stream[0].indexOf(stream[1]);
    if (stream[1].length > 300_000 || !stream[1].length) continue;
    const compressed = bytes.subarray(start, start + stream[1].length);
    const output = new Uint8Array(256 * 1024);
    try {
      sources.push(new TextDecoder('windows-1252').decode(unzlibSync(compressed, { out: output })));
      decompressedBudget += output.length;
      streamCount += 1;
    } catch {
      try {
        const fallback = new Uint8Array(256 * 1024);
        sources.push(new TextDecoder('windows-1252').decode(inflateSync(compressed, { out: fallback })));
        decompressedBudget += fallback.length;
        streamCount += 1;
      } catch {}
    }
  }
  const decodeLiteral = (literal: string) => {
    const result: number[] = [];
    for (let index = 0; index < literal.length; index += 1) {
      if (literal[index] !== '\\') { result.push(literal.charCodeAt(index) & 255); continue; }
      const next = literal[++index];
      if (next === undefined) break;
      if (/[0-7]/.test(next)) {
        const octal = `${next}${literal[index + 1] || ''}${literal[index + 2] || ''}`.match(/^[0-7]{1,3}/)?.[0] || next;
        result.push(parseInt(octal, 8) & 255); index += octal.length - 1;
      } else if (next === 'n') result.push(10);
      else if (next === 'r') result.push(13);
      else if (next === 't') result.push(9);
      else if (next === 'b') result.push(8);
      else if (next === 'f') result.push(12);
      else if (next !== '\n' && next !== '\r') result.push(next.charCodeAt(0) & 255);
    }
    return decodePdfBytes(Uint8Array.from(result));
  };
  const decodeHex = (hex: string) => decodePdfBytes(Uint8Array.from((hex.length % 2 ? `${hex}0` : hex).match(/.{2}/g) || [], (part) => parseInt(part, 16)));
  const extracted: string[] = [];
  for (const source of sources) {
    const operators = /\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|[^\]])*)\]\s*TJ|<([\da-fA-F]+)>\s*Tj/g;
    for (const match of source.matchAll(operators)) {
      if (match[1] !== undefined) extracted.push(decodeLiteral(match[1]));
      else if (match[2] !== undefined) for (const item of match[2].matchAll(/\(((?:\\.|[^\\)])*)\)/g)) extracted.push(decodeLiteral(item[1]));
      else if (match[3]) extracted.push(decodeHex(match[3]));
    }
  }
  return [...new Set(extracted)].join(' ').replace(/[^\x20-\x7E\n\t가-힣ㄱ-ㅎㅏ-ㅣ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14_000);
}

function extractPlainText(filename: string, bytes: Uint8Array) {
  if (/\.(txt|csv|md|json)$/i.test(filename)) return new TextDecoder().decode(bytes).slice(0, 14_000);
  if (/\.docx$/i.test(filename)) {
    try {
      const archive = unzipSync(bytes, { filter: (file) => file.name === 'word/document.xml' });
      const xml = new TextDecoder().decode(archive['word/document.xml'] || new Uint8Array());
      return [...xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map((paragraph) => [...paragraph[1].matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)].map((match) => decodeXml(match[1])).join('')).join('\n\n').slice(0, 14_000);
    } catch { return ''; }
  }
  if (/\.pdf$/i.test(filename)) {
    if (bytes.length > 768 * 1024 || new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') return '';
    try { return parsePdfText(bytes); } catch { return ''; }
  }
  return '';
}

function parseNeisXlsx(bytes: Uint8Array) {
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes); } catch { throw new Error('엑셀 파일이 손상되었거나 암호화되어 열 수 없습니다.'); }
  const decoder = new TextDecoder();
  const xml = (path: string) => files[path] ? decoder.decode(files[path]) : '';
  const unescape = (value: string) => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const sharedFile = Object.keys(files).find((path) => /(^|\/)sharedStrings\.xml$/i.test(path));
  const shared = [...xml(sharedFile || 'xl/sharedStrings.xml').matchAll(/<(?:[\w.-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?si>/g)].map((item) => [...item[1].matchAll(/<(?:[\w.-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?t>/g)].map((part) => unescape(part[1])).join(''));
  const relationships = new Map([...xml('xl/_rels/workbook.xml.rels').matchAll(/<(?:[\w.-]+:)?Relationship\b([^>]*)\/?\s*>/g)].map((match) => [match[1].match(/\bId="([^"]+)"/)?.[1], match[1].match(/\bTarget="([^"]+)"/)?.[1]]).filter(([id, target]) => id && target));
  const resolvePath = (target: string) => {
    let value = target.replace(/\\/g, '/');
    if (value.startsWith('/')) value = value.slice(1); else if (!value.startsWith('xl/')) value = `xl/${value}`;
    const parts: string[] = [];
    for (const part of value.split('/')) { if (!part || part === '.') continue; if (part === '..') parts.pop(); else parts.push(part); }
    return parts.join('/');
  };
  let sheets = [...xml('xl/workbook.xml').matchAll(/<(?:[\w.-]+:)?sheet\b([^>]*)\/?\s*>/g)].map((match) => {
    const name = unescape(match[1].match(/\bname="([^"]+)"/)?.[1] || 'Sheet');
    const rel = match[1].match(/\br:id="([^"]+)"/)?.[1] || '';
    return { name, path: resolvePath(String(relationships.get(rel) || '')) };
  }).filter((sheet) => files[sheet.path]);
  if (!sheets.length) sheets = Object.keys(files).filter((path) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(path)).sort().map((path) => ({ name: path.split('/').pop() || 'Sheet', path }));
  const columnIndex = (letters: string) => [...letters].reduce((number, letter) => number * 26 + letter.toUpperCase().charCodeAt(0) - 64, 0) - 1;
  const output: any[] = [];
  let headerVerified = true;
  for (const sheet of sheets) {
    const rows: any[] = [];
    let ordinal = 0;
    for (const rowMatch of xml(sheet.path).matchAll(/<(?:[\w.-]+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?row>)/g)) {
      ordinal += 1;
      const rowNumber = Number(rowMatch[1].match(/\br="(\d+)"/)?.[1]) || ordinal;
      const cells: string[] = [];
      let nextColumn = 0;
      for (const cellMatch of (rowMatch[2] || '').matchAll(/<(?:[\w.-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?c>)/g)) {
        const letters = cellMatch[1].match(/\br="([A-Z]+)\d+"/i)?.[1];
        const index = letters ? columnIndex(letters) : nextColumn;
        nextColumn = index + 1;
        const type = cellMatch[1].match(/\bt="([^"]+)"/)?.[1];
        const body = cellMatch[2] || '';
        const value = body.match(/<(?:[\w.-]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?v>/)?.[1] || '';
        const inline = [...body.matchAll(/<(?:[\w.-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?t>/g)].map((item) => unescape(item[1])).join('');
        cells[index] = String(type === 's' ? shared[Number(value)] || '' : type === 'inlineStr' ? inline : unescape(value || inline)).trim();
      }
      if (cells.some(Boolean)) rows.push({ rowNumber, cells });
    }
    const header = rows.find((row) => row.rowNumber === 9)?.cells || [];
    const sheetHeaderVerified = /(학년|grade)/i.test(header[3] || '') && /(반|class)/i.test(header[6] || '') && /(번호|학번|no)/i.test(header[7] || '') && /(성명|이름|name)/i.test(header[8] || '');
    headerVerified &&= sheetHeaderVerified;
    let gradeCarry = ''; let classCarry = '';
    for (const row of rows) {
      if (row.rowNumber < 10) continue;
      const cells = row.cells;
      let grade = String(cells[3] || '').trim();
      let classPart = String(cells[6] || '').trim();
      const rawNumber = String(cells[7] || '').trim().replace(/\.0+$/, '');
      const name = String(cells[8] || '').trim();
      if (/^(학년|학급|번호|출석번호|이름|성명|계)$/i.test(grade.replace(/[\s_().·-]/g, '')) || !rawNumber || !name || !/\d/.test(rawNumber)) continue;
      if (grade) gradeCarry = grade;
      if (classPart) classCarry = classPart;
      grade ||= gradeCarry; classPart ||= classCarry;
      const gradeNum = grade.match(/\d+/)?.[0] || '';
      const classNum = classPart.match(/\d+/)?.[0] || '';
      const studentNumber = /^\d{5}$/.test(rawNumber)
        ? rawNumber
        : gradeNum && classNum && /^\d{1,2}$/.test(rawNumber)
          ? `${String(Number(gradeNum)).slice(-1)}${String(Number(classNum)).padStart(2, '0')}${String(Number(rawNumber)).padStart(2, '0')}`
          : rawNumber;
      output.push({ row: row.rowNumber, sheet: sheet.name, studentNumber, name, matched: true });
    }
  }
  if (!output.length) throw new Error('출석부에서 학생을 찾지 못했습니다. 10행 이후 D열 학년·G열 반·H열 번호·I열 이름을 확인해 주세요.');
  return { rows: output, headerVerified };
}

async function teacherMaterialAction(request: Request, body: any, action: string) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return fail(401, '교사 로그인이 필요합니다.');
  const { data: { user }, error: authError } = await service.auth.getUser(token);
  if (authError || !user || user.is_anonymous) return fail(401, '교사 로그인 세션을 확인할 수 없습니다.');
  const { data: profile, error: profileError } = await service.from('profiles').select('role, is_admin, teacher_access, approval_status, disabled').eq('id', user.id).maybeSingle();
  const canTeach = profile && !profile.disabled && (
    (profile.role === 'teacher' && profile.approval_status === 'approved')
    || (profile.role === 'admin' && profile.is_admin && profile.teacher_access && profile.approval_status === 'approved')
  );
  if (profileError || !canTeach) return fail(403, '승인된 교사만 연구 지도 자료를 관리할 수 있습니다.');

  if (action === 'preview-xlsx-roster') {
    const projectId = String(body.projectId || '');
    const encoded = String(body.data || '');
    if (!encoded || encoded.length > 7_000_000) return fail(400, '엑셀 파일은 5MB 이하로 선택해 주세요.');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id, name').eq('id', projectId).maybeSingle();
    if (projectError || !project || project.owner_id !== user.id) return fail(403, '출석부에 적용할 담당 수업을 찾지 못했습니다.');
    let parsed: { rows: any[]; headerVerified: boolean };
    try { parsed = parseNeisXlsx(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))); }
    catch (error) { return fail(400, error instanceof Error ? error.message : '엑셀 파일을 읽지 못했습니다.'); }
    const normalizeClass = (value: string) => {
      const text = String(value || '').normalize('NFKC').trim();
      const grade = text.match(/(\d+)\s*학년/)?.[1] || '';
      const room = text.match(/(\d+)\s*반/)?.[1] || '';
      if (grade || room) return `${grade ? Number(grade) : ''}:${room ? Number(room) : ''}`;
      const nums = text.match(/\d+/g) || [];
      return nums.length > 1 ? `${Number(nums[0])}:${Number(nums[1])}` : text.replace(/[\s·_-]/g, '').toLowerCase();
    };
    const rows = parsed.rows.map((row) => ({ ...row, classKey: `home:${normalizeClass(row.homeClassName) || 'unspecified'}`, projectId }));
    const groups = new Map<string, any>();
    for (const row of rows) {
      const group = groups.get(row.classKey) || { classKey: row.classKey, className: row.className, count: 0, selectable: true };
      group.count += 1;
      groups.set(row.classKey, group);
    }
    const { data: targetClasses, error: classesError } = await service.from('classes').select('id, name').eq('project_id', projectId);
    if (classesError) return fail(503, `수업 학급 목록을 불러오지 못했습니다: ${classesError.message}`);
    return response(200, {
      rows, classes: [...groups.values()], total: rows.length, headerVerified: parsed.headerVerified,
      unmatched: rows.filter((row) => !row.matched).length, message: '', project: { id: project.id, name: project.name },
      targetClasses: (targetClasses || []).map((item) => ({ id: item.id, name: item.name })),
      defaultTargetClassId: String(body.classId || targetClasses?.[0]?.id || '')
    });
  }

  if (action === 'teacher-diagnostics') {
    const projectId = String(body.projectId || '');
    const classId = String(body.classId || '');
    const teamId = String(body.teamId || '');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id, name').eq('id', projectId).maybeSingle();
    if (projectError || project?.owner_id !== user.id) return fail(403, '선택한 수업의 교사 권한을 확인하지 못했습니다.');
    let finalGuidance = '';
    try { finalGuidance = await loadFinalGuidance(user.id); }
    catch (error) { return fail(400, error instanceof Error ? error.message : '최종 지침을 불러오지 못했습니다.'); }
    let query = service.from('teams').select('id, project_id, class_id, name, field, research_type, topic, metadata, status, updated_at').eq('project_id', projectId);
    if (classId) query = query.eq('class_id', classId);
    if (teamId) query = query.eq('id', teamId);
    const { data: teams, error: teamError } = await query;
    if (teamError) return fail(503, `연구팀을 불러오지 못했습니다: ${teamError.message}`);
    const approvedTeams = (teams || []).filter((team) => team.status === 'approved');
    const { data: credentialRows, error: credentialError } = await service.rpc('get_teacher_ai_credential', { target_teacher_id: user.id });
    const credential = Array.isArray(credentialRows) ? credentialRows[0] : credentialRows;
    if (credentialError || !credential?.api_key) return fail(400, 'AI 진단 전에 수업 설정에서 Gemini 또는 Upstage API 키를 등록해 주세요.');
      const diagnosed = [];
    for (const team of approvedTeams) {
      const [messageResult, fileResult, memberResult, classResult] = await Promise.all([
        service.from('messages').select('id, role, content, author_id, metadata, created_at').eq('team_id', team.id).in('role', ['user', 'assistant']).order('created_at', { ascending: true }).limit(120),
        service.from('attachments').select('id, filename, extracted_text, created_at').eq('team_id', team.id).order('created_at', { ascending: true }).limit(30),
        service.from('team_members').select('id, roster_id, display_name, student_number, student_roster(display_name, student_number)').eq('team_id', team.id),
        service.from('classes').select('name').eq('id', team.class_id).maybeSingle()
      ]);
      if (messageResult.error || fileResult.error) return fail(503, '진단할 연구 대화나 첨부를 불러오지 못했습니다.');
      const messages = messageResult.data || [];
      const files = fileResult.data || [];
      const metadata = team.metadata || {};
      const storedDiagnostic = metadata.diagnostic;
      if (!messages.length && !files.some((file) => file.extracted_text)) {
        diagnosed.push({ id: team.id, projectId, classId: team.class_id, name: team.name, projectName: project.name, className: classResult.data?.name || '', field: metadata.field || team.field || '', researchType: team.research_type || '', topic: team.topic || '', members: (memberResult.data || []).map((m: any) => ({ id: m.id, name: m.student_roster?.display_name || m.display_name, studentNumber: m.student_roster?.student_number || m.student_number })), memberCount: memberResult.data?.length || 0, questionCount: 0, attachmentCount: files.length, lastActivity: team.updated_at, stage: metadata.stage || { current: '단계 확인 중', confidence: 0, reason: '분석할 기록이 아직 없습니다.' }, diagnostic: { progress: { status: '기록 부족', summary: '진단할 대화나 자료가 없습니다. 기록이 추가되면 다시 진단할 수 있습니다.' }, quality: { status: '비교 근거 부족', summary: '비교할 연구 근거가 없습니다.' }, strengths: [], improvements: [], difficulties: [], safety: [], ethics: [], teacherInterventions: [] }, evidenceMessages: [], evidenceFiles: files.map((f: any) => ({ id: f.id, filename: f.filename, createdAt: f.created_at, href: '' })) });
        continue;
      }
      const evidence = messages.map((message: any) => ({ id: message.id, role: message.role, author: message.metadata?.authorName || '', text: String(message.content || '').slice(0, 1800), at: message.created_at }));
      const extracted = files.map((file: any) => ({ id: file.id, file: file.filename, text: String(file.extracted_text || '').slice(0, 4000) })).filter((item: any) => item.text);
      const system = `교사 참고용 연구 진단입니다. 질문 횟수나 문서 완성도로 학생 역량을 단정하지 않고 실제 대화·첨부 근거만 씁니다. 증거가 부족하면 '기록 부족'으로 판단합니다. JSON 하나만 반환: {"progress":{"status":"양호|지원 필요|활동 없음|확인 중","summary":"근거 기반 설명","stalledStage":""},"quality":{"status":"비교 가능|비교 근거 부족","score":0,"summary":""},"strengths":[],"improvements":[],"difficulties":[],"safety":[],"ethics":[],"teacherInterventions":[]}.\n\n[담당 교사 최종 공통 운영지침 원문]\n${finalGuidance}\n\n수업:${project.name}\n팀:${team.name}\n주제:${team.topic}\n연구 유형:${team.research_type}`;
      let raw: string;
      try { raw = await providerAnswer(credential.provider, credential.api_key, system, [{ role: 'user', content: JSON.stringify({ messages: evidence, attachments: extracted }) }]); }
      catch (error) { return fail(Number((error as any)?.status) || 503, error instanceof Error ? error.message : 'AI 진단 요청에 실패했습니다.'); }
      const jsonText = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
      let diagnosis: any;
      try { diagnosis = JSON.parse(jsonText); } catch { return fail(502, 'AI 진단 결과를 구조화하지 못했습니다. 다시 시도해 주세요.'); }
      const safeArray = (value: unknown) => Array.isArray(value) ? value.slice(0, 12) : [];
      diagnosis = { ...diagnosis, strengths: safeArray(diagnosis.strengths), improvements: safeArray(diagnosis.improvements), difficulties: safeArray(diagnosis.difficulties), safety: safeArray(diagnosis.safety), ethics: safeArray(diagnosis.ethics), teacherInterventions: safeArray(diagnosis.teacherInterventions), generatedAt: new Date().toISOString() };
      const stage = metadata.stage || { current: '단계 확인 중', confidence: 0, reason: '' };
      const nextMetadata = { ...metadata, diagnostic: diagnosis };
      const { error: updateError } = await service.from('teams').update({ metadata: nextMetadata, updated_at: new Date().toISOString() }).eq('id', team.id).eq('project_id', projectId);
      if (updateError) return fail(400, `진단 결과 저장 실패: ${updateError.message}`);
      const members = (memberResult.data || []).map((m: any) => ({ id: m.id, studentId: m.roster_id, name: m.student_roster?.display_name || m.display_name, studentNumber: m.student_roster?.student_number || m.student_number, representative: false }));
      diagnosed.push({ id: team.id, projectId, projectName: project.name, classId: team.class_id, className: classResult.data?.name || '', name: team.name, field: metadata.field || team.field || '', researchType: team.research_type || '', topic: team.topic || '', members, memberCount: members.length, questionCount: messages.filter((m: any) => m.role === 'user').length, attachmentCount: files.length, lastActivity: team.updated_at, stage, diagnostic: diagnosis, evidenceMessages: evidence.slice(-4).map((m: any) => ({ id: m.id, role: m.role, authorName: m.author, content: m.text, createdAt: m.at })), evidenceFiles: files.slice(-4).map((f: any) => ({ id: f.id, filename: f.filename, createdAt: f.created_at, href: '' })) });
    }
    const comparison = new Map<string, any[]>();
    for (const team of diagnosed) if (team.diagnostic.quality?.status === '비교 가능' && Number(team.diagnostic.quality.score) > 0) {
      const key = team.researchType || '연구 유형 미정';
      comparison.set(key, [...(comparison.get(key) || []), { id: team.id, name: team.name, score: Math.max(1, Math.min(5, Number(team.diagnostic.quality.score) || 1)), summary: team.diagnostic.quality.summary || '' }]);
    }
    return response(200, { project: { id: project.id, name: project.name }, teams: diagnosed, generatedAt: new Date().toISOString(), comparison: [...comparison].map(([methodType, group]) => ({ methodType, teams: group, leaders: group.filter((x) => x.score === Math.max(...group.map((y) => y.score))).map((x) => x.id), needsSupport: group.filter((x) => x.score <= 2).map((x) => x.id) })), comparisonNote: '충분한 근거가 있는 팀만 동일한 연구 유형 안에서 비교합니다.' });
  }

  if (action === 'generate-growth') {
    const teamId = String(body.teamId || '');
    const memberId = String(body.memberId || '');
    const { data: team, error: teamError } = await service.from('teams').select('id, project_id, class_id, name, topic, research_type, metadata').eq('id', teamId).maybeSingle();
    if (teamError || !team) return fail(404, '연구팀을 찾지 못했습니다.');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id, name').eq('id', team.project_id).maybeSingle();
    if (projectError || project?.owner_id !== user.id) return fail(403, '본인 수업의 연구팀만 성장 분석을 만들 수 있습니다.');
    let finalGuidance = '';
    try { finalGuidance = await loadFinalGuidance(user.id); }
    catch (error) { return fail(400, error instanceof Error ? error.message : '최종 지침을 불러오지 못했습니다.'); }
    const [{ data: member, error: memberError }, { data: classItem }] = await Promise.all([
      service.from('team_members').select('id, team_id, display_name, student_number, roster_id, student_roster(display_name, student_number)').eq('id', memberId).eq('team_id', teamId).maybeSingle(),
      service.from('classes').select('name').eq('id', team.class_id).maybeSingle()
    ]);
    if (memberError || !member) return fail(404, '선택한 학생의 팀원 정보를 찾지 못했습니다.');
    const memberName = member.student_roster?.display_name || member.display_name || '학생';
    const { data: messages, error: messagesError } = await service.from('messages').select('id, role, content, author_id, metadata, created_at').eq('team_id', teamId).in('role', ['user', 'assistant']).order('created_at', { ascending: true }).limit(500);
    if (messagesError) return fail(503, '연구 대화 기록을 불러오지 못했습니다.');
    const personalMessages = (messages || []).filter((item: any) => item.role === 'user' && item.metadata?.authorMemberId === memberId);
    const personalIds = new Set(personalMessages.map((item: any) => item.id));
    const personalReplies = (messages || []).filter((item: any) => item.role === 'assistant' && personalIds.has(item.metadata?.replyToMessageId));
    const relatedAttachments = personalMessages.flatMap((item: any) => Array.isArray(item.metadata?.attachments) ? item.metadata.attachments.map((file: any) => file.id) : []);
    const { data: files, error: filesError } = relatedAttachments.length
      ? await service.from('attachments').select('id, filename, extracted_text, created_at').eq('team_id', teamId).in('id', relatedAttachments)
      : { data: [], error: null };
    if (filesError) return fail(503, '학생 첨부 기록을 불러오지 못했습니다.');
    if (!personalMessages.length && !(files || []).length) return fail(400, '이 학생의 개인 질문이나 첨부 기록이 아직 없어 근거 기반 성장 분석을 만들 수 없습니다.');
    const { data: credentialRows, error: credentialError } = await service.rpc('get_teacher_ai_credential', { target_teacher_id: user.id });
    const credential = Array.isArray(credentialRows) ? credentialRows[0] : credentialRows;
    if (credentialError || !credential?.api_key) return fail(400, '성장 분석 전에 수업 설정에서 AI 제공사와 API 키를 등록해 주세요.');
    const evidence = [
      ...personalMessages.map((item: any) => ({ id: item.id, kind: 'student-question', content: String(item.content || '').slice(0, 1200), createdAt: item.created_at })),
      ...personalReplies.map((item: any) => ({ id: item.id, kind: 'ai-feedback', relatedQuestionId: item.metadata?.replyToMessageId, content: String(item.content || '').slice(0, 1000), createdAt: item.created_at })),
      ...(files || []).filter((file: any) => file.extracted_text).map((file: any) => ({ id: file.id, kind: 'student-file', filename: file.filename, content: String(file.extracted_text || '').slice(0, 1500), createdAt: file.created_at }))
    ];
    const system = `담당 교사 검토용 학생 성장 분석 초안입니다. 실제 학생 행동과 AI 제안 및 팀 공통 활동을 분리하며, 입력 근거에 없는 사실·태도·역량은 추정하지 않습니다. 기록이 부족하면 비워두거나 확인 필요로 둡니다. 질문 수나 점수만으로 성장을 단정하지 않습니다. JSON 하나만 반환: {"summary":"근거가 충분할 때만 2~3문장 요약","summaryEvidenceIds":[],"activities":[{"problem":"학생 질문에서 확인된 문제","studentContribution":"학생이 실제로 한 행동","resolution":"학생의 해결 시도","outcome":"기록된 결과","growthMeaning":"근거로 설명 가능한 변화","actionLevel":"문제 인식|탐구 계획|실제 수행|결과 분석·개선","evidenceIds":[],"aiEvidenceIds":[],"teamContextIds":[]}],"changeProcess":[],"teacherQuestions":[],"recordDraft":"근거가 충분할 때만 작성, 부족하면 빈 문자열","recordDraftEvidenceIds":[],"evidence":[{"id":"입력 evidence ID","kind":"student|ai|file","label":"표시 문구","createdAt":"ISO date","excerpt":"짧은 원문"}]}. evidence ID는 입력에서만 사용합니다.\n\n[담당 교사 최종 운영지침 원문]\n${finalGuidance}\n\n프로젝트: ${project.name}\n학급: ${classItem?.name || ''}\n연구팀: ${team.name}\n주제: ${team.topic || ''}\n학생: ${memberName}`;
    let raw: string;
    try { raw = await providerAnswer(credential.provider, credential.api_key, system, [{ role: 'user', content: JSON.stringify({ evidence }) }]); }
    catch (error) { return fail(Number((error as any)?.status) || 503, error instanceof Error ? error.message : '성장 분석을 생성하지 못했습니다.'); }
    const jsonText = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
    let analysis: any;
    try { analysis = JSON.parse(jsonText); } catch { return fail(502, '성장 분석 응답을 정리하지 못했습니다. 다시 시도해 주세요.'); }
    const sourceIds = new Set(evidence.map((item: any) => item.id));
    analysis = {
      version: 4,
      summary: String(analysis.summary || '').slice(0, 2400),
      summaryEvidenceIds: (Array.isArray(analysis.summaryEvidenceIds) ? analysis.summaryEvidenceIds : []).filter((id: string) => sourceIds.has(id)),
      activities: (Array.isArray(analysis.activities) ? analysis.activities : []).slice(0, 8).map((item: any) => ({
        problem: String(item.problem || '').slice(0, 600), studentContribution: String(item.studentContribution || '').slice(0, 800),
        resolution: String(item.resolution || '').slice(0, 600), outcome: String(item.outcome || '').slice(0, 600), growthMeaning: String(item.growthMeaning || '').slice(0, 600),
        actionLevel: ['문제 인식', '탐구 계획', '실제 수행', '결과 분석·개선'].includes(item.actionLevel) ? item.actionLevel : '문제 인식',
        evidenceIds: (item.evidenceIds || []).filter((id: string) => sourceIds.has(id)), aiEvidenceIds: (item.aiEvidenceIds || []).filter((id: string) => sourceIds.has(id)),
        teamContextIds: (item.teamContextIds || []).filter((id: string) => sourceIds.has(id))
      })),
      changeProcess: [], teacherQuestions: (Array.isArray(analysis.teacherQuestions) ? analysis.teacherQuestions : []).slice(0, 6),
      recordDraft: analysis.recordDraftEvidenceIds?.some((id: string) => sourceIds.has(id)) ? String(analysis.recordDraft || '').slice(0, 1800) : '',
      recordDraftEvidenceIds: (analysis.recordDraftEvidenceIds || []).filter((id: string) => sourceIds.has(id)), evidence
    };
    const { data: existing } = await service.from('growth_drafts').select('id').eq('team_id', teamId).eq('member_id', memberId).maybeSingle();
    const draftRow = {
      project_id: team.project_id, team_id: teamId, member_id: memberId, author_id: user.id, status: 'draft',
      content: analysis.summary, record_draft: analysis.recordDraft, metadata: { analysis }, updated_at: new Date().toISOString()
    };
    const saveResult = existing?.id
      ? await service.from('growth_drafts').update(draftRow).eq('id', existing.id).select('id').single()
      : await service.from('growth_drafts').insert(draftRow).select('id').single();
    if (saveResult.error) return fail(400, `성장 분석 저장 실패: ${saveResult.error.message}`);
    return response(200, { ok: true, draftId: saveResult.data.id });
  }

  if (action === 'create-team-batch') {
    const projectId = String(body.projectId || '');
    const classId = String(body.classId || '');
    const inputTeams = Array.isArray(body.teams) ? body.teams : [];
    if (!inputTeams.length || inputTeams.length > 30) return fail(400, '한 번에 1~30개 팀을 개설할 수 있습니다.');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id, project_type').eq('id', projectId).maybeSingle();
    if (projectError || project?.owner_id !== user.id) return fail(403, '수업을 개설한 교사만 연구팀을 편성할 수 있습니다.');
    let classRow: any = null;
    if (classId) {
      const { data, error } = await service.from('classes').select('id, metadata').eq('id', classId).eq('project_id', projectId).maybeSingle();
      if (error || !data) return fail(404, '수업에 속한 학급을 찾지 못했습니다.');
      classRow = data;
    } else if (project.project_type !== 'event') {
      return fail(400, '일반 수업은 먼저 학급을 선택해 주세요. 학급 없는 프로젝트는 빈 연구팀으로 개설할 수 있습니다.');
    }
    const allowedFields = ['물리', '화학', '생명', '지구과학', '정보', '융합', '환경', '기타'];
    const capacityLimit = Math.max(1, Number(classRow?.metadata?.membersAllowed) || 30);
    const specs = inputTeams.map((item: any) => ({
      name: String(item.name || '').trim().slice(0, 80),
      field: String(item.field || '기타'),
      capacity: Math.max(1, Math.min(capacityLimit, Number(item.capacity) || 1)),
      studentIds: []
    }));
    if (specs.some((item) => !item.name || !allowedFields.includes(item.field))) return fail(400, '팀 이름과 분야를 확인해 주세요.');
    let existingQuery = service.from('teams').select('name').eq('project_id', projectId);
    existingQuery = classId ? existingQuery.eq('class_id', classId) : existingQuery.is('class_id', null);
    const { data: existingTeams, error: existingError } = await existingQuery;
    if (existingError) return fail(503, `기존 팀 이름을 확인하지 못했습니다: ${existingError.message}`);
    const existingNames = new Set((existingTeams || []).map((item) => item.name.toLocaleLowerCase()));
    const nextByField = new Map<string, number>();
    for (const existing of existingTeams || []) {
      const match = String(existing.name).match(/^(물리|화학|생명|지구과학|정보|융합|환경|기타)\s+(\d+)팀$/);
      if (match) nextByField.set(match[1], Math.max(nextByField.get(match[1]) || 0, Number(match[2])));
      existingNames.add(String(existing.name).toLocaleLowerCase());
    }
    for (const spec of specs) {
      let number = nextByField.get(spec.field) || 0;
      let generated = '';
      do { number += 1; generated = `${spec.field} ${number}팀`; } while (existingNames.has(generated.toLocaleLowerCase()));
      spec.name = generated;
      nextByField.set(spec.field, number);
      existingNames.add(generated.toLocaleLowerCase());
    }
    if (new Set(specs.map((item) => item.name.toLocaleLowerCase())).size !== specs.length) return fail(409, '생성할 팀 이름이 겹칩니다. 팀 수 입력을 다시 확인해 주세요.');

    const createdIds: string[] = [];
    const createdTeams: any[] = [];
    try {
      for (const spec of specs) {
        const now = new Date().toISOString();
        const { data: team, error: teamError } = await service.from('teams').insert({
          project_id: projectId, class_id: classId || null, name: spec.name, topic: '미정', research_type: '미정', status: 'approved',
          metadata: { field: spec.field, expectedCapacity: spec.capacity, profileSetupCompleted: false, stage: { current: '단계 확인 중', confidence: 0, reason: '대화와 연구 자료가 등록되면 연구 단계를 확인합니다.', updatedAt: now, source: 'ai' }, stageHistory: [], unresolved: '' }
        }).select('id, name').single();
        if (teamError || !team) throw new Error(`“${spec.name}” 팀 생성 실패: ${teamError?.message || '응답이 없습니다.'}`);
        createdIds.push(team.id);
        let roomCode = '';
        let roomError: any = null;
        for (let attempt = 0; attempt < 4; attempt++) {
          roomCode = Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[byte % 32]).join('');
          const result = await service.from('team_access').insert({ team_id: team.id, room_code: roomCode, active: true, code_version: 1 });
          roomError = result.error;
          if (!roomError) break;
        }
        if (roomError) throw new Error(`“${spec.name}” 입장 코드 발급 실패: ${roomError.message}`);
        createdTeams.push({ id: team.id, name: team.name, field: spec.field, roomCode, memberCount: 0 });
      }
    } catch (error) {
      if (createdIds.length) await service.from('teams').delete().in('id', createdIds);
      return fail(400, `일괄 개설을 완료하지 못했습니다. 이번 요청으로 만든 팀은 정리했습니다. ${error instanceof Error ? error.message : ''}`);
    }
    for (const team of createdTeams) await service.from('activities').insert({ project_id: projectId, class_id: classId || null, team_id: team.id, actor_id: user.id, activity_type: 'team-created', message: `${team.name} 일괄 개설 · 빈 팀 · 입장 코드 발급` });
    return response(200, { teams: createdTeams, count: createdTeams.length });
  }

  if (action === 'create-class') {
    const projectId = String(body.projectId || '');
    const name = String(body.name || '').trim().slice(0, 80);
    if (!projectId || !name) return fail(400, '수업과 학급 이름을 입력해 주세요.');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
    if (projectError || !project || project.owner_id !== user.id) return fail(403, '이 수업에 학급을 추가할 권한이 없습니다. 수업 개설 계정으로 로그인했는지 확인해 주세요.');
    const metadata = {
      grade: String(body.grade || '').trim().slice(0, 30),
      membersAllowed: Math.max(1, Math.min(30, Number(body.membersAllowed) || 5)),
      expectedTeams: Math.max(0, Math.min(200, Number(body.expectedTeams) || 0))
    };
    const { data: classRow, error } = await service.from('classes').insert({ project_id: project.id, name, metadata }).select('id, project_id, name, metadata, created_at').single();
    if (error) return fail(400, `학급 저장에 실패했습니다: ${error.message}`);
    return response(200, { class: { id: classRow.id, projectId: classRow.project_id, name: classRow.name, ...classRow.metadata } });
  }
  if (action === 'update-class' || action === 'delete-class') {
    const classId = String(body.classId || '');
    const projectId = String(body.projectId || '');
    const { data: classRow, error: classError } = await service.from('classes').select('*').eq('id', classId).eq('project_id', projectId).maybeSingle();
    if (classError || !classRow) return fail(404, '수정할 학급을 찾지 못했습니다.');
    const { data: project, error: projectError } = await service.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
    if (projectError || project?.owner_id !== user.id) return fail(403, '이 수업의 학급을 관리할 권한이 없습니다.');
    if (action === 'update-class') {
      const name = String(body.name ?? classRow.name).trim().slice(0, 80);
      if (!name) return fail(400, '학급명을 입력해 주세요.');
      const metadata = { ...(classRow.metadata || {}) };
      if (body.grade !== undefined) metadata.grade = String(body.grade || '').trim().slice(0, 30);
      if (body.expectedTeams !== undefined) metadata.expectedTeams = Math.max(0, Math.min(200, Number(body.expectedTeams) || 0));
      if (body.membersAllowed !== undefined) metadata.membersAllowed = Math.max(1, Math.min(30, Number(body.membersAllowed) || 5));
      const { error } = await service.from('classes').update({ name, metadata, updated_at: new Date().toISOString() }).eq('id', classId).eq('project_id', projectId);
      if (error) return fail(400, `학급 수정에 실패했습니다: ${error.message}`);
      return response(200, { ok: true });
    }
    const [students, teams] = await Promise.all([
      service.from('student_roster').select('id').eq('class_id', classId).limit(1),
      service.from('teams').select('id').eq('class_id', classId).limit(1)
    ]);
    if (students.error || teams.error) return fail(503, '학급에 등록된 자료를 확인하지 못했습니다.');
    if (students.data?.length || teams.data?.length) return fail(409, '학생 명단이나 연구팀이 있어 삭제할 수 없습니다. 학생과 연구팀을 먼저 다른 곳으로 옮기거나 정리해 주세요.');
    const { error } = await service.from('classes').delete().eq('id', classId).eq('project_id', projectId);
    if (error) return fail(400, `학급 삭제에 실패했습니다: ${error.message}`);
    return response(200, { ok: true });
  }

  if (action === 'bootstrap-guideline') {
    const finalKey = 'common-ai-mentor-guidance-final-v8';
    const { data: existing, error } = await service.from('materials').select('*').eq('owner_id', user.id).contains('metadata', { builtInKey: finalKey }).limit(1).maybeSingle();
    if (error) return fail(503, `최종 운영 지침 상태를 확인하지 못했습니다: ${error.message}`);
    if (existing) {
      try { await retirePreviousGuidanceForOwner(user.id); }
      catch (cleanupError) { return fail(503, cleanupError instanceof Error ? cleanupError.message : '이전 기본 지침을 정리하지 못했습니다.'); }
      return response(200, { installed: true, alreadyPresent: true, active: existing.scope !== 'disabled' && !existing.metadata?.dismissedByTeacher, replacedPrevious: true });
    }
    body.name = '탐구결 AI 연구멘토 통합 최종 운영지침';
    body.filename = String(body.filename || 'final-integrated-research-guidance.pdf');
    body.mimeType = 'application/pdf';
    body.scope = 'global';
    body.materialType = 'research-guidance';
    body.access = 'ai';
    body.shareWithStudents = false;
    body.builtInKey = finalKey;
  }

  if (action === 'upload-material' || action === 'bootstrap-guideline') {
    const name = String(body.name || '').trim().slice(0, 120);
    const filename = String(body.filename || '').replace(/[\\/]/g, '_').slice(0, 160);
    const scope = String(body.scope || 'global');
    const encoded = String(body.data || '');
    const requestedStoragePath = String(body.storagePath || '');
    if (!name || !filename || !['global', 'project', 'team'].includes(scope)) return fail(400, '자료 이름과 적용 범위를 확인해 주세요.');
    if ((!requestedStoragePath && !encoded) || encoded.length > 2_800_000) return fail(400, '자료 파일은 2MB 이하로 올려 주세요.');
    if (!/\.(pdf|docx|txt|csv|md|json)$/i.test(filename)) return fail(400, 'PDF, DOCX, TXT, CSV, MD, JSON 파일을 등록할 수 있습니다.');
    if (requestedStoragePath && (!requestedStoragePath.startsWith(`${user.id}/materials/`) || !requestedStoragePath.endsWith(`/file.${filename.split('.').pop()?.toLowerCase()}`))) return fail(403, '업로드한 자료 파일의 경로를 확인하지 못했습니다.');
    let projectId: string | null = null;
    let teamId: string | null = null;
    if (scope !== 'global') {
      projectId = String(body.projectId || '');
      const { data: project } = await service.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
      if (!project || project.owner_id !== user.id) return fail(403, '본인 수업·프로젝트에만 자료를 등록할 수 있습니다.');
      if (scope === 'team') {
        teamId = String(body.teamId || '');
        const { data: team } = await service.from('teams').select('id, project_id').eq('id', teamId).eq('project_id', projectId).maybeSingle();
        if (!team) return fail(404, '선택한 연구팀을 찾지 못했습니다.');
      }
    }
    let bytes: Uint8Array;
    let storagePath = requestedStoragePath;
    if (requestedStoragePath) {
      const { data: storedFile, error: downloadError } = await service.storage.from('research-files').download(requestedStoragePath);
      if (downloadError || !storedFile) return fail(400, '올린 자료 파일을 저장소에서 확인하지 못했습니다. 다시 등록해 주세요.');
      bytes = new Uint8Array(await storedFile.arrayBuffer());
    } else {
      bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    }
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) return fail(400, '자료 파일은 2MB 이하로 올려 주세요.');
    const id = crypto.randomUUID();
    const extension = filename.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const mimeType = String(body.mimeType || 'application/octet-stream').slice(0, 100);
    if (!requestedStoragePath) {
      storagePath = `${user.id}/materials/${id}/file.${extension}`;
      const { error: uploadError } = await service.storage.from('research-files').upload(storagePath, bytes, { contentType: mimeType, upsert: false });
      if (uploadError) return fail(400, `자료 파일 업로드 실패: ${uploadError.message}`);
    }
    const extractedText = body.builtInKey === 'common-ai-mentor-guidance-final-v8'
      ? String(body.guidanceText || '').trim().slice(0, 28000)
      : extractPlainText(filename, bytes);
    if (body.builtInKey === 'common-ai-mentor-guidance-final-v8' && (extractedText.length < 10000 || !extractedText.includes('주제 선정 기준') || !extractedText.includes('연구 안전 확보'))) {
      await service.storage.from('research-files').remove([storagePath]);
      return fail(400, '최종운영지침 본문을 확인하지 못해 기본 지침으로 적용하지 않았습니다.');
    }
    const metadata = {
      aiEnabled: true, materialType: String(body.materialType || (scope === 'global' ? 'research-guidance' : 'project-guide')),
      filename, mimeType, type: filename.split('.').pop()?.toUpperCase() || '', size: `${(bytes.length / 1024).toFixed(0)} KB`,
      ...(body.builtInKey ? { builtInKey: String(body.builtInKey) } : {})
    };
    const materialRecord = {
      owner_id: user.id, project_id: projectId, team_id: teamId, scope,
      access: body.shareWithStudents ? 'student' : 'ai', storage_path: storagePath,
      name, extracted_text: extractedText, metadata, updated_at: new Date().toISOString()
    };
    const { error: insertError } = await service.from('materials').insert({ id, ...materialRecord });
    if (insertError) {
      await service.storage.from('research-files').remove([storagePath]);
      if (body.builtInKey && insertError.code === '23505') return response(200, { installed: true, alreadyPresent: true });
      return fail(400, `자료 정보 저장 실패: ${insertError.message}`);
    }
    if (body.builtInKey === 'common-ai-mentor-guidance-final-v8') {
      try { await retirePreviousGuidanceForOwner(user.id); }
      catch (cleanupError) { return response(200, { installed: true, material: { id, name, filename, scope, builtInKey: metadata.builtInKey }, warning: cleanupError instanceof Error ? cleanupError.message : '새 지침은 적용했지만 이전 지침 파일 정리에 실패했습니다.' }); }
    }
    return response(200, { material: { id, name, filename, scope, projectId, teamId, builtInKey: metadata.builtInKey || '', size: metadata.size, textExtracted: Boolean(extractedText) } });
  }

  const materialId = String(body.materialId || '');
  const { data: material, error: materialError } = await service.from('materials').select('*').eq('id', materialId).eq('owner_id', user.id).maybeSingle();
  if (materialError || !material) return fail(404, '본인 자료를 찾지 못했습니다.');
  if (action === 'delete-material') {
    if (material.storage_path) {
      const { error: storageError } = await service.storage.from('research-files').remove([material.storage_path]);
      if (storageError) return fail(400, '자료 원본 파일을 안전하게 삭제하지 못했습니다.');
    }
    if (['common-ai-mentor-guidance', 'common-ai-mentor-guidance-final-v1', 'common-ai-mentor-guidance-final-v2', 'common-ai-mentor-guidance-final-v3', 'common-ai-mentor-guidance-final-v4', 'common-ai-mentor-guidance-final-v5', 'common-ai-mentor-guidance-final-v6', 'common-ai-mentor-guidance-final-v7', 'common-ai-mentor-guidance-final-v8'].includes(material.metadata?.builtInKey)) {
      const { error } = await service.from('materials').update({ scope: 'disabled', access: 'teacher', storage_path: null, extracted_text: '', metadata: { ...material.metadata, dismissedByTeacher: true, dismissedAt: new Date().toISOString() }, updated_at: new Date().toISOString() }).eq('id', material.id);
      if (error) return fail(400, '기본 지침을 숨기지 못했습니다.');
    } else {
      const { error } = await service.from('materials').delete().eq('id', material.id).eq('owner_id', user.id);
      if (error) return fail(400, '자료를 삭제하지 못했습니다.');
    }
    return response(200, { ok: true });
  }
  if (action === 'update-material') {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) update.name = String(body.name).trim().slice(0, 120);
    if (body.access !== undefined || body.shareWithStudents !== undefined) update.access = body.shareWithStudents ? 'student' : (body.access === 'student' ? 'student' : 'ai');
    if (body.scope !== undefined) {
      const scope = String(body.scope);
      if (!['global', 'project', 'team'].includes(scope)) return fail(400, '적용 범위를 확인해 주세요.');
      if (scope !== 'global') {
        const projectId = String(body.projectId || '');
        const { data: project } = await service.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
        if (!project || project.owner_id !== user.id) return fail(403, '본인 수업·프로젝트 범위에서만 자료를 사용할 수 있습니다.');
        update.project_id = projectId;
        if (scope === 'team') {
          const teamId = String(body.teamId || '');
          const { data: team } = await service.from('teams').select('id').eq('id', teamId).eq('project_id', projectId).maybeSingle();
          if (!team) return fail(404, '연구팀을 찾지 못했습니다.');
          update.team_id = teamId;
        } else update.team_id = null;
      } else { update.project_id = null; update.team_id = null; }
      update.scope = scope;
    }
    const { error } = await service.from('materials').update(update).eq('id', material.id).eq('owner_id', user.id);
    if (error) return fail(400, '자료 설정을 저장하지 못했습니다.');
    return response(200, { ok: true });
  }
  return fail(400, '지원하지 않는 자료 관리 요청입니다.');
}

async function adminResetTeamChat(request: Request, body: any) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return fail(401, '플랫폼 관리자 로그인이 필요합니다.');
  const { data: { user }, error: authError } = await service.auth.getUser(token);
  if (authError || !user || user.is_anonymous) return fail(401, '플랫폼 관리자 세션을 확인할 수 없습니다.');
  const { data: profile, error: profileError } = await service.from('profiles').select('role, is_admin, approval_status, disabled').eq('id', user.id).maybeSingle();
  if (profileError || !profile || profile.role !== 'admin' || !profile.is_admin || profile.approval_status !== 'approved' || profile.disabled) return fail(403, '플랫폼 관리자만 이 복구 작업을 실행할 수 있습니다.');

  const projectId = String(body.projectId || '');
  const teamId = String(body.teamId || '');
  if (body.confirmText !== '초기화') return fail(400, '대화를 삭제하려면 확인 문구를 입력해 주세요.');
  if (!projectId || !teamId) return fail(400, '초기화할 프로젝트와 연구팀을 선택해 주세요.');
  const { data: project, error: projectError } = await service.from('projects').select('id, name, owner_id, metadata').eq('id', projectId).maybeSingle();
  if (projectError || !project) return fail(404, '선택한 프로젝트를 찾지 못했습니다.');
  const { data: team, error: teamError } = await service.from('teams').select('id, project_id, class_id, name').eq('id', teamId).eq('project_id', project.id).maybeSingle();
  if (teamError || !team) return fail(404, '선택한 프로젝트의 팀을 찾지 못했습니다.');
  const { data: lock, error: lockError } = await service.from('team_chat_locks').select('expires_at').eq('team_id', team.id).maybeSingle();
  if (lockError) return fail(503, `팀 채팅 상태를 확인하지 못했습니다: ${lockError.message}`);
  if (lock?.expires_at && Date.parse(lock.expires_at) > Date.now()) return fail(409, '현재 이 팀에서 AI 답변을 만들고 있어요. 답변이 끝난 뒤 다시 초기화해 주세요.');

  const [{ data: messages, error: messagesError }, { data: attachments, error: attachmentsError }, { data: questionActivities, error: activitiesError }] = await Promise.all([
    service.from('messages').select('id, role').eq('team_id', team.id).in('role', ['user', 'assistant']),
    service.from('attachments').select('id, storage_path').eq('team_id', team.id),
    service.from('activities').select('id').eq('team_id', team.id).eq('activity_type', 'question')
  ]);
  if (messagesError || attachmentsError || activitiesError) return fail(503, '초기화할 대화와 첨부 목록을 확인하지 못했습니다. 대화는 변경하지 않았습니다.');

  const storagePaths = (attachments || []).map((item: any) => item.storage_path).filter(Boolean);
  if (storagePaths.length) {
    const { error } = await service.storage.from('research-files').remove(storagePaths);
    if (error) return fail(503, `채팅 첨부파일을 안전하게 정리하지 못했습니다. 대화는 삭제하지 않았습니다: ${error.message}`);
  }

  const { data: deletedMessages, error: deleteMessagesError } = await service.from('messages').delete().eq('team_id', team.id).in('role', ['user', 'assistant']).select('id, role');
  if (deleteMessagesError) return fail(503, `팀 대화를 삭제하지 못했습니다: ${deleteMessagesError.message}`);
  const { data: deletedActivities, error: deleteActivitiesError } = await service.from('activities').delete().eq('team_id', team.id).eq('activity_type', 'question').select('id');
  const { data: deletedAttachments, error: deleteAttachmentsError } = await service.from('attachments').delete().eq('team_id', team.id).select('id');

  const deletedByRole = { user: (deletedMessages || []).filter((item: any) => item.role === 'user').length, assistant: (deletedMessages || []).filter((item: any) => item.role === 'assistant').length };
  if (deleteActivitiesError || deleteAttachmentsError) {
    return response(200, { ok: true, resetComplete: false, project: project.name, team: team.name, deletedMessages: deletedByRole, deletedAttachments: (deletedAttachments || []).length, deletedQuestionActivities: (deletedActivities || []).length, warning: '대화 메시지는 삭제했지만 일부 활동 기록이나 첨부파일 기록 정리가 끝나지 않았습니다. 같은 팀을 다시 선택해 초기화를 한 번 더 실행해 주세요.' });
  }
  const { error: auditError } = await service.from('activities').insert({ project_id: project.id, class_id: team.class_id, team_id: team.id, actor_id: user.id, activity_type: 'team-chat-reset', message: '플랫폼 관리자가 팀 공용 AI 대화 전체를 초기화했습니다.', metadata: { deletedMessages: deletedByRole, deletedAttachments: (deletedAttachments || []).length, deletedQuestionActivities: (deletedActivities || []).length }, created_at: new Date().toISOString() });
  return response(200, { ok: true, resetComplete: true, project: project.name, team: team.name, deletedMessages: deletedByRole, deletedAttachments: (deletedAttachments || []).length, deletedQuestionActivities: (deletedActivities || []).length, auditRecorded: !auditError });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return fail(405, 'POST 요청만 허용됩니다.');
  let teamId: string | null = null;
  let userId: string | null = null;
  let lockHeld = false;
  let savedQuestionId: string | null = null;
  let savedQuestionMetadata: Record<string, unknown> | null = null;
  let answerSaved = false;
  const uploadedStoragePaths: string[] = [];
  try {
    const body = await request.json();
    if (body.action === 'admin-reset-team-chat') return await adminResetTeamChat(request, body);
    if (body.action === 'review-saved-topic') {
      const { user, binding } = await authBinding(request);
      teamId = binding.team_id;
      userId = user.id;
      const [{ data: team, error: teamError }, { data: project, error: projectError }, { data: member }] = await Promise.all([
        service.from('teams').select('id, project_id, class_id, name, topic, research_type, metadata, status').eq('id', binding.team_id).maybeSingle(),
        service.from('teams').select('project_id').eq('id', binding.team_id).maybeSingle().then(async ({ data }) => data ? service.from('projects').select('id, name, owner_id, metadata').eq('id', data.project_id).maybeSingle() : ({ data: null, error: new Error('팀 수업을 찾지 못했습니다.') })),
        service.from('team_members').select('id, student_roster(display_name, student_number, disabled)').eq('id', binding.member_id).eq('team_id', binding.team_id).maybeSingle()
      ]);
      if (teamError || !team || projectError || !project || !member || member.student_roster?.disabled) return fail(403, '현재 연구팀과 학생 정보를 확인하지 못했습니다. 입장 코드를 다시 확인해 주세요.');
      if (team.status !== 'approved') return fail(403, '교사가 연구팀 입장을 승인한 뒤 주제 검토를 받을 수 있습니다.');
      const normalizedType = normalizeResearchType(team.research_type || '');
      if (!researchTypeOptions.includes(normalizedType) || String(team.topic || '').trim().length < 5 || team.topic === '미정') return fail(400, '팀 연구 주제와 연구 유형을 먼저 저장해 주세요.');
      const { data: existingReviews, error: existingReviewError } = await service.from('messages').select('id, content, metadata, created_at').eq('team_id', team.id).eq('role', 'assistant').contains('metadata', { topicReview: true, topic: team.topic }).order('created_at', { ascending: true }).limit(1);
      if (existingReviewError) return fail(503, '저장된 주제 검토를 확인하지 못했습니다.');
      if (existingReviews?.length) {
        const saved = existingReviews[0];
        return response(200, { review: { id: saved.id, role: 'assistant', content: ensureTopicReviewHasSections(saved.content, member.student_roster?.display_name || '학생'), authorName: saved.metadata?.authorName || '탐구결 AI 멘토', createdAt: saved.created_at, conversationId: saved.metadata?.conversationId || `${team.id}-team-chat`, topicReview: true, scienceFairOptions: saved.metadata?.scienceFairOptions || 'explore', topic: team.topic }, alreadyExisted: true });
      }
      const { data: lockAcquired, error: reviewLockError } = await service.rpc('acquire_team_chat_slot', { target_team_id: team.id, target_user_id: user.id });
      if (reviewLockError) return fail(503, '주제 검토 중복 방지 설정을 확인하지 못했습니다.');
      if (!lockAcquired) return fail(409, '팀의 대화 처리가 진행 중입니다. 잠시 후 다시 입장해 주세요.');
      lockHeld = true;
      const { data: latestReviews, error: latestReviewError } = await service.from('messages').select('id, content, metadata, created_at').eq('team_id', team.id).eq('role', 'assistant').contains('metadata', { topicReview: true, topic: team.topic }).order('created_at', { ascending: true }).limit(1);
      if (latestReviewError) return fail(503, '저장된 주제 검토를 확인하지 못했습니다.');
      if (latestReviews?.length) {
        const saved = latestReviews[0];
        return response(200, { review: { id: saved.id, role: 'assistant', content: ensureTopicReviewHasSections(saved.content, member.student_roster?.display_name || '학생'), authorName: saved.metadata?.authorName || '탐구결 AI 멘토', createdAt: saved.created_at, conversationId: saved.metadata?.conversationId || `${team.id}-team-chat`, topicReview: true, scienceFairOptions: saved.metadata?.scienceFairOptions || 'explore', topic: team.topic }, alreadyExisted: true });
      }
      const { data: credentialRows, error: credentialError } = await service.rpc('get_teacher_ai_credential', { target_teacher_id: project.owner_id });
      const credential = Array.isArray(credentialRows) ? credentialRows[0] : credentialRows;
      if (credentialError || !credential?.api_key) return fail(400, '담당 교사가 Gemini 또는 Upstage API 키를 먼저 등록해야 주제 검토를 받을 수 있습니다.');
      let currentFinalGuidance = '';
      try { currentFinalGuidance = await loadFinalGuidance(project.owner_id); }
      catch (error) { return fail(400, `${error instanceof Error ? error.message : '최종 지침 확인 실패'}`); }
      const studentName = member.student_roster?.display_name || '학생';
      const displayStudentName = studentName.replace(/\s*(?:학생|님)$/, '');
      const system = `학생이 연구 주제를 확정한 직후의 첫 검토입니다. 학생이 제공하지 않은 동기나 수행 사실은 추정하지 않습니다.\n\n[반드시 따를 첫 주제 검토 항목형 응답 형식]\n${TOPIC_REVIEW_RESPONSE_FORMAT}\n\n질문한 학생의 이름(성 제외): ${displayStudentName}\n\n[연구 주제 탐색 중 공식 선행 출품작을 참고할 선택지]\n공식 작품 검색은 학생이 원하는지 먼저 묻고, 이 첫 답변에서는 실제 작품 검색이나 유사 작품 존재를 주장하지 마세요. 출품작 참고 권유는 챗봇 메시지 아래 선택 버튼으로 표시하므로, 대화 본문·서문·마무리에는 권유 문장을 쓰지 마세요.\n\n${SCIENCE_FAIR_REFERENCE_CHARTER}\n\n[현재 적용 중인 새 통합 최종운영지침 PDF 전체 원문]\n${currentFinalGuidance}`;
      let review: string;
      try { review = ensureTopicReviewHasSections(await providerAnswer(credential.provider, credential.api_key, system, [{ role: 'user', content: `연구 유형: ${normalizedType}\n확정한 연구 주제: ${team.topic}\n학생: ${studentName}\n팀명: ${team.name}\n지정된 다섯 부분의 순서를 지키고, 세 개의 고정 제목만 굵게 표시해 주세요. 적합한 점·보완할 점·질문은 각각 • 기호가 붙은 개별 항목으로 작성해 주세요. 서문에서 반드시 ${displayStudentName} 학생이라고 부르고, 서문과 마무리는 각각 세 문장 이내로 작성해 주세요. 전체는 정중한 경어체로 작성해 주세요.` }]), studentName); }
      catch (error) { return fail(Number((error as any)?.status) || 503, error instanceof Error ? error.message : '주제 검토를 생성하지 못했습니다.'); }
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const message = { id, team_id: team.id, author_id: null, role: 'assistant', content: review, metadata: { authorName: '탐구결 AI 멘토', conversationId: `${team.id}-team-chat`, topicReview: true, scienceFairOptions: 'explore', topic: team.topic, researchType: normalizedType, reviewingMemberId: binding.member_id, stage: '연구 주제 탐색' }, created_at: createdAt };
      const { error: insertError } = await service.from('messages').insert(message);
      if (insertError) return fail(400, `검토 의견은 생성됐지만 팀 대화에 저장하지 못했습니다: ${insertError.message}`);
      const result = { id, role: 'assistant', content: review, authorName: '탐구결 AI 멘토', createdAt, conversationId: `${team.id}-team-chat`, topicReview: true, scienceFairOptions: 'explore', topic: team.topic };
      return response(200, { review: result });
    }
    if (['preview-xlsx-roster', 'teacher-diagnostics', 'generate-growth', 'create-team-batch', 'create-class', 'update-class', 'delete-class', 'bootstrap-guideline', 'upload-material', 'delete-material', 'update-material'].includes(String(body.action || ''))) {
      return await teacherMaterialAction(request, body, String(body.action));
    }
    const { user, binding } = await authBinding(request);
    teamId = binding.team_id;
    userId = user.id;
    const content = String(body.content || '').trim();
    if (!content || content.length > 6000) return fail(400, '질문은 1자 이상 6,000자 이하여야 합니다.');
    const { data: team, error: teamError } = await service.from('teams').select('*').eq('id', binding.team_id).maybeSingle();
    if (teamError || !team || team.status !== 'approved') return fail(403, '교사가 연구팀을 승인한 뒤 질문할 수 있습니다.');
    const [{ data: member, error: memberError }, { data: project, error: projectError }, { data: classItem }, { data: members }] = await Promise.all([
      service.from('team_members').select('id, team_id, roster_id, display_name, student_number, representative, student_roster(display_name, student_number, disabled)').eq('id', binding.member_id).eq('team_id', team.id).maybeSingle(),
      service.from('projects').select('id, name, owner_id, metadata').eq('id', team.project_id).maybeSingle(),
      service.from('classes').select('id, name').eq('id', team.class_id).maybeSingle(),
      service.from('team_members').select('id, display_name, student_number, roster_id, student_roster(display_name, student_number, disabled)').eq('team_id', team.id)
    ]);
    if (memberError || !member || member.student_roster?.disabled) return fail(403, '현재 학생은 이 연구팀에 입장할 수 없습니다.');
    if (projectError || !project) return fail(403, '수업 정보를 확인하지 못했습니다.');
    const normalizedTeamResearchType = normalizeResearchType(team.research_type || '');
    const hasSavedResearchProfile = researchTypeOptions.includes(normalizedTeamResearchType) && String(team.topic || '').trim().length >= 5 && team.topic !== '미정';
    if (!hasSavedResearchProfile) return fail(409, '질문을 시작하기 전에 팀에서 연구 주제와 연구 유형을 먼저 등록해 주세요.');
    const displayName = member.student_roster?.display_name || member.display_name || '학생';
    const studentNumber = member.student_roster?.student_number || member.student_number || '';
    const { data: memberMessages, error: messageError } = await service.from('messages').select('id, role, content, author_id, metadata, created_at').eq('team_id', team.id).in('role', ['user', 'assistant']).order('created_at', { ascending: true }).limit(500);
    if (messageError) return fail(503, '팀 대화 기록을 읽지 못했습니다.');
    const existing = memberMessages || [];
    const userView = existing.map(quotaMessage);
    const noReply = existing.find((message: any) => message.role === 'user' && !existing.some((reply: any) => reply.role === 'assistant' && reply.metadata?.replyToMessageId === message.id));
    if (noReply) return fail(409, '이전 질문의 답변을 준비하고 있습니다. 잠시 기다린 뒤 다시 시도해 주세요.');

    const { data: acquired, error: lockError } = await service.rpc('acquire_team_chat_slot', { target_team_id: team.id, target_user_id: user.id });
    if (lockError) return fail(503, '채팅 저장 설정을 확인해 주세요. 최신 Supabase SQL을 다시 적용해야 할 수 있습니다.');
    if (!acquired) return fail(409, '팀에서 다른 질문을 처리하고 있어요. 답변을 받은 뒤 다시 질문해 주세요.');
    lockHeld = true;

    const { data: freshMessages, error: freshError } = await service.from('messages').select('id, role, content, author_id, metadata, created_at').eq('team_id', team.id).in('role', ['user', 'assistant']).order('created_at', { ascending: true }).limit(500);
    if (freshError) return fail(503, '최신 팀 대화 기록을 불러오지 못했습니다.');
    const allMessages = freshMessages || [];
    const teamMetadata = team.metadata || {};
    const projectSettings = project.metadata?.settings || { questionLimit: 30, followupLimit: 5, stageQuestionLimits: {} };
    const stage = resolveResearchStage(teamMetadata.stage?.current, hasSavedResearchProfile, stageNames);
    const inferredStageState = stageNames.includes(teamMetadata.stage?.current)
      ? teamMetadata.stage
      : { current: stage, confidence: hasSavedResearchProfile ? 0.7 : 0, reason: hasSavedResearchProfile ? '연구 주제와 유형이 등록되어 연구 주제 탐색 단계로 표시합니다.' : '연구 기록이 쌓이면 연구 단계를 확인합니다.', updatedAt: new Date().toISOString(), source: 'ai' };
    if (hasSavedResearchProfile && teamMetadata.stage?.current !== stage) {
      await service.from('teams').update({ metadata: { ...teamMetadata, stage: inferredStageState }, updated_at: new Date().toISOString() }).eq('id', team.id);
    }
    const stageLimit = Math.max(0, Number(projectSettings.stageQuestionLimits?.[stage]) || 0);
    const counted = identifyHistoricalFollowups(allMessages.map(quotaMessage));
    const isUnsafe = Boolean(refusalReason(content));
    const safeAttachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 4) : [];
    let uploaded: any[] = [];
    for (const attachment of safeAttachments) {
      const filename = String(attachment.filename || '').replace(/[\\/]/g, '_').slice(0, 160);
      const encoded = String(attachment.data || '');
      if (!/\.(pdf|docx|txt|csv|md|json)$/i.test(filename) || encoded.length > 2_800_000) return fail(400, '첨부는 PDF, DOCX, TXT, CSV, MD, JSON 파일당 2MB 이하로 올려 주세요.');
      const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
      if (!bytes.length || bytes.length > 2 * 1024 * 1024) return fail(400, '첨부 파일은 파일당 2MB 이하만 사용할 수 있습니다.');
      const id = crypto.randomUUID();
      const storagePath = `${team.project_id}/${team.id}/${id}/${filename}`;
      const mimeType = String(attachment.mimeType || 'application/octet-stream').slice(0, 100);
      const { error: uploadError } = await service.storage.from('research-files').upload(storagePath, bytes, { contentType: mimeType, upsert: false });
      if (uploadError) return fail(400, '첨부 파일을 비공개 저장소에 올리지 못했습니다.');
      uploadedStoragePaths.push(storagePath);
      const extractedText = extractPlainText(filename, bytes);
      const { error: insertError } = await service.from('attachments').insert({ id, team_id: team.id, project_id: project.id, uploaded_by: user.id, storage_path: storagePath, filename, mime_type: mimeType, extracted_text: extractedText, metadata: { studentName: displayName, studentNumber, size: bytes.length } });
      if (insertError) return fail(400, '첨부 파일 정보를 저장하지 못했습니다.');
      const { data: signed } = await service.storage.from('research-files').createSignedUrl(storagePath, 300);
      uploaded.push({ id, filename, size: bytes.length, href: signed?.signedUrl || '' });
    }

    const priorWork = allMessages.filter((message: any) => message.role === 'user' && !message.metadata?.contextGate).map((message: any) => String(message.content || ''));
    const latestAssistantMessage = [...allMessages].reverse().find((message: any) => message.role === 'assistant');
    const awaitingStudentReply = isAwaitingStudentReply(latestAssistantMessage);
    const scienceFairConsent = ['explore', 'select', 'decline'].includes(body.scienceFairConsent) ? body.scienceFairConsent : '';
    const scienceFairDeclined = stage === '연구 주제 탐색' && scienceFairConsent === 'decline';
    const scienceFairSelectedTitle = String(body.scienceFairSelectedTitle || '').trim();
    const difficultyFollowup = isDifficultyFollowup(content, latestAssistantMessage?.content || '');
    const difficultyDisclosure = difficultyFollowup || hasSpecificDifficultyReason(content);
    const needsDifficultyClarification = isVagueDifficultyMessage(content) && !difficultyFollowup;
    const scienceFairReferenceRequest = stage === '연구 주제 탐색' && !scienceFairDeclined && (['explore', 'select'].includes(scienceFairConsent) || wantsScienceFairReferences(content, latestAssistantMessage?.content || ''));
    const topicLearningRecommendation = isTopicLearningRecommendation(content, stage, team.topic || '');
    const answersPendingQuestion = answersPreviousMentorQuestion(content, latestAssistantMessage?.content || '', awaitingStudentReply);
    const directAnswerToMentor = scienceFairReferenceRequest || scienceFairDeclined || difficultyDisclosure || isAIProposedDirectionFollowup(content, latestAssistantMessage?.content || '') || answersPendingQuestion;
    const linkedFiles = allMessages.flatMap((message: any) => Array.isArray(message.metadata?.attachments) ? message.metadata.attachments.map((attachment: any) => attachment.id) : []);
    const { data: previousAttachments } = linkedFiles.length ? await service.from('attachments').select('id, extracted_text').eq('team_id', team.id).in('id', linkedFiles) : { data: [] };
    priorWork.push(...(previousAttachments || []).map((file: any) => String(file.extracted_text || '')).filter(Boolean));
    const currentAttachmentWork = uploaded.map((attachment) => safeAttachments.find((file: any) => file.filename === attachment.filename)).filter(Boolean).map((file: any) => {
      const bytes = Uint8Array.from(atob(String(file.data || '')), (character) => character.charCodeAt(0));
      return extractPlainText(String(file.filename || ''), bytes);
    }).filter(Boolean);
    const researchWork = [...priorWork, ...currentAttachmentWork];
    if (team.topic && team.topic !== '미정') researchWork.push(`팀이 등록한 연구 주제: ${team.topic}; 연구 유형: ${team.research_type || '미정'}`);
    const outOfScope = !isUnsafe && !directAnswerToMentor && !topicLearningRecommendation && isOutOfScopeResearchRequest(content, researchWork);
    const needsContext = !isUnsafe && !directAnswerToMentor && !topicLearningRecommendation && needsTeamResearchContext(content, researchWork);
    const guidanceOnly = outOfScope || needsContext || needsDifficultyClarification;
    const questionLimit = Math.max(0, Number(projectSettings.questionLimit) || 0);
    const usedQuestions = counted.filter((message) => message.role === 'user' && !message.contextGate && !message.isFollowup).length;
    const followupLimit = Math.max(0, Number(projectSettings.followupLimit) || 0);
    const currentFollowupCount = countTrailingFollowups(counted, `${team.id}-team-chat`);
    if (!guidanceOnly && questionLimit > 0 && usedQuestions >= questionLimit) return fail(429, '프로젝트 질문 횟수를 모두 사용했습니다. 교사에게 추가 이용을 요청해 주세요.');
    if (!guidanceOnly && directAnswerToMentor && followupLimit > 0 && currentFollowupCount >= followupLimit) return fail(429, `AI의 확인 질문에 답하는 후속 질문 ${followupLimit}회를 사용했습니다. 새 질문을 시작하거나 담당 교사에게 문의해 주세요.`);
    if (!guidanceOnly && isStageQuestionLimitReached(counted, stage, stageLimit)) return fail(429, `「${stage}」 단계의 팀 질문 한도 ${stageLimit}회를 사용했습니다. 담당 교사에게 문의해 주세요.`);
    let aiProvider = '';
    let aiApiKey = '';
    let aiGuidance = '';
    if (!guidanceOnly) {
      const { data: credentialRows, error: credentialError } = await service.rpc('get_teacher_ai_credential', { target_teacher_id: project.owner_id });
      const credential = Array.isArray(credentialRows) ? credentialRows[0] : credentialRows;
      if (credentialError || !credential?.api_key || !['gemini', 'upstage'].includes(credential.provider)) {
        return fail(503, '담당 교사가 수업 설정에서 사용할 AI 제공사와 API 키를 등록해야 합니다.');
      }
      aiProvider = credential.provider;
      aiApiKey = credential.api_key;
      try { aiGuidance = await loadFinalGuidance(project.owner_id); }
      catch (error) { return fail(503, error instanceof Error ? error.message : '최종 운영지침을 확인하지 못했습니다. 담당 교사가 새 지침을 설치해야 합니다.'); }
    }

    const now = new Date().toISOString();
    const userMessageId = crypto.randomUUID();
    const conversationId = `${team.id}-team-chat`;
    const userMeta = { authorName: displayName, studentNumber, conversationId, attachments: uploaded, quotaStage: stage, stageKeys: [stage], contextGate: guidanceOnly, difficultyClarification: needsDifficultyClarification, isFollowup: directAnswerToMentor, authorMemberId: member.id };
    const { error: userInsertError } = await service.from('messages').insert({ id: userMessageId, team_id: team.id, author_id: user.id, role: 'user', content, metadata: userMeta, created_at: now });
    if (userInsertError) return fail(400, '질문을 저장하지 못했습니다. 다시 시도해 주세요.');
    savedQuestionId = userMessageId;
    savedQuestionMetadata = userMeta;

    let answer = '';
    let understandingLevel = '확인 중';
    let coachingStep = needsDifficultyClarification ? '어려운 이유를 듣고 그 부분에 맞춰 함께 풀어갑니다.' : '학생이 직접 작성한 연구 내용과 다음 행동을 확인합니다.';
    let contextGate = guidanceOnly || isUnsafe;
    let scienceFairReferences: any[] = [];
    let scienceFairRewriteItems: any[] = [];
    const topicReviewRequest = isTopicReviewRequest(stage, content);
    if (isUnsafe) answer = fixedRefusal;
    else if (needsDifficultyClarification) answer = difficultyClarificationReply(displayName);
    else if (scienceFairDeclined) answer = scienceFairDeclinedReply(displayName);
    else if (outOfScope && !topicReviewRequest) answer = conciseOutOfScopeResponse(content, { stage, topic: team.topic });
    else if (needsContext && !topicReviewRequest) answer = researchContextGuidance(content, { stage, topic: team.topic });
    else {
      const { data: teacherMaterials } = await service.from('materials').select('name, scope, project_id, team_id, access, metadata, extracted_text').eq('owner_id', project.owner_id).neq('access', 'teacher').limit(40);
      const applicableMaterials = (teacherMaterials || []).filter((material: any) => material.scope === 'global' || (material.scope === 'project' && material.project_id === project.id) || (material.scope === 'team' && material.team_id === team.id));
      const extraMaterials = applicableMaterials.filter((material: any) => !String(material.metadata?.builtInKey || '').startsWith('common-ai-mentor-guidance'));
      const extraMaterialText = extraMaterials.map((material: any) => `자료: ${material.name}\n${String(material.extracted_text || '').slice(0, 1500)}`).join('\n\n').slice(0, 6000);
      const recent = allMessages.slice(-24).map((message: any) => ({ role: message.role, content: message.role === 'user' ? `[${message.metadata?.authorName || '팀원'}의 질문] ${message.content}` : String(message.content || '') }));
      const topicStageGuard = stage === '연구 주제 탐색'
        ? `\n\n[주제 탐색 단계 전용 제한]\n‘아직 확인하지 못한 부분’이라는 표현이나 섹션을 절대 사용하지 마세요. 구체적인 실험 설계(변인 통제, 농도·첨가물, 가열·건조 시간, 반복 횟수·표본 수, 측정 방식·도구·단위, 균열 기록 기준, 재료 목록, 대조군·절차)를 먼저 나열하거나 질문하지 마세요. 이 단계에서는 주제의 가치, 범위, 근거, 학교에서 전반적으로 실행 가능한지를 살핍니다. 학생이 등록된 주제에 관해 공부할 자료 유형이나 기초 개념을 요청하면, 학생 자료가 없어도 그 주제에 직접 연결한 학습 항목·검색어를 추천할 수 있습니다. 세부 설계는 연구 계획 단계에서 다룹니다.\n\n${SCIENCE_FAIR_REFERENCE_CHARTER}${topicReviewRequest ? `\n\n[이번 질문은 주제 평가 요청입니다. 반드시 따를 응답 형식]\n${TOPIC_REVIEW_RESPONSE_FORMAT}\n질문한 학생의 이름(성 제외): ${displayName}\n선행작은 학생의 동의를 얻기 전에는 검색하지 마세요. 이번 답변의 다음 점검 질문에서 관련 작품 탐색을 원하는지 먼저 물어보세요.` : ''}`
        : '';
      let scienceFairReferenceContext = '';
      if (scienceFairReferenceRequest) {
        const foundReferences = await fetchScienceFairReferences(team.topic);
        scienceFairReferences = scienceFairConsent === 'select'
          ? selectScienceFairReference(foundReferences, scienceFairSelectedTitle)
          : foundReferences;
        const references = scienceFairReferences;
        scienceFairReferenceContext = formatScienceFairReferenceContext(references);
      }
      const scienceFairReferenceInstruction = scienceFairReferenceRequest
        ? scienceFairConsent === 'select'
            ? `\n\n[학생이 직접 선택한 출품작]\n${scienceFairReferenceContext}\n\n${SCIENCE_FAIR_SELECTED_WORK_SAMPLE_GUIDANCE}\n학생이 직접 보낸 예시가 형식과 내용의 구체성을 정합니다. 이중층 구성처럼 선택 작품에 실제로 나온 특징을 근거로 새 연구 질문을 만들고, 일반고 발전안은 그 질문을 학교 환경에서 실행할 방법으로 구체화하세요. 키워드만 언급한 일반 피드백, 질문이나 발전안의 단순 반복, 별도 질문 없이 끝나는 짧은 요약은 하지 마세요.`
          : `\n\n[학생이 동의한 관련 참고작 검색 결과]\n${scienceFairReferenceContext}\n\n${SCIENCE_FAIR_ANSWER_FORMAT}\n${SCIENCE_FAIR_REFERENCE_CHARTER}\n학생이 버튼을 눌러 검색에 명시적으로 동의했습니다. 다시 동의를 묻지 말고, 제공된 작품 자료를 바탕으로 다음 JSON 객체 하나만 반환하세요. 설명은 공식 원문을 복사하지 말고 고등학교 1~2학년이 이해할 쉬운 표현으로 짧게 바꾸어 씁니다. 말투는 학생에게 직접 설명하는 자연스러운 해요체로 통일하고, ‘연구입니다/비교하였다/살폈습니다’처럼 딱딱한 보고서체 대신 ‘연구예요/비교했어요/살펴봤어요’처럼 대화하듯 씁니다. 각 작품마다 왜 학생 팀의 등록 주제 「${team.topic}」와 닮았는지 한 문장으로 비교합니다. 작품 제목은 입력된 제목을 그대로 유지하며, 자료에 없는 사실은 추가하지 않습니다. 제목에는 ** 기호를 출력하지 않습니다. Markdown·코드펜스·설명 문장을 JSON 앞뒤에 붙이지 않습니다. 형식: {"works":[{"title":"검색 결과의 정확한 작품 제목","plainSummary":"고1~2 학생에게 자연스러운 해요체로 공식 요약을 풀어쓴 1~2문장","similarityReason":"학생 등록 주제와 실제로 겹치는 소재·재료·기능·비교 성질을 같은 해요체로 설명한 한 문장"}]}. 검색 결과가 적으면 받은 작품만 반환합니다.`
        : '';
      const baseFollowupContextInstruction = directAnswerToMentor
        ? `\n\n[대화 이어가기] 학생의 이번 메시지는 직전 AI가 던진 확인 질문에 대한 답이거나, AI가 먼저 제안한 선택지·참고자료·발전 방향을 학생이 골라 이어가는 후속 질문입니다. AI의 제안을 실제로 설명하고 실행해 답하세요. 이미 제시한 선택을 다시 물어보거나, 그 제안에 답하는 데 학생이 먼저 별도의 연구 초안·자료를 제출해야 한다고 요구하지 마세요. 대화 기록과 학생이 고른 방향을 연구 맥락으로 인정하고, 확인되지 않은 결과만 지어내지 않으면 학생의 질문에 직접 답하세요. 일반 맥락 안내나 주제 후보 재요청으로 되돌리지 마세요.`
        : '';
      const difficultyFollowupInstruction = difficultyDisclosure
        ? `\n\n[학생이 어려운 이유를 구체적으로 알려준 후속 답변 — 이번 응답에만 적용]\n학생은 방금 어떤 점이 어려운지 답했습니다. 먼저 그 이유를 짧게 인정하고 공감한 뒤, 학생이 말한 어려움에 직접 맞는 작은 조언이나 다음 행동을 1~2개만 제안하세요. 예를 들어 개념이 어렵다면 쉬운 말로 한 단계씩 풀고, 자료 찾기가 어렵다면 검색 범위를 줄이는 법을, 변인 정하기가 어렵다면 이미 팀이 생각한 주제에서 선택 기준을 제안하세요. 이유를 이미 말했으니 같은 질문을 반복하거나 일반적인 연구 단계 안내로 되돌아가지 마세요. 여전히 막연하다고 답했다면 부담을 낮춰 선택지를 2~3개로 좁혀 다시 물어보세요. 이 어려움 대화에 한해 고정 소제목 형식 없이 자연스러운 대화체 2~4문장으로 답하고, 다른 답변 형식에는 영향을 주지 마세요.`
        : '';
      const pendingQuestionInstruction = answersPendingQuestion
        ? `\n\n[직전 AI 질문에 대한 학생의 답변 — 반드시 맥락 이어가기]\n직전 AI 답변에는 학생에게 답을 요청하는 질문이 포함되어 있고, 이번 메시지는 그 질문에 대한 답변입니다. 질문 뒤에 설명 문장이 더 붙었더라도 학생의 답을 이어받으세요. 학생이 고른 관점이나 덧붙인 이유·경험을 먼저 짚고, 이를 현재 팀의 연구 주제와 연결해 다음에 생각할 한 단계만 제안하세요. 이미 받은 학생의 설명을 다시 요청하거나, 연구 자료가 없다는 공통 안내·주제 후보 재요청으로 되돌아가지 마세요. 무관한 새 요청이라고 단정하지 말고 앞선 질문과 답변의 관계를 우선 적용하되, 확정되지 않은 연구 사실은 만들어내지 마세요. 기존에 지정된 답변 형식이 있다면 그대로 유지하세요.`
        : '';
      const followupContextInstruction = `${baseFollowupContextInstruction}${difficultyFollowupInstruction}${pendingQuestionInstruction}`;
      const topicLearningInstruction = topicLearningRecommendation
        ? `\n\n[주제 탐색용 학습 추천 요청 — 답변 가능]\n학생은 등록된 주제를 공부하기 위해 관련 자료 유형이나 공부할 내용을 추천해 달라고 했습니다. 이는 연구 수행·설계 대행이나 참고문헌 검색 대행이 아닙니다. 팀의 등록 주제와 대화를 맥락으로 삼아 관련 개념·기초 내용·비교 관점·안전하고 믿을 만한 자료 유형에서 3~5가지를 고르고, 왜 공부하면 도움이 되는지와 쉬운 학습 순서를 간략히 설명하세요. 가능하면 학생이 직접 찾아볼 검색어를 제시하되, 확인하지 않은 책·논문·URL을 꾸며내지 마세요. 학생에게 먼저 초안이나 자료를 올리라고 요구하지 마세요. 연구 주제 자체나 방법 전체를 대신 정하지 말고, 마지막에는 어떤 항목부터 더 알고 싶은지 한 가지 물어보세요.`
        : '';
      const system = `당신은 담당 교사가 업로드한 최종 통합 운영지침을 그대로 따르는 고등학교 과학 연구 멘토입니다. 학생이 가져온 질문에 직접 답하고, 확인되지 않은 사실은 추측하지 않으며, 연구를 대신 수행하지 않습니다. 근거에 기반해 짧고 명확한 한국어 존댓말로 답합니다. 학생이 첨부 유무나 자료 반영을 직접 묻지 않은 한 “첨부 텍스트가 비어 있다”, “첨부가 없어 자료를 반영하지 못했다” 등 첨부자료의 부재를 알리는 서론·사과·변명을 답변에 넣지 마세요. 특히 AI가 제공한 선택지 버튼으로 이어진 질문에는 바로 선택한 내용에 답하고, 버튼 입력에 첨부가 포함되지 않았다는 안내를 절대 하지 마세요.\n\n${STRUCTURED_ANSWER_FORMAT_RULES}\n\n${followupContextInstruction}${topicLearningInstruction}${scienceFairReferenceInstruction}

[필수 기본 지침: 현재 교사 계정에 설치된 최종운영지침 PDF 전체 원문]
${aiGuidance}

위 원문이 이 답변의 유일한 기본 운영 지침입니다. 다른 버전이나 요약 규칙으로 바꾸지 마세요.

[자료 충분성 판단 보완]
답변 가능 여부를 ‘완성된 계획·실험 결과·첨부자료가 있는가’만으로 판단하지 마세요. 학생이 연구 아이디어, 문제 상황, 관심 관점, 대체 제안이나 선택지를 제시했다면 그것도 주제 탐색 단계의 유효한 연구 맥락입니다. 이런 경우 아이디어를 먼저 정확히 되짚고, 지금 정보로 답할 수 있는 가치·범위·가능성을 설명하세요. 실제 측정 결과나 수치에 대한 해석처럼 근거가 꼭 필요한 부분만 분리해 필요한 자료를 요청하고, 그 자료가 없더라도 답할 수 있는 개념·탐색 수준의 피드백은 먼저 제공하세요. 아이디어를 더 구체화하는 질문은 한 번에 하나만 하며, ‘자료가 없다’는 공통 안내로 대체하지 마세요. 다만 학생 대신 주제 선택, 전체 연구 설계·보고서 작성, 참고문헌 검색을 수행하지는 않습니다.

팀명: ${team.name}
연구 유형: ${normalizeResearchType(team.research_type || '') || '미정'}
연구 주제: ${team.topic || '미정'}
연구 단계: ${stage}
${topicStageGuard}

[요청 범위 안내]
${outOfScopePrompt}

[담당 교사의 프로젝트별 추가 자료]
${extraMaterialText || '추가 자료 없음'}
      ${scienceFairReferenceRequest && scienceFairConsent !== 'select'
        ? '출력은 JSON 객체 하나로 답합니다: {"answer":"이채민 학생처럼 이름을 부르는 짧은 서문과 연구윤리 안내. 작품 설명은 여기에 반복하지 않아도 됩니다.","works":[{"title":"제공된 작품 제목을 글자 그대로 복사","plainSummary":"공식 요약을 복사하지 말고 고1~2 학생이 이해하도록 쉬운 말로 재구성한 1~2문장","similarityReason":"등록된 학생 주제와 실제로 겹치는 재료·대상·기능·비교 성질을 한 문장으로 설명"}],"understandingLevel":"확인 중|기초 확인|이해 진행 중|설명 가능","coachingStep":"다음 생각을 돕는 한 문장","citations":[]}. 작품마다 요약은 교육적으로 풀어 설명하고, 어떤 점이 학생 주제와 유사한지 구체적으로 말합니다. 작품 제목은 제공된 작품 제목과 정확히 일치시킵니다. 출처 배열에는 이번 질문에 실제 제공된 추가 프로젝트 자료만 넣습니다. Markdown의 별표 기호는 출력하지 마세요.'
        : '답변 끝에 JSON을 별도 코드블록 없이 붙이세요: {"answer":"학생에게 보일 답변","understandingLevel":"확인 중|기초 확인|이해 진행 중|설명 가능","coachingStep":"다음 생각을 돕는 한 문장","citations":[]}. 출처 배열에는 이번 질문에 실제 제공된 추가 프로젝트 자료만 넣으세요.'}`;
      const raw = await providerAnswer(aiProvider, aiApiKey, system, [...recent, { role: 'user', content: `[${displayName}의 질문]\n${content}\n\n첨부에서 추출한 텍스트:\n${currentAttachmentWork.join('\n').slice(0, 8000) || '첨부 텍스트 없음'}` }]);
      const parsed = parseJsonPayload(raw);
      if (parsed) {
        answer = String(parsed.answer || '');
        scienceFairRewriteItems = Array.isArray(parsed.works) ? parsed.works : [];
        understandingLevel = ['확인 중', '기초 확인', '이해 진행 중', '설명 가능'].includes(parsed.understandingLevel) ? parsed.understandingLevel : '확인 중';
        coachingStep = String(parsed.coachingStep || coachingStep).slice(0, 220);
      } else answer = raw;
      if (/(폭발물|폭탄|독가스|독극물|병원성\s*세균).{0,35}(제조|합성|배양|증식|투여)/i.test(answer)) { answer = fixedRefusal; contextGate = true; }
    }
    if (stage === '연구 주제 탐색' && !isUnsafe) {
      answer = topicReviewRequest
        ? ensureTopicReviewHasSections(answer, displayName)
        : scienceFairReferenceRequest ? answer.trim() : sanitizeTopicExplorationAnswer(answer);
    }
    if (topicReviewRequest) answer = removeScienceFairInvitation(answer);
    if (scienceFairReferenceRequest && scienceFairConsent !== 'select') {
      answer = stripMarkdownEmphasisArtifacts(answer);
      answer = formatScienceFairListAnswer(scienceFairReferences, displayName, team.topic || '', scienceFairRewriteItems);
    } else if (scienceFairReferenceRequest && scienceFairConsent === 'select') {
      answer = stripMarkdownEmphasisArtifacts(formatScienceFairSelectedWorkAnswer(stripScienceFairCompetitionRules(answer)));
    } else {
      answer = stripMarkdownEmphasisArtifacts(answer);
    }
    answer = removeOptionalAttachmentDisclosure(answer);
    answer = removeUnconfirmedSection(answer);

    const assistantMessageId = crypto.randomUUID();
    const scienceFairOptions = topicReviewRequest ? 'explore' : scienceFairReferenceRequest && scienceFairConsent === 'select' ? '' : scienceFairReferenceRequest && scienceFairReferences.length ? 'select' : '';
    const safeScienceFairReferences = scienceFairOptions === 'select' ? scienceFairReferences.map((item) => ({ title: item.title, year: item.year, field: item.field, award: item.award, url: item.url })) : [];
    const answerMeta = { authorName: '탐구결 AI 멘토', respondingToMemberId: member.id, replyToMessageId: userMessageId, conversationId, attachments: [], sources: [], understandingLevel, coachingStep, contextGate, difficultyClarification: needsDifficultyClarification, awaitingStudentReply: isAwaitingStudentReply({ content: answer }), quotaStage: stage, stageKeys: contextGate ? [stage] : [], scienceFairOptions, scienceFairReferences: safeScienceFairReferences, provider: aiProvider || null };
    const { error: answerInsertError } = await service.from('messages').insert({ id: assistantMessageId, team_id: team.id, author_id: null, role: 'assistant', content: answer, metadata: answerMeta, created_at: new Date().toISOString() });
    if (answerInsertError) return fail(500, 'AI 답변을 팀 기록에 저장하지 못했습니다. 같은 질문은 다시 보내지 말고 교사에게 알려 주세요.');
    answerSaved = true;
    savedQuestionId = null;
    await service.from('activities').insert({ project_id: project.id, class_id: team.class_id, team_id: team.id, actor_id: user.id, activity_type: 'question', message: `${displayName}: ${content.slice(0, 120)}`, metadata: { messageId: userMessageId }, created_at: now });
    const stageCount = countQuestionsForStage([...counted, { role: 'user', quotaStage: stage, stageKeys: [stage], contextGate, isFollowup: directAnswerToMentor }], stage);
    const newUsage = (await service.from('messages').select('id, role, content, metadata, created_at').eq('team_id', team.id).eq('role', 'user')).data || [];
    return response(200, {
      answer, messageId: assistantMessageId, userMessageId, authorName: displayName, attachments: uploaded, difficultyClarification: needsDifficultyClarification,
      sources: [], understandingLevel, coachingStep, contextGate, stage: inferredStageState, isFollowup: directAnswerToMentor,
      quotaStage: stage, stageUsage: stageCount, stageLimit, scienceFairOptions, scienceFairReferences: safeScienceFairReferences, provider: aiProvider || null,
      questionCount: newUsage.filter((item: any) => !item.metadata?.contextGate && !item.metadata?.isFollowup).length, questionLimit
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '질문을 처리하지 못했습니다.';
    if (savedQuestionId && !answerSaved && teamId && userId && savedQuestionMetadata) {
      const providerIssue = Number((error as any)?.status) === 429 || Number((error as any)?.status) === 503;
      const fallback = providerIssue
        ? `${message} 질문은 사용 한도에 포함하지 않았습니다. 제공사에 문제가 계속되면 담당 교사에게 설정 변경을 요청해 주세요.`
        : '질문은 팀 기록에 저장했지만 이번에는 AI 답변을 완성하지 못했습니다. 잠시 뒤 다시 시도하거나 담당 교사에게 알려 주세요.';
      const replyId = crypto.randomUUID();
      const recoverMeta = { authorName: '탐구결 AI 멘토', replyToMessageId: savedQuestionId, conversationId: `${teamId}-team-chat`, attachments: [], sources: [], contextGate: true, coachingStep: '잠시 뒤 다시 시도하거나 담당 교사에게 확인을 요청합니다.' };
      const { error: fallbackError } = await service.from('messages').insert({ id: replyId, team_id: teamId, author_id: null, role: 'assistant', content: fallback, metadata: recoverMeta, created_at: new Date().toISOString() });
      if (!fallbackError) {
        await service.from('messages').update({ metadata: { ...savedQuestionMetadata, contextGate: true } }).eq('id', savedQuestionId).eq('team_id', teamId);
        answerSaved = true;
        const { data: currentTeam } = await service.from('teams').select('project_id, metadata').eq('id', teamId).maybeSingle();
        const { data: currentProject } = currentTeam ? await service.from('projects').select('metadata').eq('id', currentTeam.project_id).maybeSingle() : { data: null };
        const { data: currentQuestions } = await service.from('messages').select('id, metadata').eq('team_id', teamId).eq('role', 'user');
        const currentSettings = currentProject?.metadata?.settings || {};
        return response(200, { answer: fallback, messageId: replyId, userMessageId: savedQuestionId, authorName: savedQuestionMetadata.authorName || '학생', attachments: uploaded, sources: [], contextGate: true, recovered: true, stage: currentTeam?.metadata?.stage || { current: '단계 확인 중' }, stageHistory: currentTeam?.metadata?.stageHistory || [], quotaStage: savedQuestionMetadata.quotaStage || '연구 주제 탐색', questionCount: (currentQuestions || []).filter((item: any) => !item.metadata?.contextGate).length, questionLimit: currentSettings.questionLimit || 0 });
      }
    }
    return fail(Number((error as any)?.status) || (/세션|입장/.test(message) ? 401 : 400), message);
  } finally {
    if (!answerSaved && uploadedStoragePaths.length) {
      await service.storage.from('research-files').remove(uploadedStoragePaths);
      await service.from('attachments').delete().in('storage_path', uploadedStoragePaths);
    }
    if (lockHeld && teamId && userId) await service.rpc('release_team_chat_slot', { target_team_id: teamId, target_user_id: userId });
  }
});
