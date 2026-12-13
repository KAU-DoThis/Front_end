import { useMutation, useQueryClient } from '@tanstack/react-query';

import { blockKeys } from '@/features/block/api/blockKeys';

import { markNotificationRead } from './notificationApi';
import { notificationKeys } from './notificationKeys';

/** 알림 읽음 처리 — 탭 숫자·안 읽음 점과 홈 종 아이콘 빨간 점을 다시 받는다. */
export function useMarkNotificationReadMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: markNotificationRead,
        onSuccess: () =>
            Promise.all([
                queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
                queryClient.invalidateQueries({ queryKey: blockKeys.home() }),
            ]),
    });
}
