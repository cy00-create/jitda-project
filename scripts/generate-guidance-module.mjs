import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('public/assets/final-integrated-research-guidance.txt');
const target = resolve('supabase/functions/_shared/final-research-guidance.ts');
const text = (await readFile(source, 'utf8')).trim();
if (text.length < 10_000 || !text.includes('주제 선정 기준') || !text.includes('연구 안전 확보')) {
  throw new Error('최종운영지침 본문 검증에 실패해 Edge Function 파일을 갱신하지 않았습니다.');
}
await writeFile(target, `// Generated from the teacher-provided final integrated research guidance PDF.\nexport const FINAL_RESEARCH_GUIDANCE = ${JSON.stringify(text)};\n`, 'utf8');
console.log(`Edge Function 공통 지침 갱신 완료: ${text.length}자`);
