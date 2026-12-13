import type { HomeBlock } from '@/features/block/types/block';
import type {
    FinancialProduct,
    ProductComparison,
    ProductComparisonParams,
} from '@/features/product/types/product';
import type {
    ProductComparisonResponse,
    ProductItemResponse,
} from '@/features/product/types/productResponse';
import { formatAmount } from '@/lib/format';

/** 위쪽 블록 카드 문구: 남은(또는 모은) 금액 · 기한 (목업 summaryOf와 같은 규칙) */
function toBlockSummary(block: HomeBlock) {
    const remaining = Math.max(0, (block.targetAmount ?? 0) - block.balance);
    const dueDate = block.type === 'GOAL' ? block.dueDate : null;
    return {
        amountLabel:
            remaining > 0
                ? `남은 ${formatAmount(remaining)}`
                : `모은 ${formatAmount(block.balance)}`,
        periodLabel: dueDate
            ? `${Number(dueDate.slice(0, 4))}년 ${Number(dueDate.slice(5, 7))}월까지`
            : null,
    };
}

/** 금감원 금융상품 한눈에. 서버 응답이 없을 때(파킹통장 탭)만 쓴다. */
export const FINLIFE_URL = 'https://finlife.fss.or.kr';

function toFinancialProduct(item: ProductItemResponse): FinancialProduct {
    return {
        productId: String(item.productId),
        institutionCode: item.institutionCode,
        institutionName: item.institution,
        name: item.name,
        isPartner: false,
        maxRate: item.maxRate,
        baseRate: item.baseRate,
        conditionText: item.conditions || null,
        expectedInterest: item.interestAfterTax,
        badge: item.badgeText ? { text: item.badgeText, color: item.badgeColor } : null,
        reachesTarget: item.goal?.reachesTarget ?? null,
    };
}

/** 서버는 기본 금리순으로만 준다. 정렬 시트 값은 앱에서 다시 줄 세운다. (같으면 서버 순서 유지) */
function sortProducts(products: FinancialProduct[], sort: ProductComparisonParams['sort']) {
    return [...products].sort((a, b) =>
        sort === 'RATE' ? b.maxRate - a.maxRate : b.expectedInterest - a.expectedInterest,
    );
}

/**
 * 적금 비교 응답 → 화면 모양. 블록 카드(비커·금액·기한)는 블록 상세에서 가져온 block으로 채운다.
 * response가 null이면 파킹통장 탭: 서버가 아직 적금만 줘서 빈 목록으로 보여준다.
 * TODO: purposeProducts(목적 적금)는 화면 자리가 없어 아직 안 보여준다.
 */
export function toProductComparison(
    block: HomeBlock,
    response: ProductComparisonResponse | null,
    params: ProductComparisonParams,
): ProductComparison {
    const summary = toBlockSummary(block);
    if (!response) {
        return {
            block,
            ...summary,
            monthlyAmount: null,
            listTitle: '파킹통장',
            interestLabel: '이 블록 기준 한 달 이자',
            products: [],
            // 서버를 부르지 않아 공시 기준일이 없다.
            rateBaseDate: null,
            sourceUrl: FINLIFE_URL,
            notice: null,
            unavailableReason: null,
        };
    }
    return {
        block,
        ...summary,
        monthlyAmount: response.monthlyAmount > 0 ? response.monthlyAmount : null,
        listTitle: '적금',
        interestLabel: '이 블록 기준 만기 이자',
        products: sortProducts(response.products.map(toFinancialProduct), params.sort),
        rateBaseDate: response.source.baseDate,
        sourceUrl: response.source.url,
        notice: response.notice,
        unavailableReason: response.unavailableReason,
    };
}
