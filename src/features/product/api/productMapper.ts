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
            remaining > 0 ? `남은 ${formatAmount(remaining)}` : `모은 ${formatAmount(block.balance)}`,
        periodLabel: dueDate
            ? `${Number(dueDate.slice(0, 4))}년 ${Number(dueDate.slice(5, 7))}월까지`
            : null,
    };
}

function toFinancialProduct(item: ProductItemResponse, detailUrl: string): FinancialProduct {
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
        detailUrl,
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
            rateBaseDate: new Date().toISOString().slice(0, 10),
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
        products: sortProducts(
            response.products.map((item) => toFinancialProduct(item, response.source.url)),
            params.sort,
        ),
        rateBaseDate: response.source.baseDate,
        notice: response.notice,
        unavailableReason: response.unavailableReason,
    };
}
