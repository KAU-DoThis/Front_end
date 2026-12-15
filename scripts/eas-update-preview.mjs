/**
 * 시연용 preview APK에 JS 수정을 EAS Update로 올린다.
 * eas update는 eas.json 빌드 프로필의 env를 읽지 않아서, preview env를 넣어 실행한다.
 * 안 넣으면 로컬 .env 값(목업 모드·로컬 서버)이 번들에 들어간다.
 */
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { env } = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8')).build
    .preview;
const message = execSync('git log -1 --pretty=%s', { encoding: 'utf8' }).trim();

// Windows에서 eas(.cmd)를 실행하려고 셸을 거친다. 메시지는 JSON 따옴표로 감싼다.
const result = spawnSync(
    `eas update --channel preview --environment preview --non-interactive --message ${JSON.stringify(message)}`,
    { stdio: 'inherit', shell: true, env: { ...process.env, ...env } },
);
process.exit(result.status ?? 1);
