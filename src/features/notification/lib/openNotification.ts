import { router } from 'expo-router';

import type { NotificationItem } from '@/features/notification/types/notification';
import { BLOCK_NOTIFICATION_TYPES } from '@/features/notification/types/notification';

/** 알림을 눌렀을 때 열 화면 (시안 13 규칙 '눌렀을 때'). 알림함과 푸시가 같이 쓴다. */
export function openNotification({
    type,
    refId,
    notificationId,
}: Pick<NotificationItem, 'type' | 'refId' | 'notificationId'>) {
    switch (type) {
        case 'CONTEXT_QUESTION':
            if (refId !== null) {
                router.dismissTo({ pathname: '/transactions', params: { questionId: refId } });
            }
            return;
        case 'BURN_RATE':
            router.push({
                pathname: '/notifications/[notificationId]',
                params: { notificationId },
            });
            return;
        case 'SAVING_CONFIRMED':
        case 'REGULAR_INCOME':
        case 'EXTRA_INCOME':
            // 서버는 지금 절약 확정에만 waitingFundId를 준다. 입금은 refId가 생기면 그대로 열린다.
            if (refId !== null) {
                router.push({
                    pathname: '/allocation/[waitingFundId]',
                    params: { waitingFundId: refId },
                });
            }
            return;
        case 'REPORT':
            router.dismissTo('/report');
            return;
        default:
            // 납부 부족 · 월말 부족 · 목표 알림은 refId(blockId)의 블록 상세로 간다.
            // 과배분(OVER_ALLOCATED)·하루 안내(DAILY_GUIDE)는 시안에 열 곳이 없어 읽음 처리만 한다.
            if (BLOCK_NOTIFICATION_TYPES.includes(type) && refId !== null) {
                router.push({ pathname: '/block/[blockId]', params: { blockId: refId } });
            }
            return;
    }
}
