import { spawnSync } from 'node:child_process';

const projectRef = String(process.env.SUPABASE_PROJECT_REF || '').trim();
const accessToken = String(process.env.SUPABASE_ACCESS_TOKEN || '').trim();

if (!projectRef || !accessToken) {
  console.error('배포에 필요한 Supabase Project Ref와 CLI 접근 토큰 환경변수가 준비되지 않았습니다.');
  process.exit(2);
}

const runCli = (args) => {
  const result = spawnSync('npx', ['--yes', 'supabase@latest', ...args], {
    stdio: 'inherit',
    env: { ...process.env, SUPABASE_ACCESS_TOKEN: accessToken }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Supabase CLI 단계 실패 (${args[0]} ${args[1]})`);
};

try {
  console.log('학생 입장과 채팅 Edge Function을 배포합니다.');
  runCli(['functions', 'deploy', 'student-room', '--project-ref', projectRef, '--yes']);
  runCli(['functions', 'deploy', 'mentor-chat', '--project-ref', projectRef, '--yes']);
  console.log('Edge Function 배포가 완료됐습니다. 저장된 서버 secret은 변경하지 않았습니다.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Supabase 배포를 완료하지 못했습니다.');
  process.exitCode = 1;
}
