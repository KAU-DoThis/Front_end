import { useMutation } from '@tanstack/react-query';

import { getUserSettings, login } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/stores/authStore';
import type { LoginRequest, LoginResponse } from '@/features/auth/types/auth';

export interface EmailLoginResult extends LoginResponse {
    /** 약관 동의를 아직 저장하지 않았는지. true면 로그인 상태로 바꾸지 않고 약관 화면으로 보낸다. */
    needsConsent: boolean;
}

async function loginWithEmail(body: LoginRequest): Promise<EmailLoginResult> {
    const tokens = await login(body);
    // 인증까지 마치고 약관 화면에서 나갔으면 동의부터 받는다. (카카오 로그인과 같다)
    const { onboardingStep } = await getUserSettings(tokens.accessToken);
    return { ...tokens, needsConsent: onboardingStep === 'CONSENT' };
}

/**
 * 이메일 로그인. 동의를 마친 회원이면 토큰을 저장해 로그인한 뒤 호출자의 onSuccess가 실행된다.
 * 동의가 필요하면 토큰을 저장하지 않고 돌려주니, 호출자가 약관 화면으로 넘긴다.
 * 인증 전 계정은 AUTH_EMAIL_NOT_VERIFIED로 실패하고 서버가 새 인증번호를 보낸다.
 */
export function useLoginMutation() {
    const saveTokens = useAuthStore((state) => state.login);

    return useMutation({
        mutationFn: loginWithEmail,
        // 토큰을 저장하고 서버 온보딩 상태까지 받아야 로그인이 끝난다.
        onSuccess: ({ accessToken, refreshToken, needsConsent }) =>
            needsConsent ? undefined : saveTokens(accessToken, refreshToken),
    });
}
