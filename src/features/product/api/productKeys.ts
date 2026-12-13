import type { ProductType } from '@/features/product/types/product';

export const productKeys = {
    all: ['products'] as const,
    /** 19 금융상품 비교. 블록·탭마다 따로 받는다. (정렬은 앱에서 해서 키에 넣지 않는다) */
    comparison: (blockId: number, type: ProductType) =>
        [...productKeys.all, 'comparison', blockId, type] as const,
};
