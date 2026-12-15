import { useMutation } from '@tanstack/react-query';

import { signUp } from '@/features/auth/api/authApi';

/** 이메일 가입. 성공하면 서버가 인증번호 메일을 보낸다. 토큰은 인증 후 로그인에서 받는다. */
export function useSignUpMutation() {
    return useMutation({ mutationFn: signUp });
}
