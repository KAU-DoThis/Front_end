import type { BlockHome } from '@/features/block/types/blockHome';
import { getBlockCaption } from '@/features/block/utils/blockCaption';
import type { AgentRoom } from '@/features/suggestion/types/agentRoom';

import { AGENT_ROOM_MOCK } from './agentRoomMock';

/**
 * 홈 응답 → 초불이의 방.
 * - 가장 가까운 목표: 아직 못 채운 목표형 중 기한이 가장 이른 블록 (기한 없는 블록은 뒤로)
 * - 절약: 이번 달에 생긴 절약분 나눌 돈(SAVING) 합계. 다 나눈 나눌 돈은 홈 목록에서 빠져 들어가지 않는다.
 */
export function toAgentRoom(home: BlockHome, uncheckedCount: number, today: string): AgentRoom {
    const { blocks } = home;
    const goal = blocks
        .filter((block) => block.type === 'GOAL' && block.fillRate < 100)
        .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))[0];
    const thisMonth = today.slice(0, 7);
    return {
        blockCount: blocks.length,
        attentionBlockCount: blocks.filter(({ status }) => status !== 'SAFE').length,
        todayAvailable: home.todayGuide?.available ?? 0,
        goal: goal
            ? { blockId: goal.blockId, name: goal.name, achievementRate: goal.fillRate }
            : null,
        confirmedSaving: home.pendingMoney
            .filter(
                ({ source, createdAt }) => source === 'SAVING' && createdAt.startsWith(thisMonth),
            )
            .reduce((sum, { amount }) => sum + amount, 0),
        uncheckedTransactionCount: uncheckedCount,
        // '한 일 기록'(lastAction)은 서버 API가 없어 이번 범위에서 목업 그대로 둔다.
        lastAction: AGENT_ROOM_MOCK.lastAction,
        shelfBlocks: blocks.map((block) => ({
            blockId: block.blockId,
            name: block.name,
            color: block.color,
            status: block.status,
            fillRate: block.fillRate,
            balance: block.balance,
            badge:
                block.type === 'FIXED' || (block.type === 'GOAL' && block.fillRate >= 100)
                    ? (getBlockCaption(block) ?? null)
                    : null,
        })),
        // 기분은 GET /coach/room의 mood를 먼저 쓴다. 이 값은 그 응답이 오기 전 자리 값이다.
        mood: { code: 'NEUTRAL', label: '', reason: null },
        // 방 API에 AI 상태가 없다. 초불이 폴백(aiAvailable:false)은 대화 응답에서 처리한다.
        aiAvailable: true,
    };
}
