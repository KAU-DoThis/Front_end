import type { BlockDetail } from '@/features/block/types/blockDetail';

import { BLOCK_HOME_MOCK } from './blockHomeMock';

/** 홈 목업과 같은 블록을 쓴다. */
function homeBlock(blockId: number) {
    const block = BLOCK_HOME_MOCK.blocks.find((item) => item.blockId === blockId);
    if (!block) {
        throw new Error(`목업에 없는 블록: ${blockId}`);
    }
    return block;
}

/** 하루 사용액(천 원) → 소진 속도 누적 점 (0일째 = 0) */
function toCumulative(dailyThousands: number[]) {
    let amount = 0;
    return [
        { day: 0, amount: 0 },
        ...dailyThousands.map((daily, index) => ({
            day: index + 1,
            amount: (amount += daily * 1000),
        })),
    ];
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 한국 날짜 기준 n일 전 hh:mm (서버처럼 오프셋 없는 한국 시간) — '오늘 12:41', '어제 23:04'처럼 보이게
 * 휴대폰 시간대가 달라도 formatRelativeDateTime(한국 날짜 비교)과 같은 날로 맞도록 한국 시간으로 계산한다.
 */
function daysAgo(days: number, hour: number, minute: number) {
    const date = new Date(Date.now() + KST_OFFSET_MS);
    date.setUTCDate(date.getUTCDate() - days);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(hour)}:${pad(minute)}:00`;
}

/**
 * 블록 상세 목업 (시안 v2 02 · 02-1 · 02-2 값, 저축·저금통은 시안에 없어 임의 값)
 * 소진 속도 차트(시안 02 예상선): 예산 1,500,000 · 오늘(14일째) 550,000 · 17일 큰 지출 · 28일쯤 바닥
 * 지난 기간(9월, 30일)은 초반에 덜 쓰다 중순 이후 몰아 쓴 모양이라, 14일째 기준 이번 달이 12% 더 썼다.
 * 서버처럼 하루 한 점(그날까지 누적)으로 둔다.
 */
export const BLOCK_DETAIL_MOCK: Record<number, BlockDetail> = {
    1: {
        type: 'SPENDING',
        block: homeBlock(1),
        statusReason: '소진 빠름',
        explanation:
            '배달·카페 지출이 지난달 같은 기간보다 9만 원 늘었어요. 이대로면 28일쯤 생활비가 바닥나요.',
        version: 1,
        ruleText: '월 1,500,000원 · 매월 1일 시작',
        actions: [],
        allocatedAmount: 1_500_000,
        monthlyAmount: 1_500_000,
        startDay: 1,
        periodStartDate: '2026-10-01',
        periodEndDate: '2026-10-31',
        remainingDays: 18,
        today: { available: 52_700, spent: 12_300, remaining: 40_400 },
        burnRate: {
            diffPercent: 12,
            paceText: '같은 날 기준 지난달보다 12% 더 씀',
            spentAmount: 550_000,
            plannedAmount: 1_500_000,
            depletionDate: '2026-10-28',
            cashRatio: 12,
            totalDays: 31,
            // 14일째(오늘)까지 550,000
            actual: toCumulative([30, 45, 25, 40, 55, 30, 35, 20, 45, 40, 60, 38, 50, 37]),
            // 9월(30일): 14일째 490,000 → 17일 장보기 175,000 → 28일에 이번 달 예산을 넘는 속도
            previous: toCumulative([
                25, 30, 40, 35, 30, 45, 30, 25, 40, 35, 50, 30, 40, 35, 55, 60, 175, 65, 60, 55, 70,
                60, 65, 55, 60, 65, 55, 60, 60, 60,
            ]),
        },
        recentTransactions: [
            {
                transactionId: 101,
                occurredAt: daysAgo(0, 12, 41),
                amount: 12_300,
                direction: 'OUT',
                merchantOrPayee: 'GS25 홍대점',
                categoryName: '편의점',
                contextTag: null,
            },
            {
                transactionId: 102,
                occurredAt: daysAgo(1, 23, 4),
                amount: 23_000,
                direction: 'OUT',
                merchantOrPayee: '배달의민족',
                categoryName: '식비',
                contextTag: '야근',
            },
            {
                transactionId: 103,
                occurredAt: daysAgo(1, 15, 20),
                amount: 5_900,
                direction: 'OUT',
                merchantOrPayee: '스타벅스 합정점',
                categoryName: '카페',
                contextTag: null,
            },
            {
                transactionId: 104,
                occurredAt: daysAgo(2, 10, 12),
                amount: 42_000,
                direction: 'OUT',
                merchantOrPayee: '쿠팡',
                categoryName: '생필품',
                contextTag: null,
            },
            {
                transactionId: 105,
                occurredAt: daysAgo(2, 12, 30),
                amount: 7_000,
                direction: 'OUT',
                merchantOrPayee: '김밥천국 홍대점',
                categoryName: '식비',
                contextTag: null,
            },
        ],
    },
    2: {
        type: 'GOAL',
        block: homeBlock(2),
        statusReason: null,
        explanation: null,
        version: 1,
        ruleText: '목표 3,000,000 · 매달 300,000',
        actions: [],
        targetAmount: 3_000_000,
        daysLeft: null,
        monthly: { target: 300_000, saved: 300_000, remaining: 0 },
        projection: null,
        inflows: [
            {
                title: '10월 블록 배분',
                note: '월급에서',
                occurredAt: '2026-10-01',
                amount: 300_000,
            },
            {
                title: '9월 블록 배분',
                note: '월급에서',
                occurredAt: '2026-09-01',
                amount: 300_000,
            },
        ],
    },
    3: {
        type: 'GOAL',
        block: homeBlock(3),
        statusReason: '2주 늦어짐',
        explanation:
            '이번 달에 모은 돈이 월 목표보다 80,000원 적어요. 이대로면 1월 중순에 다 모여요. 9월 절약분 50,000원을 넣으면 12월 31일에 맞출 수 있어요.',
        version: 1,
        ruleText: '목표 800,000 · 12월 31일 · 매달 200,000',
        actions: [],
        targetAmount: 800_000,
        daysLeft: 78,
        monthly: { target: 200_000, saved: 120_000, remaining: 80_000 },
        projection: {
            paceText: '목표보다 2주 늦음',
            isLate: true,
            expectedDate: '2027-01-15',
            expectedLabel: '1월 중순',
            startMonth: '2026-08',
            endMonth: '2027-02',
            saved: [
                { date: '2026-08-01', amount: 100_000 },
                { date: '2026-09-01', amount: 200_000 },
                { date: '2026-10-01', amount: 320_000 },
                { date: '2026-10-14', amount: 320_000 },
            ],
        },
        inflows: [
            {
                title: '10월 블록 배분',
                note: '월급에서',
                occurredAt: '2026-10-01',
                amount: 120_000,
            },
            {
                title: '9월 블록 배분',
                note: '월급에서',
                occurredAt: '2026-09-01',
                amount: 100_000,
            },
            {
                title: '여행 블록 만듦',
                note: '첫 배분',
                occurredAt: '2026-08-01',
                amount: 100_000,
            },
        ],
    },
    5: {
        type: 'GOAL',
        block: homeBlock(5),
        statusReason: '목표 달성',
        explanation: null,
        version: 1,
        ruleText: '목표 500,000',
        actions: [],
        targetAmount: 500_000,
        daysLeft: null,
        monthly: { target: null, saved: 0, remaining: 0 },
        projection: null,
        inflows: [
            {
                title: '저금통 블록 만듦',
                note: '첫 배분',
                occurredAt: '2026-06-01',
                amount: 500_000,
            },
        ],
    },
    // 기한(10월 31일)이 지났는데 다 못 모은 목표형 (17-1 확인용, 시안에 없는 블록)
    6: {
        type: 'GOAL',
        block: homeBlock(6),
        statusReason: '기한 지남',
        explanation:
            '목표일이 지났는데 60,000원이 모자라요. 기한을 늘리거나 모은 만큼으로 끝낼 수 있어요.',
        version: 1,
        ruleText: '목표 300,000 · 10월 31일 · 매달 60,000',
        actions: [],
        targetAmount: 300_000,
        daysLeft: 0,
        monthly: { target: 60_000, saved: 0, remaining: 60_000 },
        projection: {
            paceText: '목표보다 4주 늦음',
            isLate: true,
            expectedDate: '2026-11-30',
            expectedLabel: '11월 말',
            startMonth: '2026-07',
            endMonth: '2026-12',
            saved: [
                { date: '2026-07-01', amount: 60_000 },
                { date: '2026-08-01', amount: 120_000 },
                { date: '2026-09-01', amount: 180_000 },
                { date: '2026-10-01', amount: 240_000 },
            ],
        },
        inflows: [
            { title: '10월 블록 배분', note: '월급에서', occurredAt: '2026-10-01', amount: 60_000 },
            { title: '9월 블록 배분', note: '월급에서', occurredAt: '2026-09-01', amount: 60_000 },
            { title: '8월 블록 배분', note: '월급에서', occurredAt: '2026-08-01', amount: 60_000 },
            {
                title: '콘서트 블록 만듦',
                note: '첫 배분',
                occurredAt: '2026-07-01',
                amount: 60_000,
            },
        ],
    },
    4: {
        type: 'FIXED',
        block: homeBlock(4),
        statusReason: '납부 준비 끝',
        explanation: null,
        version: 1,
        ruleText: '매월 25일 · 600,000원',
        actions: [],
        nextPayDate: '2026-10-25',
        payAmount: 600_000,
        shortfall: 0,
        matchRule: {
            payee: '김*수',
            amountText: '600,000원 그대로',
            dateText: '매월 25일 앞뒤 3일',
            accountLabel: '국민 ••34',
        },
        alerts: { shortageBeforePay: true, paymentConfirmed: false },
        onTimeStreak: 6,
        payments: [
            {
                paidAt: '2026-09-25T09:00:00',
                payee: '김*수',
                accountLabel: '국민 ••34',
                amount: 600_000,
            },
            {
                paidAt: '2026-08-25T09:00:00',
                payee: '김*수',
                accountLabel: '국민 ••34',
                amount: 600_000,
            },
            {
                paidAt: '2026-07-25T09:00:00',
                payee: '김*수',
                accountLabel: '국민 ••34',
                amount: 600_000,
            },
            {
                paidAt: '2026-06-25T09:00:00',
                payee: '김*수',
                accountLabel: '국민 ••34',
                amount: 600_000,
            },
        ],
    },
};
