import type { NotificationTab } from '@/features/notification/types/notification';

export const notificationKeys = {
    all: ['notifications'] as const,
    list: (tab: NotificationTab) => [...notificationKeys.all, 'list', tab] as const,
    detail: (notificationId: number) =>
        [...notificationKeys.all, 'detail', notificationId] as const,
};
