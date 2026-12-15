import { BLOCK_HOME_MOCK } from '@/features/block/api/blockHomeMock';
import type { BlockColorCode } from '@/features/block/types/homeResponse';
import {
    BLOCK_NOTIFICATION_TYPES,
    type BurnRateDetailResponse,
    type NotificationBlock,
    type NotificationGroup,
    type NotificationItem,
    type NotificationListResponse,
    type NotificationTab,
} from '@/features/notification/types/notification';
import { todayInKorea } from '@/lib/date';
import { ApiError } from '@/shared/types/api';

/** 목업 한 쪽 크기. 실제(20)보다 작게 두어 같은 묶음이 두 쪽에 걸치는 경우를 확인한다. */
export const MOCK_PAGE_SIZE = 5;

/** 오늘에서 days일 전 time 시각 (한국 시간, 시간대 없는 서버 형식) */
function daysAgo(days: number, time: string) {
    const date = new Date(`${todayInKorea()}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days);
    return `${date.toISOString().slice(0, 10)}T${time}`;
}

// block은 홈 목업에서 응답을 만들 때 붙인다 (blockOf).
type MockItem = Omit<NotificationItem, 'block'> & { daysAgo: number };

const item = (
    days: number,
    time: string,
    fields: Omit<NotificationItem, 'createdAt' | 'badge' | 'expiresAt' | 'block'>,
): MockItem => ({
    ...fields,
    badge: fields.category === 'WARNING' ? '확인 필요' : null,
    createdAt: daysAgo(days, time),
    // 서버처럼 질문만 답할 수 있는 마지막 시각(생성 후 7일)을 준다.
    expiresAt: fields.type === 'CONTEXT_QUESTION' ? daysAgo(days - 7, time) : null,
    daysAgo: days,
});

/** 시안 13 알림함 내용. 질문 refId 1은 내역 목업의 지금 질문, 배분 refId는 홈 목업의 대기 자금과 맞췄다. */
const MOCK_ITEMS: MockItem[] = [
    item(0, '08:30:00', {
        notificationId: 310,
        category: 'WARNING',
        type: 'FIXED_SHORTAGE',
        urgent: true,
        title: '월세 낼 돈이 150,000원 모자라요',
        body: '16일 납부 전에 다른 블록에서 채워주세요',
        refId: 4,
        read: false,
    }),
    item(0, '09:00:00', {
        notificationId: 309,
        category: 'WARNING',
        type: 'BURN_RATE',
        urgent: false,
        title: '생활비가 평소보다 17% 빨리 줄고 있어요',
        body: '최근 7일 하루 평균 68,000원. 이 속도면 28일쯤 바닥나요',
        refId: 1,
        read: false,
    }),
    item(0, '08:12:00', {
        notificationId: 308,
        category: 'QUESTION',
        type: 'CONTEXT_QUESTION',
        urgent: false,
        title: '네이버페이 38,000원, 무엇을 샀나요?',
        body: '답해주면 소비 분석이 정확해져요',
        refId: 1,
        read: false,
    }),
    item(2, '21:30:00', {
        notificationId: 307,
        category: 'WARNING',
        type: 'GOAL_BEHIND',
        urgent: false,
        title: '여행 목표가 2주쯤 늦어질 것 같아요',
        body: '이번 달 확보 금액이 120,000원 모자라요. 맞출 방법을 골라보세요',
        refId: 3,
        read: true,
    }),
    item(3, '14:05:00', {
        notificationId: 306,
        category: 'NEWS',
        type: 'GOAL_ACHIEVED',
        urgent: false,
        title: '비상금 목표 500,000원을 다 모았어요',
        body: '모은 돈을 어떻게 할지 정해주세요',
        // 지워진 블록 예: 서버는 refId(blockId)를 주지만 block이 null이라 기본 아이콘으로 보인다.
        refId: 99,
        read: true,
    }),
    // 입금 알림 refId는 waitingFundId. 홈 목업 대기 자금 2와 맞췄다.
    item(8, '14:20:00', {
        notificationId: 305,
        category: 'NEWS',
        type: 'EXTRA_INCOME',
        urgent: false,
        title: '120,000원이 들어왔어요',
        body: '정기 입금이 아니라서 추가 입금 블록에 따로 모아뒀어요',
        refId: 2,
        read: true,
    }),
    item(11, '20:40:00', {
        notificationId: 304,
        category: 'QUESTION',
        type: 'CONTEXT_QUESTION',
        urgent: false,
        title: '스타벅스 6,800원, 무엇을 샀나요?',
        body: '답해주면 소비 분석이 정확해져요',
        refId: 2,
        read: true,
    }),
    item(16, '06:00:00', {
        notificationId: 303,
        category: 'NEWS',
        type: 'SAVING_CONFIRMED',
        urgent: false,
        title: '9월 절약 87,000원이 확정됐어요',
        body: '87,000원을 절약분 블록에 모아뒀어요. 나눠 넣어주세요',
        refId: 1,
        read: true,
    }),
    item(16, '09:00:00', {
        notificationId: 302,
        category: 'NEWS',
        type: 'REPORT',
        urgent: false,
        title: '9월 리포트가 나왔어요',
        body: '금융관리 점수 72점, 지난달보다 4점 올랐어요',
        refId: null,
        read: true,
    }),
];

// shortcut: 오늘 · 최근 3일 · 그 전으로 나눈다. 서버는 이번 주 월요일 기준이지만 목업은 요일과 관계없이 세 묶음이 다 보이게 했다.
const labelOf = (days: number) => (days === 0 ? '오늘' : days <= 3 ? '이번 주' : '이전');

/**
 * 블록 알림이면 홈 목업에서 그 블록의 비커 값을 붙인다. (지운 블록·블록 알림이 아니면 null)
 * 응답을 만들 때 찾는다. 홈 목업이 이 파일을 불러서, 모듈을 읽을 때 찾으면 순환 참조로 비어 있다.
 */
function blockOf({
    type,
    refId,
}: Pick<NotificationItem, 'type' | 'refId'>): NotificationBlock | null {
    const block = BLOCK_NOTIFICATION_TYPES.includes(type)
        ? BLOCK_HOME_MOCK.blocks.find((each) => each.blockId === refId)
        : undefined;
    if (!block) return null;
    const { blockId, color, status, fillRate } = block;
    // 서버처럼 대문자 색 코드로 준다.
    return { blockId, color: color.toUpperCase() as BlockColorCode, status, fillRate };
}

/** 서버처럼 분류로 거르고, 한 쪽만 잘라 묶음으로 나눈다. */
export function getNotificationsMock(tab: NotificationTab, page: number): NotificationListResponse {
    const filtered = MOCK_ITEMS.filter((each) => tab === 'ALL' || each.category === tab);
    const slice = filtered.slice(page * MOCK_PAGE_SIZE, (page + 1) * MOCK_PAGE_SIZE);

    const groups: NotificationGroup[] = [];
    slice.forEach(({ daysAgo: days, ...rest }) => {
        const notification = { ...rest, block: blockOf(rest) };
        const label = labelOf(days);
        const last = groups.at(-1);
        if (last?.label === label) last.items.push(notification);
        else groups.push({ label, items: [notification] });
    });

    const counts: Record<NotificationTab, number> = { ALL: 0, WARNING: 0, QUESTION: 0, NEWS: 0 };
    MOCK_ITEMS.forEach((each) => {
        if (each.read) return;
        counts[each.category] += 1;
        counts.ALL += 1;
    });

    return {
        counts,
        groups,
        retentionDays: 30,
        hasNext: filtered.length > (page + 1) * MOCK_PAGE_SIZE,
    };
}

/** 안 읽은 알림 수 (홈 목업의 unreadNotificationCount = 알림함 counts 합) */
export const countUnreadNotificationsMock = () => MOCK_ITEMS.filter((each) => !each.read).length;

export function markNotificationReadMock(notificationId: number) {
    const target = MOCK_ITEMS.find((each) => each.notificationId === notificationId);
    if (target) target.read = true;
}

/** 오늘에서 days일 뒤 날짜 (yyyy-MM-dd). 지난날은 음수로 준다. */
function dayFromToday(days: number) {
    return daysAgo(-days, '').slice(0, 10);
}

/** 7일 금액 (시안 13-1 막대 비율, 합계 ÷ 7 = 68,000원). 58,000원보다 많이 쓴 날이 aboveUsual */
const MOCK_SERIES = [50000, 59000, 91000, 47000, 68000, 80000, 81000];

/** 13-1 소진 속도 상세. 서버처럼 BURN_RATE가 아니면 400을 낸다. */
export function getBurnRateDetailMock(notificationId: number): BurnRateDetailResponse {
    const target = MOCK_ITEMS.find((each) => each.notificationId === notificationId);
    if (!target) {
        throw new ApiError('NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다.', 404);
    }
    if (target.type !== 'BURN_RATE') {
        throw new ApiError('NOTIFICATION_NO_DETAIL', '상세 화면이 없는 알림입니다.', 400);
    }
    const block = blockOf(target);
    if (!block) {
        throw new ApiError('NOTIFICATION_BLOCK_GONE', '블록이 삭제된 알림입니다.', 404);
    }
    const usualDailyAvg = 58000;
    return {
        notificationId,
        type: 'BURN_RATE',
        urgent: false,
        block: {
            ...block,
            name: '생활비',
            balance: 950000,
            remainingDays: 18,
        },
        headline: '평소보다 17% 빨리 줄고 있어요',
        recent7Days: {
            dailyAvg: 68000,
            usualDailyAvg,
            series: MOCK_SERIES.map((amount, index) => ({
                date: dayFromToday(index - (MOCK_SERIES.length - 1)),
                amount,
                aboveUsual: amount > usualDailyAvg,
            })),
        },
        depletion: { date: dayFromToday(14), shortDays: 3 },
        safeDaily: 52700,
        topIncreases: [
            {
                categoryId: 2,
                label: '배달·외식',
                summary: '4건 · 밤 10시 이후 3건',
                extraAmount: 62000,
            },
            { categoryId: 3, label: '카페', summary: '6건', extraAmount: 18000 },
            { categoryId: 7, label: '편의점', summary: '5건', extraAmount: 9000 },
        ],
        advice: '배달·외식에 평소보다 62,000원 더 썼어요. 오늘부터 하루 52,700원 안에서 쓰면 기간 끝까지 버틸 수 있어요.',
        actions: ['FILL_FROM_OTHER', 'CREATE_SAVING_GOAL'],
        // 절약 목업에서 편의점(22)이 많이 더 쓴 곳 중 절약 후보가 있는 첫 번째
        savingSuggestionId: 22,
        calculatedAt: `${todayInKorea()}T09:00:00`,
    };
}
