import { useMutation } from '@tanstack/react-query';

import { verifyEmail } from '@/features/auth/api/authApi';

/** 인증번호 확인. 성공하면 가입 화면이 로그인해서 토큰을 받는다. */
export function useVerifyEmailMutation() {
    return useMutation({ mutationFn: verifyEmail });
}
