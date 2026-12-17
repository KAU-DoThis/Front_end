import { BLOCK_HOME_MOCK } from '@/features/block/api/blockHomeMock';
import { ApiError } from '@/shared/types/api';

import {
    DUTCH_PAY_TAG,
    type ContextAnswerResult,
    type ContextQuestion,
    type CreateQuickInputRequest,
    type QuickInputPreview,
    type TransactionBlock,
    type TransactionDay,
    type TransactionFilterOptions,
    type TransactionItem,
    type TransactionListPage,
    type TransactionListParams,
} from '@/features/transaction/types/transaction';

/**
 * 거래 목록 목업 (시안 09 · 09-1 · 09-2 숫자 그대로)
 * 목업은 서버 대신 필터·합계를 계산한다. 유지·삭제·질문 답변을 하면 값이 바뀐다.
 * 거래 목록·빠른 입력은 목업 모드(USE_MOCK)에서만 쓴다. 맥락 질문은 서버에 없어 서버 모드에서도 이 목업을 쓴다.
 */

/** 목업에서 '이번 달'로 보는 달과 오늘 */
const MOCK_MONTH = '2026-10';
const MOCK_TODAY = '2026-10-14';
/** 한 번에 보내는 날 수 (이전 거래 더 보기 확인용) */
const DAYS_PER_PAGE = 4;

const LIVING: TransactionBlock = { blockId: 1, name: '생활비', color: 'i', status: 'CAUTION' };

const FILTER_OPTIONS: TransactionFilterOptions = {
    // 홈 목업(blockHomeMock)과 같은 블록·계좌 id를 쓴다.
    blocks: [
        LIVING,
        { blockId: 2, name: '저축', color: 'j', status: 'SAFE' },
        { blockId: 3, name: '여행', color: 'o', status: 'CAUTION' },
        { blockId: 4, name: '월세', color: 'l', status: 'SAFE' },
        { blockId: 5, name: '저금통', color: 't', status: 'SAFE' },
    ],
    accounts: [
        { linkedAccountId: 1, institutionName: 'KB국민', label: 'KB국민 ••1234' },
        { linkedAccountId: 2, institutionName: '카카오뱅크', label: '카카오뱅크 ••5678' },
        { linkedAccountId: 3, institutionName: 'KB국민카드', label: 'KB국민카드 ••4321' },
    ],
};

/** 목업 안에서만 쓰는 값(어느 계좌 거래인지)을 더한 거래 */
type MockTransaction = TransactionItem & { linkedAccountId: number | null };

const base = {
    direction: 'OUT',
    isCategoryGuess: false,
    paymentMethod: 'CARD',
    isQuickInput: false,
    contextTag: null,
    status: 'CONFIRMED',
    review: null,
    block: LIVING,
    isExcluded: false,
    // 계좌 이름은 목록을 보낼 때 linkedAccountId로 채운다.
    accountName: null,
    dutchPayId: null,
    dutchPayMyShare: null,
} as const;

