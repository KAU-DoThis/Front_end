import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { ProductComparisonParams } from '@/features/product/types/product';

import { getProductComparison } from './productApi';
import { sortProducts } from './productMapper';
import { productKeys } from './productKeys';

/** 금융상품 비교 (19): 블록에 맞는 상품. 탭을 바꾸는 동안 이전 목록을 그대로 보여준다. 정렬은 받은 목록을 앱에서 다시 세운다. */
export function useProductComparisonQuery(blockId: number, params: ProductComparisonParams) {
    return useQuery({
        queryKey: productKeys.comparison(blockId, params.type),
        queryFn: () => getProductComparison(blockId, params.type),
        select: (data) => ({ ...data, products: sortProducts(data.products, params.sort) }),
        enabled: Number.isInteger(blockId) && blockId > 0,
        placeholderData: keepPreviousData,
    });
}
