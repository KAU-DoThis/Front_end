import { useMutation } from '@tanstack/react-query';

import { getUserSettings, kakaoLogin } from '@/features/auth/api/authApi';
import { loginWithKakaoSdk, logoutKakaoSdk, unlinkKakaoSdk } from '@/features/auth/lib/kakaoSdk';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { AUTH_ERROR_CODE, type LoginResponse } from '@/features/auth/types/auth';
import { USE_MOCK } from '@/lib/mock';
import { ApiError } from '@/shared/types/api';

export interface KakaoLoginResult extends LoginResponse {
    /** 약관 동의를 아직 저장하지 않았는지. true면 로그인 상태로 바꾸지 않고 약관 화면으로 보낸다. */
    needsConsent: boolean;
}

async function loginWithKakao(): Promise<KakaoLoginResult> {
    // 목업 모드에서는 카카오 SDK를 부르지 않는다. (키 해시·서버 없이 화면을 확인할 수 있게)
    const kakaoAccessToken = USE_MOCK ? '' : await loginWithKakaoSdk();
    try {
        const { accessToken, refreshToken, isNewUser } = await kakaoLogin({
            accessToken: kakaoAccessToken,
        });
        // 처음 가입했거나, 지난번에 약관 화면에서 나가 동의를 저장하지 않았으면 동의부터 받는다.
        const needsConsent =
            isNewUser || (await getUserSettings(accessToken)).onboardingStep === 'CONSENT';
        return { accessToken, refreshToken, needsConsent };
    } catch (error) {
        if (!USE_MOCK) {
            if (error instanceof ApiError && error.code === AUTH_ERROR_CODE.KAKAO_EMAIL_REQUIRED) {
                // 로그아웃만 하면 카카오가 지난 동의를 기억해 다음에도 이메일 동의 화면이 안 나온다.
                // 서버는 이 에러일 때 계정을 만들지 않으므로 연결을 끊어, 다시 누르면 동의 화면부터 나오게 한다.
                await unlinkKakaoSdk();
            } else {
                // 카카오 로그인은 됐지만 서버가 거절했으면 SDK 토큰을 남기지 않는다.
                await logoutKakaoSdk();
            }
        }
        throw error;
    }
}

/**
 * 카카오 로그인 (카카오 SDK → POST /auth/kakao).
 * 동의를 마친 회원이면 토큰을 저장해 로그인한 뒤 호출자의 onSuccess가 실행된다.
 * 동의가 필요하면 토큰을 저장하지 않고 돌려주니, 호출자가 약관 화면으로 넘긴다.
 */
export function useKakaoLoginMutation() {
    const saveTokens = useAuthStore((state) => state.login);

    return useMutation({
        mutationFn: loginWithKakao,
        onSuccess: ({ accessToken, refreshToken, needsConsent }) =>
            needsConsent ? undefined : saveTokens(accessToken, refreshToken),
    });
}
