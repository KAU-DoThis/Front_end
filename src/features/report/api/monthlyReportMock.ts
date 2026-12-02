import type { MonthlyReportResponse } from '@/features/report/types/monthlyReportResponse';

/**
 * 월간 리포트 목업 — 서버 응답(MonthlyReportResponse) 모양. 화면에는 매퍼를 거쳐 들어간다.
 * 목업의 오늘은 소비 분석 목업과 같은 10월 중순이라, 9월이 지난달(기본)이고 10월은 진행 중이다.
 * 9월은 시안 08 숫자 그대로, 나머지 달은 서버처럼 0원 리포트를 준다.
 */
export const MOCK_CURRENT_MONTH = '2026-10';
const LAST_MONTH = '2026-09';

/**
 * 날짜별 누적 지출 곡선 (목업용). 말일 값이 total과 같고, wave만큼 중간이 부풀어 오른다.
 * wave가 1/π보다 작으면 날마다 늘어나는 곡선이 된다.
 */
function makeCumulative(total: number, days: number, wave: number) {
    return Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        if (day === days) {
            return total;
        }
        const ratio = day / days + wave * Math.sin((day / days) * Math.PI);
        return Math.round((total * ratio) / 1_000) * 1_000;
    });
}

/** 1일부터 31일까지. 그 달에 없는 날은 null (서버와 같음) */
function makeDaily(current: number[], previous: number[]) {
    return Array.from({ length: 31 }, (_, index) => ({
        day: index + 1,
        cumulative: current[index] ?? null,
        previousCumulative: previous[index] ?? null,
    }));
}

const SEPTEMBER: MonthlyReportResponse = {
    month: '2026-09',
    period: { from: '2026-09-01', to: '2026-09-30' },
    inProgress: false,
    score: {
        total: 78,
        previousTotal: 72,
        change: 6,
        note: null,
        items: [
            { key: 'SAVING', label: '절약 실천', weight: 15, rate: 89 },
            { key: 'FIXED', label: '고정지출 확보', weight: 30, rate: 100 },
            { key: 'GOAL', label: '목표 달성률', weight: 25, rate: 67 },
            { key: 'PACE', label: '생활비 페이스', weight: 30, rate: 58 },
        ],
    },
    spending: {
        total: 2_140_000,
        previousTotal: 2_230_000,
        changeAmount: -90_000,
        changeRate: -4,
        daily: makeDaily(makeCumulative(2_140_000, 30, 0.02), makeCumulative(2_230_000, 31, 0.05)),
    },
    saving: {
        confirmed: 87_000,
        expected: 98_000,
        allocated: 87_000,
        allocatedBlocks: [
            { blockId: 3, name: '저축', amount: 37_000 },
            { blockId: 1, name: '여행', amount: 50_000 },
        ],
    },
    categoryChanges: [
        { categoryId: 1, name: '배달', previous: 172_000, current: 120_000, change: -52_000 },
        { categoryId: 2, name: '카페', previous: 101_000, current: 66_000, change: -35_000 },
        { categoryId: 3, name: '쇼핑', previous: 88_000, current: 129_000, change: 41_000 },
    ],
    comment: {
        text: '배달과 카페를 줄여서 87,000원을 모았고, 그 돈으로 여행 목표가 제때 끝날 수 있게 됐어요. 대신 쇼핑이 4만 원 늘었어요. 10월엔 쇼핑을 절약 후보로 같이 볼까요?',
        source: 'TEMPLATE',
    },
};

/** 9월 말고는 지출·절약이 없는 달 (진행 중인 이번 달 포함) */
function emptyMonth(month: string): MonthlyReportResponse {
    return {
        month,
        period: { from: `${month}-01`, to: `${month}-28` },
        inProgress: month === MOCK_CURRENT_MONTH,
        score: {
            total: null,
            previousTotal: null,
            change: null,
            note: '이용 기간이 짧아요',
            items: [],
        },
        spending: {
            total: 0,
            previousTotal: 0,
            changeAmount: 0,
            changeRate: null,
            daily: makeDaily(new Array(28).fill(0), new Array(28).fill(0)),
        },
        saving: { confirmed: 0, expected: 0, allocated: 0, allocatedBlocks: [] },
        categoryChanges: [],
        comment: null,
    };
}

/** month가 null이면 지난달 (서버와 같음) */
export function getMonthlyReportMock(month: string | null): MonthlyReportResponse {
    const target = month ?? LAST_MONTH;
    return target === SEPTEMBER.month ? SEPTEMBER : emptyMonth(target);
}
