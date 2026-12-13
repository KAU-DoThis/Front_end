import { useQuery } from '@tanstack/react-query';

import { getBurnRateDetail } from './notificationApi';
import { notificationKeys } from './notificationKeys';

/** 13-1 소진 속도 상세. 숫자가 아닌 ID면 요청하지 않는다. */
export function useBurnRateDetailQuery(notificationId: number) {
    return useQuery({
        queryKey: notificationKeys.detail(notificationId),
        queryFn: () => getBurnRateDetail(notificationId),
        enabled: Number.isInteger(notificationId) && notificationId > 0,
    });
}
