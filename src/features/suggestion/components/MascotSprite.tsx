import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

import {
    BASE_ACTION,
    pickAction,
    type MascotAction,
    type MascotMood,
    type MascotState,
} from '@/features/suggestion/utils/mascotEngine';

import {
    ACTION_CANDIDATES,
    RAIN_CLOUD,
    SLEEP_SOURCE,
    sheetOf,
    type SpriteSheet,
} from './spriteRegistry';

const SHEET_COLUMNS = 8;

/** 시트 프레임 한 변 (px). sprites.json 좌표가 이 기준이다. */
const FRAME_SIZE = 512;

/** 발바닥 중앙 (모든 그림·프레임 공통). 숨쉬기를 이 점 기준으로 한다. */
const FEET_ORIGIN = '50% 93.36%';

/** 시트가 없으면 기본 액션(idle_breath)으로 그린다. */
const resolveSheet = (action: MascotAction, mood: MascotMood): SpriteSheet | null =>
    sheetOf(action, mood) ?? sheetOf(BASE_ACTION, mood);

const pickNext = (state: MascotState, mood: MascotMood, last: MascotAction | null) =>
    pickAction({
        candidates: ACTION_CANDIDATES[state],
        mood,
        last,
        isAvailable: (action) => sheetOf(action, mood) !== null,
    });

interface Playback {
    state: MascotState;
    mood: MascotMood;
    action: MascotAction;
    frame: number;
    /** 지금 액션이 끝나면 틀 액션 (미리 띄워 둔다) */
    next: MascotAction;
}

function startOf(state: MascotState, mood: MascotMood): Playback {
    const action = pickNext(state, mood, null);
    return { state, mood, action, frame: 0, next: pickNext(state, mood, action) };
}

/** 한 프레임 넘긴다. 시트가 끝나면 미리 골라 둔 액션으로 이어간다. */
function nextFrame(prev: Playback): Playback {
    const sheet = resolveSheet(prev.action, prev.mood);
    if (sheet && prev.frame + 1 < sheet.frames) {
        return { ...prev, frame: prev.frame + 1 };
    }
    return {
        ...prev,
        action: prev.next,
        frame: 0,
        next: pickNext(prev.state, prev.mood, prev.next),
    };
}

interface MascotSpriteProps {
    state: MascotState;
    mood: MascotMood;
    /** AI가 꺼져 있으면 자는 모습 */
    offline: boolean;
    /** 프레임 한 변 (px). 캐릭터는 이 안에서 발바닥이 y 93.36%에 오게 그려져 있다. */
    size: number;
    /**
     * 액션 하나가 끝나면 불린다. (한 번 재생은 끝날 때, 반복은 한 바퀴 돌 때)
     * 액션은 idle_breath 0번 자세로 끝나므로, 여기서 다음 행동을 시작하면 자세가 튀지 않는다.
     * 바뀌면 프레임 타이머가 다시 걸리니 useCallback으로 넘긴다.
     */
    onActionEnd?: (action: MascotAction) => void;
    /** 프레임 넘기는 배속 (기본 1). 빨리 걸을 때 발도 빨리 놀린다. */
    playbackRate?: number;
}

/** 초불이의 방 초불이. 그림자는 그림에서 지웠고 방이 바닥에 따로 그린다. */
export function MascotSprite({ offline, ...props }: MascotSpriteProps) {
    if (offline) {
        return <SleepingStill size={props.size} />;
    }
    return <SheetPlayer {...props} />;
}

