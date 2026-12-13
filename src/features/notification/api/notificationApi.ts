import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';
import type {
    BurnRateDetailResponse,
    NotificationListResponse,
    NotificationTab,
} from '@/features/notification/types/notification';

import {
    getBurnRateDetailMock,
    getNotificationsMock,
    markNotificationReadMock,
} from './notificationMock';

/** 목업 응답 지연 (로딩 상태 확인용) */
const MOCK_DELAY_MS = 300;

/** 한 쪽 알림 수 (서버 기본값 20, 최대 100) */
const PAGE_SIZE = 20;

function mockResponse<T>(create: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                // 목업 값이 바뀌어도 TanStack Query가 알아채도록 매번 복사해서 준다.
                resolve(JSON.parse(JSON.stringify(create() ?? null)) as T);
            } catch (error) {
                reject(error);
            }
        }, MOCK_DELAY_MS);
    });
}

/**
 * 알림함 (13). 최신순, 서버가 오늘 · 이번 주 · 이전으로 묶어 준다.
 * TODO: 백엔드 PR #98이 dev에 머지되면 목업 분기를 지운다.
 */
export const getNotifications = (tab: NotificationTab, page: number) =>
    USE_MOCK
        ? mockResponse(() => getNotificationsMock(tab, page))
        : request<NotificationListResponse>({
              method: 'GET',
              url: '/notifications',
              params: { category: tab, page, size: PAGE_SIZE },
          });

/** 알림 읽음 처리. 이미 읽은 알림이면 서버가 그대로 둔다. */
export const markNotificationRead = (notificationId: number) =>
    USE_MOCK
        ? mockResponse(() => markNotificationReadMock(notificationId))
        : request<null>({ method: 'PATCH', url: `/notifications/${notificationId}/read` });

/**
 * 13-1 이상 징후 상세 (BURN_RATE). FIXED_SHORTAGE는 블록 상세로 보내 부르지 않고, 그 밖은 400(NOTIFICATION_NO_DETAIL),
 * 블록이 지워졌으면 404(NOTIFICATION_BLOCK_GONE). 볼 때마다 서버가 다시 계산한다.
 * TODO: 백엔드 PR #98이 dev에 머지되면 목업 분기를 지운다.
 */
export const getBurnRateDetail = (notificationId: number) =>
    USE_MOCK
        ? mockResponse(() => getBurnRateDetailMock(notificationId))
        : request<BurnRateDetailResponse>({
              method: 'GET',
              url: `/notifications/${notificationId}`,
          });
