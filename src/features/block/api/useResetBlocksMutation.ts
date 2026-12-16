import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/features/auth/stores/authStore';

import { resetBlocks } from './blockApi';

/** 블록 구성 초기화. 블록·거래·리포트 등 받아 둔 데이터가 모두 옛것이 되므로 캐시를 비우고 블록 구성(04)으로 보낸다. */
export function useResetBlocksMutation() {
    const queryClient = useQueryClient();
    const restartBlockSetup = useAuthStore((state) => state.restartBlockSetup);

    return useMutation({
        mutationFn: resetBlocks,
        onSuccess: () => {
            restartBlockSetup();
            queryClient.removeQueries();
        },
    });
}
