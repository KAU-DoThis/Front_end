import { create } from 'zustand';

import {
    INITIAL_AGREEMENT_STATE,
    type AgreementState,
} from '@/features/auth/components/AgreementList';
import type { LoginResponse } from '@/features/auth/types/auth';

/**
 * 회원가입 단계(입력·이메일 인증 → 약관 동의) 사이에 넘기는 값.
 * 로그인 화면에서 인증 전 계정으로 로그인하면 이메일·비밀번호를 넣어 가입 화면 인증번호 단계로 보낸다.
 * 비밀번호와 토큰을 라우트 파라미터로 넘기지 않으려고 메모리에만 둔다.
 * 약관 화면을 나갔다 다시 들어와도 유지되고, 회원가입 화면이 사라질 때 reset()으로 비운다.
 */
interface SignUpState {
    /** 가입했지만 인증 전인 이메일 (로그인 화면에서 넘어올 때만) */
    email: string;
    password: string;
    agreements: AgreementState;
    /** 가입·인증을 마치고 받은 로그인 토큰. 약관 화면은 이 토큰으로 동의를 저장한 뒤 로그인한다. */
    signedUpTokens: LoginResponse | null;
    setCredentials: (email: string, password: string) => void;
    setAgreements: (agreements: AgreementState) => void;
    setSignedUpTokens: (tokens: LoginResponse) => void;
    reset: () => void;
}

const INITIAL_STATE = {
    email: '',
    password: '',
    agreements: INITIAL_AGREEMENT_STATE,
    signedUpTokens: null,
};

export const useSignUpStore = create<SignUpState>((set) => ({
    ...INITIAL_STATE,

    setCredentials(email, password) {
        set({ email, password });
    },

    setAgreements(agreements) {
        set({ agreements });
    },

    setSignedUpTokens(signedUpTokens) {
        set({ signedUpTokens });
    },

    reset() {
        set(INITIAL_STATE);
    },
}));
