import type { ImageSourcePropType } from 'react-native';

import type {
    ActionCandidate,
    MascotAction,
    MascotMood,
    MascotState,
} from '@/features/suggestion/utils/mascotEngine';

/**
 * 초불이 스프라이트 등록표 (건하 시트를 scripts/recolor_mascot.py로 기분별 색칠한 것, sprites.json 기준)
 * 시트는 프레임 512px, 가로 8열, 발바닥 중앙 (256, 478) = (50%, 93.36%)으로 맞춘다.
 *
 * - 기분별 시트: {액션}_{기분}@2x.png, 자기 기분 색으로 칠해져 있다. 시트가 없는 기분은 그 액션을 고르지 않는다.
 * - 기분 공통 시트: {액션}_{색}@2x.png, 지금 기분의 색(TINT_BY_MOOD)으로 고른다.
 * 시트를 다시 뽑으면 아래 frames·fps를 sprites.json 값으로 맞춘다.
 */

export interface SpriteSheet {
    source: ImageSourcePropType;
    frames: number;
    fps: number;
    /** 그림이 보는 방향. left 시트는 오른쪽으로 갈 때 방이 좌우로 뒤집는다. */
    direction: 'front' | 'left';
}

type Tint = 'green' | 'yellow' | 'orange' | 'red';

/** 기분 → 색 (sprites.json tints) */
const TINT_BY_MOOD: Record<MascotMood, Tint> = {
    happy: 'green',
    neutral: 'green',
    worried: 'yellow',
    sad: 'orange',
    angry: 'red',
};

const sheet = (
    source: ImageSourcePropType,
    frames: number,
    fps: number,
    direction: SpriteSheet['direction'] = 'front',
): SpriteSheet => ({ source, frames, fps, direction });

type MoodAction = 'idle_breath' | 'idle_blink' | 'idle_look' | 'walk' | 'talk';

/** 기분별로 그리는 액션 */
const BY_MOOD: Record<MoodAction, Partial<Record<MascotMood, SpriteSheet>>> = {
    idle_breath: {
        happy: sheet(require('@/assets/images/agent/sprites/idle_breath_happy.png'), 16, 8),
        neutral: sheet(require('@/assets/images/agent/sprites/idle_breath_neutral.png'), 16, 8),
        worried: sheet(require('@/assets/images/agent/sprites/idle_breath_worried.png'), 16, 8),
        sad: sheet(require('@/assets/images/agent/sprites/idle_breath_sad.png'), 16, 8),
        angry: sheet(require('@/assets/images/agent/sprites/idle_breath_angry.png'), 16, 8),
    },
    // happy·sad 시트는 없다 (sprites.json note)
    idle_blink: {
        neutral: sheet(require('@/assets/images/agent/sprites/idle_blink_neutral.png'), 6, 12),
        worried: sheet(require('@/assets/images/agent/sprites/idle_blink_worried.png'), 6, 12),
        angry: sheet(require('@/assets/images/agent/sprites/idle_blink_angry.png'), 6, 12),
    },
    idle_look: {
        happy: sheet(require('@/assets/images/agent/sprites/idle_look_happy.png'), 12, 10),
        neutral: sheet(require('@/assets/images/agent/sprites/idle_look_neutral.png'), 12, 10),
        worried: sheet(require('@/assets/images/agent/sprites/idle_look_worried.png'), 12, 10),
        sad: sheet(require('@/assets/images/agent/sprites/idle_look_sad.png'), 12, 10),
        angry: sheet(require('@/assets/images/agent/sprites/idle_look_angry.png'), 12, 10),
    },
    walk: {
        happy: sheet(require('@/assets/images/agent/sprites/walk_happy.png'), 8, 12, 'left'),
        neutral: sheet(require('@/assets/images/agent/sprites/walk_neutral.png'), 8, 12, 'left'),
        worried: sheet(require('@/assets/images/agent/sprites/walk_worried.png'), 8, 12, 'left'),
        sad: sheet(require('@/assets/images/agent/sprites/walk_sad.png'), 8, 12, 'left'),
        angry: sheet(require('@/assets/images/agent/sprites/walk_angry.png'), 8, 12, 'left'),
    },
    talk: {
        happy: sheet(require('@/assets/images/agent/sprites/talk_happy.png'), 4, 12),
        neutral: sheet(require('@/assets/images/agent/sprites/talk_neutral.png'), 4, 12),
        worried: sheet(require('@/assets/images/agent/sprites/talk_worried.png'), 4, 12),
        sad: sheet(require('@/assets/images/agent/sprites/talk_sad.png'), 4, 12),
        angry: sheet(require('@/assets/images/agent/sprites/talk_angry.png'), 4, 12),
    },
};

