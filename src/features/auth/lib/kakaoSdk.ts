import { login, logout, unlink } from '@react-native-seoul/kakao-login';

/** 사용자가 카카오 로그인을 그만뒀을 때. 오류 안내 없이 로그인 화면에 머문다. */
export class KakaoLoginCanceledError extends Error {
    constructor() {
        super('카카오 로그인을 취소했어요');
        this.name = 'KakaoLoginCanceledError';
    }
}

/**
 * 카카오 SDK의 취소 오류인지.
 * - 로그인 창을 닫으면 ClientError(Cancelled): 메시지에 cancel이 들어 있다.
 * - 동의 화면에서 취소하면 AuthError(AccessDenied): "User denied access"
 */
function isCanceledError(error: unknown) {
    return error instanceof Error && /cancel|access.?denied|denied access/i.test(error.message);
}

/** SDK 정리 작업을 기다리는 최대 시간. 카카오 서버가 늦어도 앱 로그아웃이 멈추지 않게 한다. */
const SDK_CLEANUP_TIMEOUT_MS = 3000;

/**
 * 아직 끝나지 않은 정리 작업(로그아웃·연결 끊기).
 * 시간이 지나 넘어간 뒤 늦게 끝나면 새로 받은 카카오 토큰을 지울 수 있어서, 다음 로그인은 이걸 먼저 기다린다.
 */
let pendingCleanup: Promise<void> = Promise.resolve();

/** 끝나거나 실패하거나 시간이 지나면 넘어간다. */
async function runCleanup(task: () => Promise<unknown>) {
    // SDK가 없는 예전 빌드에서는 동기로 TypeError를 던지므로 Promise 안에서 부른다.
    // 카카오 토큰이 없거나 SDK가 없으면 실패하지만, 앱 쪽 처리는 그대로 진행한다.
    const cleanup = pendingCleanup.then(task).then(
        () => undefined,
        () => undefined,
    );
    pendingCleanup = cleanup;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, SDK_CLEANUP_TIMEOUT_MS);
    });
    await Promise.race([cleanup, timeout]);
    clearTimeout(timer);
}

/**
 * 카카오 SDK로 로그인하고 카카오 액세스 토큰을 돌려준다.
 * 카카오톡이 있으면 카카오톡에 로그인된 계정으로, 없으면 카카오 계정 웹 로그인으로 진행한다.
 * SDK가 들어가지 않은 예전 빌드에서도 앱이 꺼지지 않도록 모든 오류를 Promise 실패로 넘긴다.
 */
export async function loginWithKakaoSdk(): Promise<string> {
    // 지난 로그아웃이 늦게 끝나며 이번에 받을 토큰을 지우지 않게 기다린다.
    await pendingCleanup;
    try {
        const { accessToken } = await login();
        return accessToken;
    } catch (error) {
        if (isCanceledError(error)) {
            throw new KakaoLoginCanceledError();
        }
        throw error;
    }
}

/**
 * 카카오 SDK에 남은 토큰을 지운다. 실패하거나 늦어도 기다리지 않는다.
 * 카카오톡에 로그인된 계정은 바뀌지 않으므로, 다른 계정을 쓰려면 카카오톡에서 계정을 바꿔야 한다.
 */
export function logoutKakaoSdk() {
    return runCleanup(logout);
}

/**
 * 이 앱과 카카오 계정의 연결을 끊는다. 다음 로그인 때 동의 화면이 다시 나온다.
 * 서버에 계정이 만들어지기 전(이메일 미동의로 거절)에만 쓴다.
 */
export function unlinkKakaoSdk() {
    return runCleanup(unlink);
}