const createTransactions = (): MockTransaction[] => [
    {
        ...base,
        transactionId: 101,
        occurredAt: '2026-10-14T12:41:00',
        amount: 12_300,
        merchantOrPayee: 'GS25 홍대점',
        categoryName: '편의점',
        isQuickInput: true,
        status: 'PENDING',
        linkedAccountId: null,
    },
    {
        ...base,
        transactionId: 102,
        occurredAt: '2026-10-14T09:10:00',
        amount: 3_000,
        merchantOrPayee: '붕어빵',
        categoryName: null,
        paymentMethod: 'CASH',
        isQuickInput: true,
        linkedAccountId: null,
    },
    {
        ...base,
        transactionId: 103,
        occurredAt: '2026-10-13T19:22:00',
        amount: 38_000,
        merchantOrPayee: '네이버페이',
        categoryName: '생필품',
        isCategoryGuess: true,
        status: 'NEEDS_REVIEW',
        review: { type: 'CATEGORY_QUESTION', questionId: 1 },
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 104,
        occurredAt: '2026-10-13T23:04:00',
        amount: 23_000,
        merchantOrPayee: '배달의민족',
        categoryName: '배달/외식',
        contextTag: '야근',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 105,
        occurredAt: '2026-10-13T15:20:00',
        amount: 5_900,
        merchantOrPayee: '스타벅스 합정점',
        categoryName: '카페/간식',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 106,
        occurredAt: '2026-10-12T21:08:00',
        amount: 42_000,
        merchantOrPayee: '쿠팡',
        categoryName: '생활/생필품',
        isCategoryGuess: true,
        status: 'NEEDS_REVIEW',
        review: { type: 'CATEGORY_QUESTION', questionId: 3 },
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 107,
        occurredAt: '2026-10-12T12:15:00',
        amount: 7_000,
        merchantOrPayee: '김밥천국 홍대점',
        categoryName: '식비',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 108,
        occurredAt: '2026-10-10T16:40:00',
        amount: 26_000,
        merchantOrPayee: '올리브영 합정점',
        categoryName: '생활/생필품',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 109,
        occurredAt: '2026-10-10T11:02:00',
        amount: 4_800,
        merchantOrPayee: 'CU 합정역점',
        categoryName: '편의점',
        isQuickInput: true,
        status: 'NEEDS_REVIEW',
        review: {
            type: 'UNMATCHED_MANUAL',
            message: '직접 넣은 거래가 이틀째 카드 내역에 없어요. 실제로 결제한 게 맞나요?',
            canDelete: true,
        },
        linkedAccountId: null,
    },
    // 더치페이 예시 (시안 ③-1): 고깃집을 대표 결제하고 카카오페이 정산 + 계좌 송금으로 받았다.
    {
        ...base,
        transactionId: 119,
        occurredAt: '2026-10-11T19:40:00',
        amount: 100_000,
        merchantOrPayee: '강남 고깃집',
        categoryName: '식비',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 120,
        occurredAt: '2026-10-11T22:05:00',
        amount: 60_000,
        direction: 'IN',
        merchantOrPayee: '카카오페이',
        categoryName: null,
        block: null,
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 121,
        occurredAt: '2026-10-11T22:31:00',
        amount: 20_000,
        direction: 'IN',
        merchantOrPayee: '송승현',
        categoryName: null,
        block: null,
        linkedAccountId: 1,
    },
    // 10월 초 거래. 더치페이 예시(10/11)를 빼면 목록 합계가 시안의 쓴 돈(588,000원)과 같다.
    {
        ...base,
        transactionId: 110,
        occurredAt: '2026-10-09T18:30:00',
        amount: 64_000,
        merchantOrPayee: '이마트 마포점',
        categoryName: '생활/생필품',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 111,
        occurredAt: '2026-10-08T08:12:00',
        amount: 50_000,
        merchantOrPayee: '티머니 충전',
        categoryName: '교통',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 112,
        occurredAt: '2026-10-07T20:45:00',
        amount: 28_000,
        merchantOrPayee: '배달의민족',
        categoryName: '배달/외식',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 113,
        occurredAt: '2026-10-06T19:10:00',
        amount: 32_000,
        merchantOrPayee: 'CGV 홍대',
        categoryName: '문화/여가',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 114,
        occurredAt: '2026-10-05T14:20:00',
        amount: 12_000,
        merchantOrPayee: '다이소 합정점',
        categoryName: '생활/생필품',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 115,
        occurredAt: '2026-10-04T10:05:00',
        amount: 6_500,
        merchantOrPayee: '스타벅스 합정점',
        categoryName: '카페/간식',
        linkedAccountId: 1,
    },
    {
        ...base,
        transactionId: 116,
        occurredAt: '2026-10-03T16:40:00',
        amount: 89_000,
        merchantOrPayee: '무신사',
        categoryName: '쇼핑',
        linkedAccountId: 3,
    },
    {
        ...base,
        transactionId: 117,
        occurredAt: '2026-10-02T09:00:00',
        amount: 55_000,
        merchantOrPayee: 'SKT 통신요금',
        categoryName: '통신',
        linkedAccountId: 2,
    },
    {
        ...base,
        transactionId: 118,
        occurredAt: '2026-10-01T09:00:00',
        amount: 89_500,
        merchantOrPayee: '관리비',
        categoryName: '주거',
        linkedAccountId: 2,
    },
];

