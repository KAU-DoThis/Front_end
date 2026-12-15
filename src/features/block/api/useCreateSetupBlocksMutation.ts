import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authKeys } from '@/features/auth/api/authKeys';

import { createSetupBlocks } from './blockApi';
import { blockKeys } from './blockKeys';

/**
 * 온보딩 블록 구성 확정. 만든 블록이 홈에 바로 보이도록 홈 데이터를 갱신하고,
 * 빠른 입력 안내가 새 확정 시각(blocksConfirmedAt)을 쓰도록 설정도 다시 불러온다.
 */
export function useCreateSetupBlocksMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createSetupBlocks,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: blockKeys.home() });
            queryClient.invalidateQueries({ queryKey: authKeys.settings() });
        },
    });
}
