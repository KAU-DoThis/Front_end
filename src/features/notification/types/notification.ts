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

/** 13-1 상세 화면에서 보여줄 수 있는 버튼 */
export type BurnRateAction = 'FILL_FROM_OTHER' | 'CREATE_SAVING_GOAL';

/**
 * GET /notifications/{notificationId} 응답 (백엔드 PR #98 BurnRateDetailResponse)
 * 지금은 BURN_RATE만 상세가 있고, 볼 때마다 서버가 지금 잔액·거래로 다시 계산한다.
 */
export interface BurnRateDetailResponse {
    notificationId: number;
    type: NotificationType;
    urgent: boolean;
    block: {
        blockId: number;
        name: string;
        balance: number;
        /** 기간 끝까지 남은 일수 (오늘 포함) */
        remainingDays: number;
        /** TODO: Back_end fix/알림-FE-요청 기준. dev에 머지되기 전엔 오지 않는다. (아래 ?도 같음) */
        color?: BlockColorCode;
        status?: Status;
        /** 물 높이 0~100. capacity가 없으면 null */
        fillRate?: number | null;
    };
    /** 서버가 만든 한 줄 요약 (예: 평소보다 17% 빨리 줄고 있어요) */
    headline: string;
    recent7Days: {
        dailyAvg: number;
        /** 직전 4주 하루 평균. 기록이 없으면 null */
        usualDailyAvg: number | null;
        series: {
            /** yyyy-MM-dd */
            date: string;
            amount: number;
            aboveUsual: boolean;
        }[];
    };
    /** 기간 안에 바닥나지 않으면 null */
    depletion: {
        /** 이 속도면 바닥나는 날 (yyyy-MM-dd) */
        date: string;
        /** 모자라는 날 수 = 바닥나는 다음 날부터 기간 마지막 날(블록 dueDate)까지, 마지막 날 포함 */
        shortDays: number;
    } | null;
    /** 안전하려면 오늘부터 하루 이만큼만 */
    safeDaily: number;
    /** 평소보다 많이 쓴 곳. 더 쓴 금액 순, 최대 3개 */
    topIncreases: {
        /** 분류 전 거래 묶음이면 null */
        categoryId?: number | null;
        label: string;
        summary: string;
        /** 평소 일주일보다 더 쓴 금액 */
        extraAmount: number;
    }[];
    /** 초불이 한마디 (많이 더 쓴 곳 + 하루에 써도 되는 돈) */
    advice?: string;
    actions: BurnRateAction[];
    /**
     * CREATE_SAVING_GOAL을 누르면 GET /saving-goals/draft?suggestionId=에 넣는다.
     * 이어 갈 절약 후보가 없으면 null이고 actions에서 CREATE_SAVING_GOAL도 빠진다.
     */
    savingSuggestionId?: number | null;
    /** 한국 시간 (yyyy-MM-ddTHH:mm:ss, 시간대 없음) */
    calculatedAt: string;
}