const ALLOCATIONS: Record<string, TransactionDay['allocation']> = {
    '2026-10-01': { title: '10월 블록 배분', blockCount: 5 },
};

/** 받침이 있으면 '으로', 없거나 ㄹ이면 '로' (서버 답변 결과 문장과 같다) */
const withRo = (word: string) => {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    const final = code % 28;
    return code >= 0 && code < 11_172 && final !== 0 && final !== 8 ? `${word}으로` : `${word}로`;
};

/**
 * 답하지 않은 맥락 질문 (서버처럼 최근 거래 순). 1번은 알림함 질문 알림(refId 1)과 이어진다.
 * 문장(text · meta)은 서버가 만드는 모양 그대로 적어 둔다. (MOCK_TODAY 10월 14일 기준)
 */
const createPendingQuestions = (): ContextQuestion[] => [
    {
        questionId: 1,
        transactionId: 103,
        type: 'UNKNOWN_ITEM',
        status: 'SENT',
        text: '어제 결제한 네이버페이 38,000원, 무엇을 샀어요?',
        meta: '10월 13일 화 19:22 · KB국민 ••34',
        options: [
            { tag: 'LIVING', label: '생활/생필품' },
            { tag: 'FOOD', label: '식비' },
            { tag: 'SHOPPING', label: '쇼핑' },
            { tag: DUTCH_PAY_TAG, label: '나눠서 냄 (더치페이)' },
        ],
        allowFreeText: false,
        freeTextNotice: '적은 내용은 분류에만 쓰고 저장하지 않아요',
    },
    {
        questionId: 3,
        transactionId: 106,
        type: 'LOW_CONFIDENCE',
        status: 'PENDING',
        text: '10월 12일에 결제한 쿠팡 42,000원, 어떤 지출이었어요?',
        meta: '10월 12일 월 21:08 · KB국민 ••34',
        options: [
            { tag: 'LIVING', label: '생활/생필품' },
            { tag: 'SHOPPING', label: '쇼핑' },
            { tag: 'FOOD', label: '식비' },
        ],
        allowFreeText: false,
        freeTextNotice: '적은 내용은 분류에만 쓰고 저장하지 않아요',
    },
];

/** 같은 답을 전에도 한 질문 (서버는 같은 가맹점 · 시간대 답이 두 번째일 때 규칙 저장을 권한다) */
const RULE_SUGGESTED = { questionId: 1, tag: 'LIVING' };

/** 목업 더치페이. 고친 내 몫이 없으면(null) 결제 합 - 받은 돈으로 계산한다. */
interface MockDutchPay {
    dutchPayId: number;
    paymentIds: number[];
    receivedIds: number[];
    editedMyShare: number | null;
}

let transactions = createTransactions();
let dutchPays: MockDutchPay[] = [];
let nextDutchPayId = 1;

const amountOf = (ids: number[]) =>
    transactions
        .filter(({ transactionId }) => ids.includes(transactionId))
        .reduce((sum, { amount }) => sum + amount, 0);

/** 더치페이의 내 몫 합 (서버와 같이 결제 합 - 받은 돈, 0원 밑으로 안 감) */
const myShareOf = (dutchPay: MockDutchPay) =>
    dutchPay.editedMyShare ??
    Math.max(0, amountOf(dutchPay.paymentIds) - amountOf(dutchPay.receivedIds));

/** 더치페이 결제의 내 몫 (내 몫 합을 결제 금액 비율로 나눈다). 더치페이 결제가 아니면 null */
const myShareOfPayment = (item: MockTransaction) => {
    const dutchPay = dutchPays.find(({ paymentIds }) => paymentIds.includes(item.transactionId));
    if (!dutchPay) {
        return null;
    }
    const paidTotal = amountOf(dutchPay.paymentIds);
    return paidTotal > 0 ? Math.round((item.amount * myShareOf(dutchPay)) / paidTotal) : 0;
};

