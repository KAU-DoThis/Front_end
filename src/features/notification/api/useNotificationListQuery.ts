import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';

import type { NotificationTab } from '@/features/notification/types/notification';

import { getNotifications } from './notificationApi';
import { notificationKeys } from './notificationKeys';

/**
 * 알림함 목록. 끝까지 내리면 다음 쪽(page + 1)을 이어 받는다. 탭을 바꾸는 동안은 이전 목록을 보여준다.
 * 같은 묶음이 두 쪽에 걸칠 수 있어 화면에서는 mergeNotificationGroups로 이어 붙인다.
 */
export function useNotificationListQuery(tab: NotificationTab) {
    return useInfiniteQuery({
        queryKey: notificationKeys.list(tab),
        queryFn: ({ pageParam }) => getNotifications(tab, pageParam),
        initialPageParam: 0,
        getNextPageParam: (lastPage, _allPages, lastPageParam) =>
            lastPage.hasNext ? lastPageParam + 1 : undefined,
        placeholderData: keepPreviousData,
    });
}
