import { findBlock } from '@/features/block/api/blockMockUtils';
import type {
    FinancialProduct,
    ProductComparison,
    ProductComparisonParams,
} from '@/features/product/types/product';
import { formatAmount } from '@/lib/format';
import { FINLIFE_URL } from './productMapper';

/**
 * 금융상품 비교 목업 (시안 19)
 * 저축 블록(2)은 시안 숫자 그대로(남은 1,000,000원 · 2027년 2월까지 · 매달 62,500원),
 * 다른 블록은 홈 목업 값으로 계산한다. 실제로는 서버가 계산한다.
 * 금융사는 시안의 가상 은행이라 로고가 없어 점선 자리 표시가 보인다.
 */

type MockProduct = Omit<FinancialProduct, 'expectedInterest'>;

const SAVING_PRODUCTS: MockProduct[] = [
    {
        productId: 'garam-goal',
        institutionCode: 'mock-garam',
        institutionName: '가람은행',
        name: '목표달성 적금',
        isPartner: true,
        maxRate: 3.8,
        baseRate: 3.1,
        conditionText: '급여 이체하면 +0.5%p, 자동이체 +0.2%p',
        badge: { text: '가람', color: '#23767A' },
        reachesTarget: null,
    },
    {
        productId: 'narae-free',
        institutionCode: 'mock-narae',
        institutionName: '나래저축은행',
        name: '자유적금',
        isPartner: false,
        maxRate: 3.5,
        baseRate: 3.5,
        conditionText: null,
        badge: { text: '나래', color: '#E08A3C' },
        reachesTarget: null,
    },
    {
        productId: 'daon-26weeks',
        institutionCode: 'mock-daon',
        institutionName: '다온뱅크',
        name: '26주 적금',
        isPartner: false,
        maxRate: 3.2,
        baseRate: 2.8,
        conditionText: '매주 성공하면 +0.4%p',
        badge: { text: '다온', color: '#5B6CE0' },
        reachesTarget: null,
    },
];

const PARKING_PRODUCTS: MockProduct[] = [
    {
        productId: 'daon-parking',
        institutionCode: 'mock-daon',
        institutionName: '다온뱅크',
        name: '매일 이자 파킹통장',
        isPartner: false,
        maxRate: 2.5,
        baseRate: 2.0,
        conditionText: '첫 거래면 +0.5%p',
        badge: { text: '다온', color: '#5B6CE0' },
        reachesTarget: null,
    },
    {
        productId: 'garam-parking',
        institutionCode: 'mock-garam',
        institutionName: '가람은행',
        name: '목표 파킹통장',
        isPartner: true,
        maxRate: 2.3,
        baseRate: 1.8,
        conditionText: '500만 원까지 +0.5%p',
        badge: { text: '가람', color: '#23767A' },
        reachesTarget: null,
    },
    {
        productId: 'narae-parking',
        institutionCode: 'mock-narae',
        institutionName: '나래저축은행',
        name: '세이프 박스',
        isPartner: false,
        maxRate: 2.1,
        baseRate: 2.1,
        conditionText: null,
        badge: { text: '나래', color: '#E08A3C' },
        reachesTarget: null,
    },
];

const SAVING_MONTHS = 12;

/** 100원 단위로 반올림 */
const round100 = (amount: number) => Math.round(amount / 100) * 100;

/** 매달 넣는 적금의 만기 이자 (단리, 세전): 월 납입액 × 금리 × (1+…+n)/12 */
const installmentInterest = (monthly: number, rate: number) =>
    round100((monthly * (rate / 100) * ((SAVING_MONTHS * (SAVING_MONTHS + 1)) / 2)) / 12);

/** 한 번에 넣어 두는 돈의 이자 (단리, 세전) */
const depositInterest = (amount: number, rate: number, months: number) =>
    round100((amount * (rate / 100) * months) / 12);

/** 위쪽 블록 요약 */
function summaryOf(blockId: number) {
    const block = findBlock(blockId);
    // 시안 19 저축 블록 숫자
    if (blockId === 2) {
        return {
            block,
            remaining: 1_000_000,
            periodLabel: '2027년 2월까지',
            monthlyAmount: 62_500,
        };
    }
    const remaining = Math.max(0, (block.targetAmount ?? 0) - block.balance);
    const dueDate = block.dueDate?.slice(0, 10) ?? null;
    const periodLabel = dueDate
        ? `${Number(dueDate.slice(0, 4))}년 ${Number(dueDate.slice(5, 7))}월까지`
        : null;
    const monthlyAmount = remaining > 0 ? (block.rule?.monthly_target ?? null) : null;
    return { block, remaining, periodLabel, monthlyAmount };
}

export function getProductComparisonMock(
    blockId: number,
    { type, sort }: ProductComparisonParams,
): ProductComparison {
    const { block, remaining, periodLabel, monthlyAmount } = summaryOf(blockId);
    const isSaving = type === 'SAVING';

    const products: FinancialProduct[] = (isSaving ? SAVING_PRODUCTS : PARKING_PRODUCTS).map(
        (product) => ({
            ...product,
            expectedInterest: isSaving
                ? monthlyAmount !== null
                    ? installmentInterest(monthlyAmount, product.maxRate)
                    : // 더 넣을 돈이 없으면 모은 돈을 12개월 묶어 두는 기준으로 계산한다.
                      depositInterest(block.balance, product.maxRate, SAVING_MONTHS)
                : depositInterest(block.balance, product.maxRate, 1),
        }),
    );
    products.sort((a, b) =>
        sort === 'RATE' ? b.maxRate - a.maxRate : b.expectedInterest - a.expectedInterest,
    );

    return {
        block,
        amountLabel:
            remaining > 0
                ? `남은 ${formatAmount(remaining)}`
                : `모은 ${formatAmount(block.balance)}`,
        periodLabel,
        monthlyAmount,
        listTitle: isSaving ? `${SAVING_MONTHS}개월 적금` : '파킹통장',
        interestLabel: isSaving ? '이 블록 기준 만기 이자' : '이 블록 기준 한 달 이자',
        products,
        rateBaseDate: '2026-10-14',
        sourceUrl: FINLIFE_URL,
        notice: null,
        unavailableReason: null,
    };
}