/**
 * 쓴 돈(상단·날짜별): 더치페이 결제는 내 몫만 센다. 들어온 돈: 더치페이로 받은 돈은 뺀다. (서버와 같다)
 * 거래 하나하나의 금액은 그대로 둔다.
 */
const spentOf = (item: MockTransaction) => myShareOfPayment(item) ?? item.amount;

const sumSpent = (items: MockTransaction[]) =>
    items
        .filter(({ direction }) => direction === 'OUT')
        .reduce((sum, item) => sum + spentOf(item), 0);

const sumIncome = (items: MockTransaction[]) =>
    items
        .filter(({ direction, dutchPayId }) => direction === 'IN' && dutchPayId === null)
        .reduce((sum, { amount }) => sum + amount, 0);

const accountNameOf = (linkedAccountId: number | null) =>
    FILTER_OPTIONS.accounts.find((account) => account.linkedAccountId === linkedAccountId)
        ?.institutionName ?? null;

/** 목업 안에서만 쓰는 값(linkedAccountId)을 빼고 계좌 이름을 채워 보낸다. */
const toItem = (mock: MockTransaction): TransactionItem => {
    const { linkedAccountId, ...item } = mock;
    return {
        ...item,
        accountName: accountNameOf(linkedAccountId),
        dutchPayMyShare: myShareOfPayment(mock),
    };
};
let pendingQuestions = createPendingQuestions();
/** 답한 질문의 답 (규칙 저장에서 더치페이 답을 막는다) */
const answeredTags = new Map<number, string>();

const findTransaction = (transactionId: number) => {
    const target = transactions.find((item) => item.transactionId === transactionId);
    if (!target) {
        throw new ApiError('TRANSACTION_404', '거래를 찾을 수 없어요.', 404);
    }
    return target;
};

const lastDayOfMonth = (month: string) => {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
};

export function getTransactionListMock(
    params: TransactionListParams,
    page: number,
): TransactionListPage {
    const month = params.month ?? MOCK_MONTH;
    const isCurrentMonth = month === MOCK_MONTH;
    // 빠른 입력은 지난달 날짜로도 넣을 수 있으니 거래 날짜로 고른다.
    const inMonth = transactions.filter((item) => item.occurredAt.startsWith(month));

    // 계좌·블록은 합계까지 바꾸고, 상태 칩은 목록만 거른다.
    const scoped = inMonth.filter(
        (item) =>
            (params.accountId === null || item.linkedAccountId === params.accountId) &&
            (params.blockId === null || item.block?.blockId === params.blockId),
    );
    const listed = scoped.filter(
        (item) => params.status === 'ALL' || item.status === params.status,
    );

    const isScoped = params.accountId !== null || params.blockId !== null;
    // 목록에 있는 거래로만 계산해 유지·삭제·빠른 입력이 합계에 그대로 반영된다.
    const spentAmount = sumSpent(scoped);

    // 날짜별로 묶는다. 블록 배분은 상태·계좌 필터가 없을 때만 보여준다.
    const byDate = new Map<string, MockTransaction[]>();
    listed
        .slice()
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .forEach((item) => {
            const date = item.occurredAt.slice(0, 10);
            byDate.set(date, [...(byDate.get(date) ?? []), item]);
        });
    const showAllocation = isCurrentMonth && params.status === 'ALL' && !isScoped;
    if (showAllocation) {
        Object.keys(ALLOCATIONS).forEach((date) => {
            if (!byDate.has(date)) byDate.set(date, []);
        });
    }

    const allDays: TransactionDay[] = [...byDate.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, items]) => ({
            date,
            dayTotal: sumSpent(items),
            transactions: items.map(toItem),
            allocation: showAllocation ? (ALLOCATIONS[date] ?? null) : null,
        }));

    const start = page * DAYS_PER_PAGE;
    const end = start + DAYS_PER_PAGE;

    return {
        period: {
            month,
            startDate: `${month}-01`,
            endDate: isCurrentMonth ? MOCK_TODAY : `${month}-${lastDayOfMonth(month)}`,
            today: MOCK_TODAY,
            isCurrentMonth,
        },
        summary: {
            spentAmount,
            pendingCount: scoped.filter(({ status }) => status === 'PENDING').length,
            incomeAmount: sumIncome(scoped),
            nextExpectedIncome: isCurrentMonth
                ? { label: '월급', expectedDate: '2026-10-25' }
                : null,
        },
        counts: {
            needsReview: scoped.filter(({ status }) => status === 'NEEDS_REVIEW').length,
            pending: scoped.filter(({ status }) => status === 'PENDING').length,
        },
        agentQuestion:
            isCurrentMonth && pendingQuestions[0]
                ? {
                      questionId: pendingQuestions[0].questionId,
                      text: pendingQuestions[0].text,
                      subText: '답해주면 소비 분석이 정확해져요',
                  }
                : null,
        filterOptions: FILTER_OPTIONS,
        days: allDays.slice(start, end),
        hasNext: end < allDays.length,
    };
}

