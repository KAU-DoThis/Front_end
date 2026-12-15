import { login, logout } from '@react-native-seoul/kakao-login';

/** 사용자가 카카오 로그인 창을 닫았을 때. 오류 안내 없이 로그인 화면에 머문다. */
export class KakaoLoginCanceledError extends Error {
    constructor() {
        super('카카오 로그인을 취소했어요');
        this.name = 'KakaoLoginCanceledError';
    }
}

/**
 * 카카오 SDK로 로그인하고 카카오 액세스 토큰을 돌려준다.
 * 카카오톡이 있으면 카카오톡으로, 없으면 카카오 계정 웹 로그인으로 진행한다.
 * SDK가 들어가지 않은 예전 빌드에서도 앱이 꺼지지 않도록 모든 오류를 Promise 실패로 넘긴다.
 */
export async function loginWithKakaoSdk(): Promise<string> {
    try {
        const { accessToken } = await login();
        return accessToken;
    } catch (error) {
        // 취소는 카카오 SDK의 ClientError(Cancelled)로 오고, 메시지에 cancel이 들어 있다.
        if (error instanceof Error && /cancel/i.test(error.message)) {
            throw new KakaoLoginCanceledError();
        }
        throw error;
    }
}

/** 카카오 SDK에 남은 토큰을 지운다. 카카오로 로그인하지 않았거나 실패해도 무시한다. */
export async function logoutKakaoSdk() {
    try {
        await logout();
    } catch {
        // 카카오 토큰이 없으면 실패한다. 앱 로그아웃은 그대로 진행한다.
    }
}
