import type { HomeBlock } from '@/features/block/types/block';

// 19 금융상품 비교 (F-24) 화면 모양. 블록 하나에 맞는 적금·파킹통장을 비교만 하고, 가입은 금융사에서 한다.
// 서버 응답(productResponse.ts)을 productMapper가 이 모양으로 바꾼다. 서버는 적금만 주고, 정렬은 앱이 한다.

/** SAVING 적금 · PARKING 파킹통장 */
export type ProductType = 'SAVING' | 'PARKING';

/** INTEREST 이자 많은 순 · RATE 금리 높은 순 */
export type ProductSort = 'INTEREST' | 'RATE';

export interface FinancialProduct {
    productId: string;
    /** 금융사 코드 (기관 로고에 쓴다) */
    institutionCode: string;
    /** 예: 가람은행 */
    institutionName: string;
    /** 예: 목표달성 적금 */
    name: string;
    /** 제휴 상품이면 '제휴' 표시를 붙인다. */
    isPartner: boolean;
    /** 우대 조건을 다 채웠을 때 금리 (연 %, 예: 3.8) */
    maxRate: number;
    /** 기본 금리 (연 %) */
    baseRate: number;
    /** 우대 조건 (예: 급여 이체하면 +0.5%p, 자동이체 +0.2%p). 없으면 null */
    conditionText: string | null;
    /** 이 블록 기준 예상 이자 (원). 서버 모드는 세후, 목업은 세전 */
    expectedInterest: number;
    /** 로고가 없을 때 그릴 글자 배지 (예: 카카 · #3B82F6). 서버가 금융사마다 정해 준다. */
    badge: { text: string; color: string } | null;
    /** 목표형만: 만기 때 목표 금액을 채우는지 (그 외 null) */
    reachesTarget: boolean | null;
}

/** GET /blocks/{blockId}/products?type=&sort= */
export interface ProductComparison {
    block: HomeBlock;
    /** 예: 남은 1,000,000원 · 모은 500,000원 */
    amountLabel: string;
    /** 예: 2027년 2월까지. 기한이 없으면 null */
    periodLabel: string | null;
    /** 매달 넣을 금액. 더 넣을 게 없으면 null */
    monthlyAmount: number | null;
    /** 예: 12개월 적금 · 파킹통장 */
    listTitle: string;
    /** 예: 이 블록 기준 만기 이자 · 이 블록 기준 한 달 이자 */
    interestLabel: string;
    products: FinancialProduct[];
    /** 금리 기준일 (yyyy-MM-dd). 서버를 부르지 않은 파킹통장 탭은 null */
    rateBaseDate: string | null;
    /** 자세히 보기 주소. 상품별 링크는 쓰지 않고(법적 문제) 금감원 금융상품 한눈에 비교 페이지 하나로 통일한다. */
    sourceUrl: string;
    /** 서버 안내 문구 (정보 제공·세후 이자 기준). null이면 화면 기본 문구 */
    notice: string | null;
    /** 보여줄 상품이 없는 이유. null이면 화면 기본 문구 */
    unavailableReason: string | null;
}

export interface ProductComparisonParams {
    type: ProductType;
    sort: ProductSort;
}
