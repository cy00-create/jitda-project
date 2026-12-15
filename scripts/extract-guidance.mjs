import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

const source = resolve('public/assets/final-integrated-research-guidance.pdf');
const output = resolve('public/assets/final-integrated-research-guidance.txt');
const bytes = await readFile(source);
const parsed = await pdfParse(bytes);
const text = String(parsed.text || '').replace(/\r/g, '').replace(/[\t ]+\n/g, '\n').trim();
if (parsed.numpages < 10 || text.length < 10000 || !text.includes('주제 선정 기준') || !text.includes('연구 안전 확보')) {
  throw new Error(`최종 운영지침 PDF 추출 검증 실패 (pages=${parsed.numpages}, chars=${text.length}). 원본 파일은 유지했습니다.`);
}
await writeFile(output, `${text}\n`, 'utf8');
console.log(`최종 운영지침 본문 추출 완료: ${parsed.numpages}쪽, ${text.length}자`);
