import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';
import { queryClient } from '@/lib/queryClient';

import { getBlockDetail } from '@/features/block/api/blockApi';
import { blockKeys } from '@/features/block/api/blockKeys';
import type { ProductComparison, ProductComparisonParams } from '@/features/product/types/product';
import type { ProductComparisonResponse } from '@/features/product/types/productResponse';

import { toProductComparison } from './productMapper';
import { getProductComparisonMock } from './productMock';

/** 목업 응답 지연 (로딩 상태 확인용) */
const MOCK_DELAY_MS = 300;

function mockResponse<T>(create: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                resolve(create());
            } catch (error) {
                reject(error);
            }
        }, MOCK_DELAY_MS);
    });
}

/**
 * 금융상품 비교 (19): 블록에 맞는 적금·파킹통장 목록
 * 서버는 적금만 준다. 블록 카드(비커·금액·기한)는 블록 상세(캐시가 있으면 그대로)에서 채운다.
 */
export const getProductComparison = async (
    blockId: number,
    params: ProductComparisonParams,
): Promise<ProductComparison> => {
    if (USE_MOCK) {
        return mockResponse(() => getProductComparisonMock(blockId, params));
    }
    const [detail, response] = await Promise.all([
        // 무효화된(갱신 중인) 상세는 다시 받는다. 신선한 캐시는 그대로 쓴다. (기본 staleTime)
        queryClient.fetchQuery({
            queryKey: blockKeys.detail(blockId),
            queryFn: () => getBlockDetail(blockId),
        }),
        params.type === 'SAVING'
            ? request<ProductComparisonResponse>({
                  method: 'GET',
                  url: `/blocks/${blockId}/products`,
                  params: { type: 'SAVINGS' },
              })
            : null,
    ]);
    if (!detail) {
        throw new Error(`블록 ${blockId}을 찾지 못했어요.`);
    }
    return toProductComparison(detail.block, response, params);
};
