import type { Status } from '@/shared/components/ui/StatusTag';

import type { BlockColorCode } from '@/features/block/types/homeResponse';

/** 알림 분류 (백엔드 NotificationCategory). ALL은 탭 선택용이라 알림 자체의 분류로는 오지 않는다. */
export type NotificationCategory = 'WARNING' | 'QUESTION' | 'NEWS';

/** 알림함 탭 = 목록 조회의 category 값 */
export type NotificationTab = 'ALL' | NotificationCategory;

/** 알림 종류 (백엔드 NotificationType 13종) */
export type NotificationType =
    | 'CONTEXT_QUESTION'
    | 'DAILY_GUIDE'
    | 'FIXED_SHORTAGE'
    | 'BURN_RATE'
    | 'MONTH_END_SHORTAGE'
    | 'GOAL_BEHIND'
    | 'OVER_ALLOCATED'
    | 'SAVING_CONFIRMED'
    | 'GOAL_ACHIEVED'
    | 'GOAL_EXPIRED'
    | 'REGULAR_INCOME'
    | 'EXTRA_INCOME'
    | 'REPORT';

export interface NotificationItem {
    notificationId: number;
    category: NotificationCategory;
    type: NotificationType;
    /** 긴급 알림 (고정지출 납부 부족) */
    urgent: boolean;
    title: string;
    body: string;
    /** 서버 상태칩 문구. 시안 규칙상 앱은 쓰지 않고 category로 칩을 정한다. */
    badge: string | null;
    /** 블록 알림이면 blockId, CONTEXT_QUESTION이면 questionId, 절약 확정·입금이면 waitingFundId, 없으면 null */
    refId: number | null;
    read: boolean;
    /** 한국 시간 (yyyy-MM-ddTHH:mm:ss, 시간대 없음) */
    createdAt: string;
    /**
     * 블록 알림의 블록 비커 (블록 알림이 아니거나 블록이 지워졌으면 null)
     * TODO: Back_end fix/알림-FE-요청 기준. dev에 머지되기 전엔 오지 않는다.
     */
    block?: NotificationBlock | null;
    /** CONTEXT_QUESTION이면 답할 수 있는 마지막 시각 (한국 시간, 생성 후 7일). 나머지는 null. (block과 같은 TODO) */
    expiresAt?: string | null;
}

export interface NotificationBlock {
    blockId: number;
    /** 서버 블록 색 코드 (대문자). 그릴 때 소문자로 바꾼다. */
    color: BlockColorCode;
    status: Status;
    /** 물 높이 0~100. capacity가 없는 블록은 null */
    fillRate: number | null;
}

/** refId가 blockId인 블록 알림 (BURN_RATE는 13-1 이상 징후 상세로 간다) */
export const BLOCK_NOTIFICATION_TYPES: NotificationType[] = [
    'BURN_RATE',
    'FIXED_SHORTAGE',
    'MONTH_END_SHORTAGE',
    'GOAL_BEHIND',
    'GOAL_ACHIEVED',
    'GOAL_EXPIRED',
];

/** 날짜 묶음. label(오늘 · 이번 주 · 이전)은 서버가 정한 그대로 쓴다. */
export interface NotificationGroup {
    label: string;
    items: NotificationItem[];
}

/** GET /notifications 응답 (백엔드 PR #98 NotificationListResponse) */
export interface NotificationListResponse {
    /** 탭과 관계없이 분류별 읽지 않은 수. ALL은 합계(= 홈 unreadNotificationCount) */
    counts: Partial<Record<NotificationTab, number>>;
    groups: NotificationGroup[];
    /** 이 기간이 지난 알림은 서버가 지운다 */
    retentionDays: number;
    hasNext: boolean;
}
