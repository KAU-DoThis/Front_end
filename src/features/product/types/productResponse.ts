import type { BlockType } from '@/features/block/types/block';

/**
 * GET /blocks/{blockId}/products?type=SAVINGS&purpose= 응답 그대로 (Back_end ProductComparisonResponse, PR #109)
 * 적금만 주고 기본 금리순으로 준다. 고정지출형 블록은 400.
 */
export interface ProductComparisonResponse {
    blockId: number;
    blockName: string;
    blockType: BlockType;
    purpose: { code: string; label: string; source: 'SELECTED' | 'BLOCK_NAME' } | null;
    /** 매달 넣는다고 본 금액 (목표형: 월 확보 금액, 사용형: 월 배분액) */
    monthlyAmount: number;
    /** 만기가 넘으면 안 되는 개월 수 */
    termCap: number;
    /** 기본 금리순, 금융사당 하나, 최대 3개 */
    products: ProductItemResponse[];
    /** 목적 적금 (목적이 있을 때만, 최대 2개) */
    purposeProducts: ProductItemResponse[];
    /** 보여줄 상품이 없는 이유. 있으면 목록이 비어 있다. */
    unavailableReason: string | null;
    source: {
        /** 금융감독원 금융상품 한눈에 */
        name: string;
        /** 공시 원문(적금 비교) 주소 */
        url: string;
        /** 금리 기준일 (yyyy-MM-dd) */
        baseDate: string;
    };
    notice: string;
}

export interface ProductItemResponse {
    productId: number;
    institution: string;
    /** 금융감독원 금융사 코드 */
    institutionCode: string;
    badgeText: string;
    badgeColor: string;
    sector: string;
    sectorLabel: string;
    name: string;
    termMonths: number;
    rateType: string;
    reserveType: string;
    /** 연 %, 세전 */
    baseRate: number;
    /** 연 %, 세전 */
    maxRate: number;
    principal: number;
    interestBeforeTax: number;
    /** 이자소득세 15.4%를 뗀 이자 */
    interestAfterTax: number;
    maturityAmount: number;
    goal: { expectedTotal: number; reachesTarget: boolean } | null;
    joinWay: string;
    joinMember: string;
    /** 우대 조건 원문 */
    conditions: string | null;
    tags: unknown[];
}
