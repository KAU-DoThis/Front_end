import type { ProductComparisonParams } from '@/features/product/types/product';

export const productKeys = {
    all: ['products'] as const,
    /** 19 금융상품 비교. 블록·탭·정렬마다 따로 받는다. */
    comparison: (blockId: number, params: ProductComparisonParams) =>
        [...productKeys.all, 'comparison', blockId, params.type, params.sort] as const,
};