/** 답하지 않은 질문 목록 (GET /context-questions?status=PENDING) */
export function getPendingQuestionsMock() {
    return { questions: pendingQuestions };
}

/** 질문에 답한다. 더치페이 답은 분류를 바꾸지 않고, 나머지는 고른 분류로 확정한다. (서버와 같다) */
export function answerQuestionMock(questionId: number, tag: string): ContextAnswerResult {
    const question = pendingQuestions.find((each) => each.questionId === questionId);
    if (!question) {
        throw new ApiError('CONTEXT_QUESTION_CLOSED', '이미 답했거나 닫힌 질문입니다.', 409);
    }
    const option = question.options.find((each) => each.tag === tag);
    if (!option) {
        throw new ApiError('CONTEXT_QUESTION_INVALID_OPTION', '선택지에 없는 답입니다.', 400);
    }
    const target = findTransaction(question.transactionId);
    const isDutchPay = tag === DUTCH_PAY_TAG;
    if (!isDutchPay) {
        target.categoryName = option.label;
        target.isCategoryGuess = false;
        target.status = 'CONFIRMED';
    }
    target.review = null;
    pendingQuestions = pendingQuestions.filter((each) => each !== question);
    answeredTags.set(questionId, tag);

    const isRuleSuggested = RULE_SUGGESTED.questionId === questionId && RULE_SUGGESTED.tag === tag;
    return {
        questionId,
        tag,
        resultText: isDutchPay
            ? '받은 돈과 함께 더치페이로 묶으면 내 몫만 쓴 돈으로 셀게요'
            : `${withRo(option.label)} 바꾸고 생활비 블록에 그대로 둬요`,
        transaction: toItem(target),
        suggestRule: isRuleSuggested
            ? {
                  message: `지난번에도 이 시간대 ${target.merchantOrPayee}를 ${withRo(option.label)} 답했어요. 다음부터 묻지 않고 자동으로 적용할까요?`,
              }
            : null,
    };
}

/** 규칙 저장 (POST /context-rules). 더치페이 답은 매번 달라 규칙으로 만들 수 없다. */
export function createContextRuleMock(questionId: number) {
    const tag = answeredTags.get(questionId);
    if (tag === undefined) {
        throw new ApiError(
            'CONTEXT_RULE_NOT_ANSWERED',
            '답한 질문으로만 규칙을 만들 수 있습니다.',
            409,
        );
    }
    if (tag === DUTCH_PAY_TAG) {
        throw new ApiError(
            'CONTEXT_RULE_DUTCH_PAY',
            '더치페이 답은 매번 달라서 규칙으로 만들 수 없습니다.',
            400,
        );
    }
    return null;
}

/** 직접 넣은 거래를 그대로 둔다. */
export function keepTransactionMock(transactionId: number) {
    const target = findTransaction(transactionId);
    target.status = 'CONFIRMED';
    target.review = null;
    return null;
}

