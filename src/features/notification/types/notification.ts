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
    /** CONTEXT_QUESTION이면 questionId, SAVING_CONFIRMED이면 waitingFundId, 없으면 null */
    refId: number | null;
    read: boolean;
    /** 한국 시간 (yyyy-MM-ddTHH:mm:ss, 시간대 없음) */
    createdAt: string;
}

/** 날짜 묶음. label(오늘 · 이번 주 · 이전)은 서버가 정한 그대로 쓴다. */
export interface NotificationGroup {
    label: string;
    items: NotificationItem[];
}

/** GET /notifications 응답 (백엔드 PR #98 NotificationListResponse) */
export interface NotificationListResponse {
    /** 탭과 관계없이 분류별 읽지 않은 수 */
    counts: Partial<Record<NotificationCategory, number>>;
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
        /** 바닥난 뒤 기간 끝까지 남는 날 수 */
        shortDays: number;
    } | null;
    /** 안전하려면 오늘부터 하루 이만큼만 */
    safeDaily: number;
    /** 평소보다 많이 쓴 곳. 더 쓴 금액 순, 최대 3개 */
    topIncreases: {
        label: string;
        summary: string;
        /** 평소 일주일보다 더 쓴 금액 */
        extraAmount: number;
    }[];
    actions: BurnRateAction[];
    /** 한국 시간 (yyyy-MM-ddTHH:mm:ss, 시간대 없음) */
    calculatedAt: string;
}
