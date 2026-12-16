import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/features/auth/stores/authStore';
import type { BlockSetupRequest } from '@/features/block/types/blockSetup';
import { showDialog } from '@/shared/components/ui/Dialog';

import { createSetupBlocks, resetBlocks } from './blockApi';

/** 초기화는 됐는데 새 구성을 만들지 못했을 때 */
class SetupNotCreatedAfterResetError extends Error {}

/**
 * 마이 '블록 구성 다시 하기'의 [시작하기]: 지금 블록을 초기화한 뒤 고친 구성으로 새로 만든다.
 * 초기화가 실패하면 아무것도 바뀌지 않는다. 초기화 뒤 만들기가 실패하면 블록이 없으므로 온보딩 블록 구성(04)으로 보내 다시 확정하게 한다.
 * TODO: 백엔드가 초기화와 확정을 한 번에 하는 API를 주면 그걸로 바꾼다.
 */
export function useRedoBlockSetupMutation() {
    const queryClient = useQueryClient();
    const restartBlockSetup = useAuthStore((state) => state.restartBlockSetup);

    return useMutation({
        mutationFn: async (body: BlockSetupRequest) => {
            await resetBlocks();
            try {
                await createSetupBlocks(body);
            } catch {
                throw new SetupNotCreatedAfterResetError();
            }
        },
        // 블록·거래·리포트가 모두 바뀌었다.
        onSuccess: () => queryClient.invalidateQueries(),
        onError: (error) => {
            if (!(error instanceof SetupNotCreatedAfterResetError)) return;
            restartBlockSetup();
            queryClient.removeQueries();
            showDialog({
                title: '새 블록을 만들지 못했어요',
                message: '지금 블록은 지워졌어요. 블록 구성을 이어서 마쳐 주세요.',
            });
        },
    });
}