export function deleteTransactionMock(transactionId: number) {
    findTransaction(transactionId);
    transactions = transactions.filter((item) => item.transactionId !== transactionId);
    return null;
}

/** 빠른 입력 목업: 낱말로 분류를 짐작한다. (실제로는 서버가 나눈다) */
const QUICK_INPUT_CATEGORIES: [RegExp, string][] = [
    [/붕어빵|커피|카페|간식|빵/, '카페/간식'],
    [/점심|저녁|아침|밥|식당|김밥/, '식비'],
    [/택시|버스|지하철|교통/, '교통'],
    [/약국|병원/, '의료'],
    [/편의점/, '편의점'],
];

const QUICK_INPUT_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** MOCK_TODAY에서 days일 전 (yyyy-MM-dd) */
const daysBeforeToday = (days: number) => {
    const [year, month, day] = MOCK_TODAY.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
};

/**
 * '붕어빵 3000', '어제 택시 12000', '월요일 약국 6500'을 나눈다.
 * 숫자는 금액, 오늘·어제·○요일은 날짜, 나머지는 내용으로 본다.
 */
export function previewQuickInputMock(text: string): QuickInputPreview {
    let amount: number | null = null;
    let date = MOCK_TODAY;
    const words: string[] = [];

    text.trim()
        .split(/\s+/)
        .forEach((word) => {
            const amountMatch = /^(\d[\d,]*)원?$/.exec(word);
            const weekdayMatch = /^([일월화수목금토])요일$/.exec(word);
            if (amountMatch) {
                amount = Number(amountMatch[1].replace(/,/g, ''));
            } else if (word === '어제') {
                date = daysBeforeToday(1);
            } else if (word === '오늘') {
                date = MOCK_TODAY;
            } else if (weekdayMatch) {
                // 지난 ○요일 (오늘이 그 요일이면 오늘)
                const todayWeekday = new Date(`${MOCK_TODAY}T00:00:00Z`).getUTCDay();
                const target = QUICK_INPUT_WEEKDAYS.indexOf(weekdayMatch[1]);
                date = daysBeforeToday((todayWeekday - target + 7) % 7);
            } else if (word !== '') {
                words.push(word);
            }
        });

    const memo = words.join(' ') || null;
    const categoryName =
        QUICK_INPUT_CATEGORIES.find(([pattern]) => memo && pattern.test(memo))?.[1] ??
        (memo ? '기타' : null);

    return {
        amount,
        memo,
        date,
        today: MOCK_TODAY,
        categoryName,
        // 목업은 분류 이름만 쓴다. (서버 저장에만 ID가 필요하다)
        categoryId: null,
        block: { ...LIVING, isDefault: true },
        isServerBlock: true,
        blockOptions: FILTER_OPTIONS.blocks.map((block) => ({
            ...block,
            isDefault: block.blockId === LIVING.blockId,
        })),
    };
}

/** 빠른 입력 저장: 현금 지출이라 바로 확정된다. */
export function createQuickInputMock({
    amount,
    memo,
    date,
    categoryName,
    blockId,
}: CreateQuickInputRequest) {
    const block = FILTER_OPTIONS.blocks.find((item) => item.blockId === blockId) ?? LIVING;
    const transactionId = Math.max(0, ...transactions.map((item) => item.transactionId)) + 1;
    transactions = [
        ...transactions,
        {
            ...base,
            transactionId,
            occurredAt: `${date}T12:00:00`,
            amount,
            merchantOrPayee: memo,
            categoryName,
            paymentMethod: 'CASH',
            isQuickInput: true,
            block,
            linkedAccountId: null,
        },
    ];
    spendFromMockBlock(block.blockId, amount);
    return null;
}

/** 블록별 반올림 전 물 높이 (빠른 입력을 여러 번 해도 오차가 쌓이지 않게) */
const exactFillRate = new Map<number, number>();

/**
 * 빠른 입력한 금액만큼 홈·상세 블록 목업 잔액을 줄인다. (서버는 저장할 때 블록 잔액에서 뺀다)
 * 물 높이는 잔액이 준 비율만큼 낮춘다.
 */
