import type { ImageSourcePropType } from 'react-native';

import type {
    ActionCandidate,
    MascotAction,
    MascotMood,
    MascotState,
} from '@/features/suggestion/utils/mascotEngine';

/**
 * 초불이 스프라이트 등록표 (초불이 애니메이션 구조·스프라이트 요청 문서 기준)
 * 시트는 프레임 512px, 가로 8열, 발바닥 중앙 (50%, 93.36%)으로 맞춘다.
 *
 * 새 스프라이트를 받으면: PNG를 sprites 폴더에 넣고, 아래 SHEETS의 source·frames·fps를 sprites.json 값으로 바꾼다.
 * 파일 이름은 {액션}_{기분}@2x.png (기분 공통이면 {액션}@2x.png), 기분은 happy·neutral·worried·sad.
 * 아직 없는 시트는 null로 둔다. null인 액션은 고르지 않고, 상태에 고를 액션이 없으면 idle_breath를 튼다.
 * 지금 채운 값은 예전 시트(fintris-sprites v3)를 임시로 연결한 것이다. 받으면 예전 시트 파일은 지운다.
 */

export interface SpriteSheet {
    source: ImageSourcePropType;
    frames: number;
    fps: number;
}

type MoodSheets = Record<MascotMood, SpriteSheet | null>;

const OLD = {
    idleHealthy: {
        source: require('@/assets/images/agent/sprites/idle_healthy.png'),
        frames: 24,
        fps: 12,
    },
    idleCaution: {
        source: require('@/assets/images/agent/sprites/idle_caution.png'),
        frames: 24,
        fps: 12,
    },
    idleDanger: {
        source: require('@/assets/images/agent/sprites/idle_danger.png'),
        frames: 24,
        fps: 12,
    },
    sway: {
        source: require('@/assets/images/agent/sprites/sway_healthy.png'),
        frames: 16,
        fps: 12,
    },
    jump: {
        source: require('@/assets/images/agent/sprites/jump_healthy.png'),
        frames: 14,
        fps: 16,
    },
} satisfies Record<string, SpriteSheet>;

/** 기분별로 그리는 액션 */
const BY_MOOD: Record<'idle_breath' | 'walk' | 'talk', MoodSheets> = {
    idle_breath: {
        happy: OLD.idleHealthy,
        neutral: OLD.idleHealthy,
        worried: OLD.idleCaution,
        sad: OLD.idleDanger,
    },
    walk: { happy: null, neutral: null, worried: null, sad: null },
    talk: { happy: null, neutral: null, worried: null, sad: null },
};

/** 기분 공통 액션 */
const COMMON: Record<Exclude<MascotAction, keyof typeof BY_MOOD>, SpriteSheet | null> = {
    idle_blink: null,
    idle_look: OLD.sway,
    idle_stretch: OLD.jump,
    interact: null,
    think_magnifier: null,
    think_question: null,
};

/** 기분에 맞는 시트. 아직 받지 않았으면 null */
export function sheetOf(action: MascotAction, mood: MascotMood): SpriteSheet | null {
    return action in BY_MOOD
        ? BY_MOOD[action as keyof typeof BY_MOOD][mood]
        : COMMON[action as keyof typeof COMMON];
}

/** 자는 초불이 (오프라인). 한 장을 앱이 늘였다 줄여 숨쉬게 한다. */
export const SLEEP_SOURCE: ImageSourcePropType = require('@/assets/images/agent/sprites/eyes_closed.png');

/**
 * 상태별 액션 후보와 가중치. 기분별 값이 있으면 그 값을 쓴다.
 * 한 번 재생하는 액션(blink·look·stretch)은 idle_breath 0번 자세로 시작하고 끝나게 그린다.
 */
export const ACTION_CANDIDATES: Record<MascotState, ActionCandidate[]> = {
    idle: [
        { action: 'idle_breath', weight: 6 },
        { action: 'idle_blink', weight: 2 },
        { action: 'idle_look', weight: 1.5, moodWeight: { sad: 0.5 } },
        // 기운이 없을수록 덜 한다.
        { action: 'idle_stretch', weight: 1, moodWeight: { happy: 1.5, worried: 0.5, sad: 0.3 } },
        // 가구 인터랙션은 물건을 객체로 바꾼 뒤에 쓴다. (개발 여유가 될 때)
        { action: 'interact', weight: 0 },
    ],
    walking: [{ action: 'walk', weight: 1 }],
    thinking: [
        { action: 'think_magnifier', weight: 1 },
        { action: 'think_question', weight: 1 },
    ],
    talking: [{ action: 'talk', weight: 1 }],
};
