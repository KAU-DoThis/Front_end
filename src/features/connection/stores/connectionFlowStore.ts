import { create } from 'zustand';

import type { Institution } from '@/features/connection/types/connection';

/** 연결하지 못한 기관. message는 기관이 보낸 마지막 거절 사유 (없으면 null) */
export interface LinkFailure {
    institution: Institution;
    message: string | null;
}

/**
 * 기관 고르기(00-4) → 기관 로그인(00-4a)을 오가며 쓰는 값. 메모리에만 두고 저장하지 않는다.
 * 비밀번호는 여기에 두지 않는다. 생년월일만 다음 기관 칸을 미리 채우려고 둔다.
 */
interface ConnectionFlowState {
    /** 이번에 로그인할 기관 (고른 순서) */
    queue: Institution[];
    /** 지금 로그인 중인 기관 순서 */
    index: number;
    /** 지금까지 연결된 기관 코드 (여러 번 시도해도 쌓인다) */
    connectedCodes: string[];
    /** 이번 시도에서 연결하지 못한 기관 */
    failures: LinkFailure[];
    birthDate: string;
    start: (queue: Institution[]) => void;
    /** 지금 기관의 결과를 남기고 다음 기관으로 */
    recordResult: (
        result: { connected: true } | { connected: false; message: string | null },
    ) => void;
    setBirthDate: (birthDate: string) => void;
    /** 고른 기관이 바뀌면 지난 실패 안내를 지운다. */
    clearFailures: () => void;
    reset: () => void;
}

const INITIAL_STATE = {
    queue: [],
    index: 0,
    connectedCodes: [],
    failures: [],
    birthDate: '',
};

export const useConnectionFlowStore = create<ConnectionFlowState>((set) => ({
    ...INITIAL_STATE,

    start(queue) {
        set({ queue, index: 0, failures: [] });
    },

    recordResult(result) {
        set((state) => {
            const institution = state.queue[state.index];
            if (!institution) return state;
            return {
                index: state.index + 1,
                connectedCodes: result.connected
                    ? [...new Set([...state.connectedCodes, institution.code])]
                    : state.connectedCodes,
                failures: result.connected
                    ? state.failures
                    : [...state.failures, { institution, message: result.message }],
            };
        });
    },

    setBirthDate(birthDate) {
        set({ birthDate });
    },

    clearFailures() {
        set({ failures: [] });
    },

    reset() {
        set(INITIAL_STATE);
    },
}));
