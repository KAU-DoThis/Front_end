import type { AgentMoodCode } from '@/features/suggestion/types/agentRoom';

/**
 * 초불이 애니메이션 엔진 (초불이 애니메이션 구조·스프라이트 요청 문서 기준)
 * 방 컨트롤러가 상태를 정하면, 엔진이 그 상태의 액션 후보 중 하나를 가중치 확률로 고른다.
 * 시트·가중치 값은 components/spriteRegistry에 있다.
 */

/** idle 평소 · walking 이동 · thinking 답을 기다림 · talking 답 문장을 출력 */
export type MascotState = 'idle' | 'walking' | 'thinking' | 'talking';

/** 기분 4단계 (분노는 넣지 않는다) */
export type MascotMood = 'happy' | 'neutral' | 'worried' | 'sad' | 'angry';

export type MascotAction =
    | 'idle_breath'
    | 'idle_blink'
    | 'idle_look'
    | 'idle_stretch'
    | 'interact'
    | 'walk'
    | 'think_magnifier'
    | 'think_question'
    | 'talk';

/** 고를 액션이 없을 때 트는 기본 액션 (모든 액션의 시작·끝 자세) */
export const BASE_ACTION: MascotAction = 'idle_breath';

/** 방금 재생한 액션의 가중치에 곱한다. (같은 동작이 연달아 나오지 않게) */
const RECENT_PENALTY = 0.3;

/** 서버 기분 코드 → 기분 5단계 (1:1). ANGRY는 서버가 아직 주지 않는다 (agentRoom.ts TODO). */
const MOOD_BY_CODE: Record<AgentMoodCode, MascotMood> = {
    HAPPY: 'happy',
    NEUTRAL: 'neutral',
    WORRIED: 'worried',
    SAD: 'sad',
    ANGRY: 'angry',
};

// 목록에 없는 코드(예전 PROUD·ALERT, 나중에 생길 값)가 와도 초불이가 사라지지 않게 보통으로 둔다.
export const toMascotMood = (code: AgentMoodCode): MascotMood => MOOD_BY_CODE[code] ?? 'neutral';

export interface ActionCandidate {
    action: MascotAction;
    weight: number;
    moodWeight?: Partial<Record<MascotMood, number>>;
}

interface PickActionParams {
    candidates: ActionCandidate[];
    mood: MascotMood;
    /** 방금 재생한 액션 */
    last: MascotAction | null;
    /** 시트가 있는 액션인지 (아직 받지 않은 시트는 고르지 않는다) */
    isAvailable: (action: MascotAction) => boolean;
    /** 0 이상 1 미만 (테스트에서 바꿔 넣는다) */
    random?: () => number;
}

/** 다음에 틀 액션을 가중치 확률로 고른다. 고를 게 없으면 BASE_ACTION */
export function pickAction({
    candidates,
    mood,
    last,
    isAvailable,
    random = Math.random,
}: PickActionParams): MascotAction {
    const weighted = candidates
        .filter((candidate) => isAvailable(candidate.action))
        .map((candidate) => {
            const weight = candidate.moodWeight?.[mood] ?? candidate.weight;
            return {
                action: candidate.action,
                weight: candidate.action === last ? weight * RECENT_PENALTY : weight,
            };
        })
        .filter((candidate) => candidate.weight > 0);

    const total = weighted.reduce((sum, candidate) => sum + candidate.weight, 0);
    if (total === 0) return BASE_ACTION;

    let point = random() * total;
    for (const candidate of weighted) {
        point -= candidate.weight;
        if (point < 0) return candidate.action;
    }
    return weighted[weighted.length - 1].action;
}
