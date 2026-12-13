import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';

import { blockKeys } from '@/features/block/api/blockKeys';

import { markNotificationRead } from './notificationApi';
import { notificationKeys } from './notificationKeys';

/**
 * 읽음 처리 뒤 탭 숫자·안 읽음 점과 홈 종 아이콘 빨간 점을 다시 받는다.
 * 목록만 다시 받는다. 상세는 볼 때마다 서버가 다시 계산해서, 열려 있는 상세까지 다시 부르지 않게 한다.
 * (푸시를 눌렀을 때도 쓴다: 루트 레이아웃은 QueryClientProvider 밖이라 mutation 훅을 못 쓴다.)
 */
export const invalidateAfterRead = (queryClient: QueryClient) =>
    Promise.all([
        queryClient.invalidateQueries({ queryKey: [...notificationKeys.all, 'list'] }),
        queryClient.invalidateQueries({ queryKey: blockKeys.home() }),
    ]);

/** 알림 읽음 처리 */
export function useMarkNotificationReadMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: markNotificationRead,
        onSuccess: () => invalidateAfterRead(queryClient),
    });
}