function SheetPlayer({
    state,
    mood,
    size,
    onActionEnd,
    playbackRate = 1,
}: Omit<MascotSpriteProps, 'offline'>) {
    const isReducedMotion = useReducedMotion();
    const [playback, setPlayback] = useState(() => startOf(state, mood));
    // 상태나 기분이 바뀌면 그 상태의 액션을 새로 고른다.
    if (playback.state !== state || playback.mood !== mood) {
        setPlayback(startOf(state, mood));
    }

    const current = resolveSheet(playback.action, mood);
    const next = resolveSheet(playback.next, mood);
    const { frame, action } = playback;
    const fps = current && current.fps * playbackRate;
    const isLastFrame = !!current && frame + 1 >= current.frames;

    useEffect(() => {
        // 동작 줄이기를 켜면 0번 프레임(대표 정지 컷)에서 멈춘다.
        if (isReducedMotion || !fps) return;
        const timer = setTimeout(() => {
            if (isLastFrame) onActionEnd?.(action);
            setPlayback(nextFrame);
        }, 1000 / fps);
        return () => clearTimeout(timer);
    }, [playback, fps, isReducedMotion, isLastFrame, action, onActionEnd]);

    if (!current) return null;
    // 재생 중인 시트 + 다음 시트만 띄운다. (처음 그릴 때 한 프레임 비는 깜빡임 방지, 메모리는 2장까지)
    const mounted = next && next !== current ? [current, next] : [current];

    return (
        <View style={{ width: size, height: size }}>
            {/* 시트는 프레임만 보이게 자르고, 비구름은 프레임 위로 나가도 보이게 바깥에 둔다. */}
            <View style={{ width: size, height: size, overflow: 'hidden' }}>
                {mounted.map((sheet, index) => {
                    const isCurrent = index === 0;
                    const shownFrame = isCurrent ? frame : 0;
                    const rows = Math.ceil(sheet.frames / SHEET_COLUMNS);
                    return (
                        <Image
                            // 시트 기준 key라 다음 시트가 지금 시트가 되어도 다시 불러오지 않는다. (require 값은 숫자)
                            key={String(sheet.source)}
                            source={sheet.source}
                            fadeDuration={0}
                            accessibilityIgnoresInvertColors
                            style={{
                                position: 'absolute',
                                width: size * SHEET_COLUMNS,
                                height: size * rows,
                                left: -(shownFrame % SHEET_COLUMNS) * size,
                                top: -Math.floor(shownFrame / SHEET_COLUMNS) * size,
                                opacity: isCurrent ? 1 : 0,
                            }}
                        />
                    );
                })}
            </View>
            {mood === 'sad' && action !== 'walk' && (
                <RainCloud size={size} direction={current.direction} />
            )}
        </View>
    );
}

/** 슬플 때 머리 위 비구름. 오른쪽으로 걸을 땐 방이 초불이째 좌우로 뒤집어 구름도 같이 뒤집힌다. */
function RainCloud({ size, direction }: { size: number; direction: SpriteSheet['direction'] }) {
    const scale = size / FRAME_SIZE;
    const { centerX, top } = RAIN_CLOUD.position[direction];
    return (
        <Image
            source={RAIN_CLOUD.source}
            fadeDuration={0}
            accessibilityIgnoresInvertColors
            style={{
                position: 'absolute',
                width: RAIN_CLOUD.width * scale,
                // require 이미지는 height를 안 주면 원본 높이가 들어가 aspectRatio가 무시된다.
                height: (RAIN_CLOUD.width / RAIN_CLOUD.aspectRatio) * scale,
                left: (centerX - RAIN_CLOUD.width / 2) * scale,
                top: top * scale,
            }}
        />
    );
}

/** 자는 초불이: 눈 감은 그림 + 발바닥 기준 숨쉬기 */
function SleepingStill({ size }: { size: number }) {
    const isReducedMotion = useReducedMotion();
    const breath = useSharedValue(0);
    useEffect(() => {
        if (isReducedMotion) return;
        breath.set(
            withRepeat(
                withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
                -1,
                true,
            ),
        );
    }, [breath, isReducedMotion]);

    const style = useAnimatedStyle(() => ({
        transform: [{ scaleX: 1 - breath.get() * 0.015 }, { scaleY: 1 + breath.get() * 0.03 }],
    }));

    return (
        <Animated.Image
            source={SLEEP_SOURCE}
            fadeDuration={0}
            accessibilityIgnoresInvertColors
            style={[{ width: size, height: size, transformOrigin: FEET_ORIGIN }, style]}
        />
    );
}
