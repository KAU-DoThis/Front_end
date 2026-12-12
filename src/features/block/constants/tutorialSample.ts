import type { HomeBlock } from '@/features/block/types/block';
import type { BlockHome } from '@/features/block/types/blockHome';

/**
 * 튜토리얼 예시 홈 (시안 ① -2 Tutorial/HomeSample)
 * 계좌 분석이 끝나기 전에 보여주는 예시 데이터라 서버에서 받지 않는다. 실제 계좌와 상관없다.
 */

/** 체험 미션: 여행 → 생활비로 옮긴다. */
export const TUTORIAL_BLOCK_ID = {
    LIVING: 1,
    SAVING: 2,
    TRAVEL: 3,
    RENT: 4,
    EMERGENCY: 5,
} as const;

/** 체험에서 옮겨지는 금액 */
export const TUTORIAL_MOVE_AMOUNT = 50_000;

const BASE_BLOCK = {
    icon: null,
    isDefault: false,
    targetAmount: null,
    startDate: '2026-10-01',
    dueDate: null,
    rule: null,
    createdBy: 'AI',
    categories: [],
    daysUntilPay: null,
} satisfies Partial<HomeBlock>;

const LIVING: HomeBlock = {
    ...BASE_BLOCK,
    blockId: TUTORIAL_BLOCK_ID.LIVING,
    type: 'SPENDING',
    name: '생활비',
    balance: 950_000,
    isDefault: true,
    dueDate: '2026-10-31',
    status: 'CAUTION',
    displayOrder: 0,
    color: 'i',
    fillRate: 63,
};

const TRAVEL: HomeBlock = {
    ...BASE_BLOCK,
    blockId: TUTORIAL_BLOCK_ID.TRAVEL,
    type: 'GOAL',
    name: '여행',
    balance: 320_000,
    targetAmount: 800_000,
    dueDate: '2026-12-31',
    status: 'CAUTION',
    displayOrder: 2,
    color: 'o',
    fillRate: 40,
};

const BLOCKS: HomeBlock[] = [
    LIVING,
    {
        ...BASE_BLOCK,
        blockId: TUTORIAL_BLOCK_ID.SAVING,
        type: 'GOAL',
        name: '저축',
        balance: 2_000_000,
        targetAmount: 3_000_000,
        status: 'SAFE',
        displayOrder: 1,
        color: 'j',
        fillRate: 67,
    },
    TRAVEL,
    {
        ...BASE_BLOCK,
        blockId: TUTORIAL_BLOCK_ID.RENT,
        type: 'FIXED',
        name: '월세',
        balance: 600_000,
        status: 'SAFE',
        displayOrder: 3,
        color: 'l',
        fillRate: 100,
        daysUntilPay: 11,
    },
    {
        ...BASE_BLOCK,
        blockId: TUTORIAL_BLOCK_ID.EMERGENCY,
        type: 'GOAL',
        name: '비상금',
        balance: 500_000,
        targetAmount: 500_000,
        status: 'SAFE',
        displayOrder: 4,
        color: 't',
        fillRate: 100,
    },
];

export const TUTORIAL_HOME_SAMPLE: BlockHome = {
    totalAssets: 4_577_000,
    balanceUpdatedAt: null,
    todayGuide: { available: 52_700, blockName: '생활비', balance: 950_000, remainingDays: 18 },
    accounts: [1, 2].map((linkedAccountId) => ({
        linkedAccountId,
        institutionCode: '',
        institutionName: '',
        type: 'BANK',
        accountName: null,
        accountNumberLast4: null,
        balance: null,
        balanceUpdatedAt: null,
        status: 'ACTIVE',
        monthlySpent: 0,
    })),
    agentMessage: null,
    pendingMoney: [
        {
            waitingFundId: 1,
            source: 'SAVING',
            label: '절약분',
            description: '9월 절약 확정',
            amount: 87_000,
            originalAmount: 87_000,
            createdAt: '2026-10-01T00:00:00',
        },
        {
            waitingFundId: 2,
            source: 'EXTRA_INCOME',
            label: '추가 입금',
            description: '10월 12일 입금',
            amount: 170_000,
            originalAmount: 170_000,
            createdAt: '2026-10-12T00:00:00',
        },
    ],
    nextExpectedIncome: null,
    blocks: BLOCKS,
    unreadNotificationCount: 0,
};

/** 체험에서 물방울을 옮긴 뒤 (Tutorial/HomeSample · 옮긴 후) */
export const TUTORIAL_HOME_SAMPLE_MOVED: BlockHome = {
    ...TUTORIAL_HOME_SAMPLE,
    todayGuide: { available: 55_500, blockName: '생활비', balance: 1_000_000, remainingDays: 18 },
    blocks: BLOCKS.map((block) => {
        if (block.blockId === LIVING.blockId) {
            return { ...block, balance: 1_000_000, status: 'SAFE', fillRate: 66 };
        }
        if (block.blockId === TRAVEL.blockId) {
            return { ...block, balance: 270_000, fillRate: 34 };
        }
        return block;
    }),
};