/** 기분 공통 액션 (색별) */
const COMMON: Record<Exclude<MascotAction, MoodAction>, Record<Tint, SpriteSheet>> = {
    idle_stretch: {
        green: sheet(require('@/assets/images/agent/sprites/idle_stretch_green.png'), 16, 10),
        yellow: sheet(require('@/assets/images/agent/sprites/idle_stretch_yellow.png'), 16, 10),
        orange: sheet(require('@/assets/images/agent/sprites/idle_stretch_orange.png'), 16, 10),
        red: sheet(require('@/assets/images/agent/sprites/idle_stretch_red.png'), 16, 10),
    },
    interact: {
        green: sheet(require('@/assets/images/agent/sprites/interact_green.png'), 8, 10, 'left'),
        yellow: sheet(require('@/assets/images/agent/sprites/interact_yellow.png'), 8, 10, 'left'),
        orange: sheet(require('@/assets/images/agent/sprites/interact_orange.png'), 8, 10, 'left'),
        red: sheet(require('@/assets/images/agent/sprites/interact_red.png'), 8, 10, 'left'),
    },
    think_magnifier: {
        green: sheet(require('@/assets/images/agent/sprites/think_magnifier_green.png'), 12, 8),
        yellow: sheet(require('@/assets/images/agent/sprites/think_magnifier_yellow.png'), 12, 8),
        orange: sheet(require('@/assets/images/agent/sprites/think_magnifier_orange.png'), 12, 8),
        red: sheet(require('@/assets/images/agent/sprites/think_magnifier_red.png'), 12, 8),
    },
    think_question: {
        green: sheet(require('@/assets/images/agent/sprites/think_question_green.png'), 8, 8),
        yellow: sheet(require('@/assets/images/agent/sprites/think_question_yellow.png'), 8, 8),
        orange: sheet(require('@/assets/images/agent/sprites/think_question_orange.png'), 8, 8),
        red: sheet(require('@/assets/images/agent/sprites/think_question_red.png'), 8, 8),
    },
};

/** 기분에 맞는 시트. 기분 공통 액션은 지금 기분의 색으로 고르고, 그 기분의 시트가 없으면 null. */
export function sheetOf(action: MascotAction, mood: MascotMood): SpriteSheet | null {
    return action in BY_MOOD
        ? (BY_MOOD[action as MoodAction][mood] ?? null)
        : COMMON[action as keyof typeof COMMON][TINT_BY_MOOD[mood]];
}

/** 자는 초불이 (오프라인, 보라). 한 장을 앱이 늘였다 줄여 숨쉬게 한다. */
export const SLEEP_SOURCE: ImageSourcePropType = require('@/assets/images/agent/sprites/sleep.png');

/**
 * 슬플 때 머리 위에 겹치는 비구름 (512px 프레임 좌표)
 * 방에서 작아 보여 너비를 1.5배(113→170)로 키우고, 빗방울 끝(front y 121, left y 133)은 그대로 둬
 * top이 프레임 위로 나간다. walk_sad·sleep에는 띄우지 않는다. 오른쪽 방향은 left를 좌우 반전해서 쓴다.
 */
export const RAIN_CLOUD = {
    source: require('@/assets/images/agent/sprites/rain_cloud.png') as ImageSourcePropType,
    width: 170,
    /** 그림 비율 (170×176) */
    aspectRatio: 170 / 176,
    position: {
        front: { centerX: 256, top: -55 },
        left: { centerX: 291, top: -43 },
    },
};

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
