import { useMutation } from '@tanstack/react-query';

import { getUserSettings, kakaoLogin } from '@/features/auth/api/authApi';
import { loginWithKakaoSdk, logoutKakaoSdk } from '@/features/auth/lib/kakaoSdk';
import { useAuthStore } from '@/features/auth/stores/authStore';
import type { LoginResponse } from '@/features/auth/types/auth';
import { USE_MOCK } from '@/lib/mock';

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
        // 카카오 로그인은 됐지만 서버가 거절했으면(이메일 미동의 등) 다음에 다른 계정으로 고를 수 있게 비운다.
        if (!USE_MOCK) {
            await logoutKakaoSdk();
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
