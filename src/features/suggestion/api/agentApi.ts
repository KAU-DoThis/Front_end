import { todayInKorea } from '@/lib/date';
import { USE_MOCK } from '@/lib/mock';
import { queryClient } from '@/lib/queryClient';

import { getBlockHome } from '@/features/block/api/blockApi';
import { blockKeys } from '@/features/block/api/blockKeys';
import { getPendingQuestions } from '@/features/transaction/api/transactionApi';
import type { AgentRoom } from '@/features/suggestion/types/agentRoom';

import { AGENT_ROOM_MOCK } from './agentRoomMock';
import { toAgentRoom } from './agentRoomMapper';

/** 목업 응답 지연 (로딩 상태 확인용) */
const MOCK_DELAY_MS = 200;

/** 목업 객체를 그대로 넘기지 않고 복사해서 준다. (blockApi와 같은 방식) */
function mockResponse<T>(create: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                resolve(JSON.parse(JSON.stringify(create())) as T);
            } catch (error) {
                reject(error);
            }
        }, MOCK_DELAY_MS);
    });
}

/**
 * 초불이의 방 요약 숫자·선반·목표 액자.
 * GET /coach/room은 기분·인사·추천 질문만 줘서 나머지는 홈(GET /home)과 답하지 않은 맥락 질문으로 채운다.
 * 대화·이동 제안·추천 질문은 coachApi가 서버로 처리한다.
 */
export const getAgentRoom = async (): Promise<AgentRoom> => {
    if (USE_MOCK) {
        return mockResponse(() => AGENT_ROOM_MOCK);
    }
    const [home, questions] = await Promise.all([
        queryClient.fetchQuery({ queryKey: blockKeys.home(), queryFn: getBlockHome }),
        // 확인할 거래 수만 빠지므로 못 받아도 방은 보여준다.
        getPendingQuestions().catch(() => []),
    ]);
    return toAgentRoom(home, questions.length, todayInKorea());
};