function spendFromMockBlock(blockId: number, amount: number) {
    const homeBlock = BLOCK_HOME_MOCK.blocks.find((item) => item.blockId === blockId);
    if (!homeBlock) return;
    const before = homeBlock.balance;
    homeBlock.balance = Math.max(0, before - amount);
    // 반올림한 값으로 계속 곱하면 오차가 쌓여서, 반올림 전 물 높이를 따로 들고 계산한다.
    const exact = exactFillRate.get(blockId) ?? homeBlock.fillRate;
    const next = before > 0 ? (exact * homeBlock.balance) / before : 0;
    exactFillRate.set(blockId, next);
    homeBlock.fillRate = Math.round(next);
    const { todayGuide } = BLOCK_HOME_MOCK;
    if (homeBlock.isDefault && todayGuide) {
        todayGuide.balance = homeBlock.balance;
    }
}

// 더치페이 목업 (dutchPayMock에서 부른다). 거래 목록 목업과 같은 거래를 쓰므로 여기서 상태를 같이 둔다.

/** 목업 거래 (없는 ID는 빠진다) */
export function getMockTransactionItems(ids: number[]): TransactionItem[] {
    return ids.flatMap((id) => {
        const target = transactions.find(({ transactionId }) => transactionId === id);
        return target ? [toItem(target)] : [];
    });
}

export function getMockDutchPay(dutchPayId: number) {
    const dutchPay = dutchPays.find((item) => item.dutchPayId === dutchPayId);
    if (!dutchPay) {
        throw new ApiError('DUTCH_PAY_NOT_FOUND', '더치페이를 찾을 수 없습니다.', 404);
    }
    return { ...dutchPay, myShare: myShareOf(dutchPay) };
}

/** 만들기(dutchPayId가 null)·수정. 서버처럼 내 몫이 결제 합보다 크거나 다른 더치페이에 묶인 거래면 막는다. */
export function saveMockDutchPay(
    dutchPayId: number | null,
    paymentIds: number[],
    receivedIds: number[],
    editedMyShare: number | null,
    resetMyShare = false,
) {
    const ids = [...paymentIds, ...receivedIds];
    if (
        ids.some(
            (id) =>
                findTransaction(id).dutchPayId !== null &&
                findTransaction(id).dutchPayId !== dutchPayId,
        )
    ) {
        throw new ApiError(
            'DUTCH_PAY_ALREADY_LINKED',
            '이미 다른 더치페이에 들어간 거래입니다.',
            409,
        );
    }
    if (editedMyShare !== null && editedMyShare > amountOf(paymentIds)) {
        throw new ApiError(
            'DUTCH_PAY_INVALID_MY_SHARE',
            '내 몫은 결제 합보다 클 수 없습니다.',
            400,
        );
    }
    const previous = dutchPayId === null ? null : getMockDutchPay(dutchPayId);
    const id = dutchPayId ?? nextDutchPayId++;
    if (previous) {
        unlinkMockDutchPay(id);
    }
    // 수정할 때 내 몫을 안 보내면 고쳐 둔 값을 그대로 둔다. 되돌리기면 자동 계산으로 돌아간다. (서버와 같다)
    const saved: MockDutchPay = {
        dutchPayId: id,
        paymentIds,
        receivedIds,
        editedMyShare: resetMyShare ? null : (editedMyShare ?? previous?.editedMyShare ?? null),
    };
    dutchPays = [...dutchPays, saved];
    ids.forEach((transactionId) => {
        findTransaction(transactionId).dutchPayId = id;
    });
    return getMockDutchPay(id);
}

/** 해제: 묶음을 지우고 거래의 더치페이 표시를 뗀다. */
export function unlinkMockDutchPay(dutchPayId: number) {
    getMockDutchPay(dutchPayId);
    dutchPays = dutchPays.filter((item) => item.dutchPayId !== dutchPayId);
    transactions.forEach((item) => {
        if (item.dutchPayId === dutchPayId) {
            item.dutchPayId = null;
        }
    });
    return null;
}
