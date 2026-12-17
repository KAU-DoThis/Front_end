import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { BlockSetupRequest } from '@/features/block/types/blockSetup';

import { redoBlockSetup } from './blockApi';

/**
 * 마이 '블록 구성 다시 하기'의 [시작하기]: 지금 블록을 고친 구성으로 바꾼다.
 * 서버가 한 번에 처리해 실패하면 아무것도 바뀌지 않는다.
 */
export function useRedoBlockSetupMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (body: BlockSetupRequest) => redoBlockSetup(body),
        // 블록·거래·리포트가 모두 바뀌었다.
        onSuccess: () => queryClient.invalidateQueries(),
    });
}
