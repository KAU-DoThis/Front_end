import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';

import type { ProductComparison, ProductComparisonParams } from '@/features/product/types/product';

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
 * TODO: 명세에 없는 API라 경로와 응답을 가정했다. 백엔드와 맞춘 뒤 고친다.
 */
export const getProductComparison = (
    blockId: number,
    params: ProductComparisonParams,
): Promise<ProductComparison> => {
    if (USE_MOCK) {
        return mockResponse(() => getProductComparisonMock(blockId, params));
    }
    return request<ProductComparison>({
        method: 'GET',
        url: `/blocks/${blockId}/products`,
        params,
    });
};
