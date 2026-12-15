import { useQuery } from '@tanstack/react-query';

import { agentKeys } from './agentKeys';
import { getCoachRoom } from './coachApi';

/**
 * 대화 세션 (방에 있는 동안 같은 세션을 쓴다)
 * 나가면 바로 버려서, 다시 들어올 때 지금 블록 상태로 정한 기분을 새로 받는다.
 */
export function useCoachRoomQuery() {
    return useQuery({
        queryKey: agentKeys.coachRoom(),
        queryFn: getCoachRoom,
        staleTime: Infinity,
        gcTime: 0,
    });
}
