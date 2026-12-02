import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { ProductComparisonParams } from '@/features/product/types/product';

import { getProductComparison } from './productApi';
import { productKeys } from './productKeys';

/** 금융상품 비교 (19): 블록에 맞는 상품. 탭·정렬을 바꾸는 동안 이전 목록을 그대로 보여준다. */
export function useProductComparisonQuery(blockId: number, params: ProductComparisonParams) {
    return useQuery({
        queryKey: productKeys.comparison(blockId, params),
        queryFn: () => getProductComparison(blockId, params),
        enabled: Number.isInteger(blockId) && blockId > 0,
        placeholderData: keepPreviousData,
    });
}
