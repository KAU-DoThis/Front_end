import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { AgentMoodCode } from '@/features/suggestion/types/agentRoom';
import { toMascotMood, type MascotState } from '@/features/suggestion/utils/mascotEngine';

import { withAlpha } from '@/lib/color';
import { colors } from '@/styles/tokens';

import {
    CENTER_BUBBLE,
    CHARACTER_BOX,
    CHARACTER_SPRITE,
    CHARACTER_FEET,
    CHARACTER_SHADOW,
    CHARACTER_SPOTS,
    LABEL_EDGE_INSET,
    OBJECT_SPOTS,
    randomWanderFeet,
    ROOM_SIZE,
    SHELF_BUBBLE,
    SHELF_RING,
    WANDER_AREA,
    type RoomObject,
} from './roomLayout';
import { MascotSprite } from './MascotSprite';
import { RoomLabel } from './RoomLabel';
import { SpeechBubble } from './SpeechBubble';
import { sheetOf } from './spriteRegistry';

const ROOM_IMAGE = require('@/assets/images/agent/agent-room.png');

/**
 * 걷기: 초당 이동 거리(방 좌표), 돌아다닐 때 쉬는 시간, 통통 튀는 한 번(올라갔다 내려오기의 절반)
 * 선반 앞·가운데로 가는 건 사용자가 시킨 이동이라 돌아다닐 때보다 빨리 걷는다.
 */
const WANDER_SPEED = 30;
const SPOT_SPEED = 60;
// 걷기 시트는 제자리걸음이라, 가속·감속하면 중간에 발보다 몸이 빨라 미끄러져 보인다. 그래서 등속.
const WALK_EASING = Easing.linear;
const WANDER_PAUSE_MS = { min: 2000, max: 5000 } as const;
const HOP_HALF_MS = 160;
const HOP_HEIGHT = 3;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

/** 돌아다닐 다음 자리 (묶음 위치). 안쪽(위)일수록 조금 작게 그린다. */
function randomWanderSpot() {
    const feet = randomWanderFeet();
    const scale = 1 + feet.depth * WANDER_AREA.depthScale;
    return {
        x: feet.x - CHARACTER_FEET.x * scale,
        y: feet.y - CHARACTER_FEET.y * scale,
        scale,
    };
}

/** 후광 색은 상태 색 (건강 = 연두, 주의 = 노랑) */
const HALO_COLOR = { healthy: colors.block.s.safe, caution: colors.caution.DEFAULT } as const;

export interface RoomObjectLabel {
    object: RoomObject;
    label: string;
    accessibilityHint: string;
    hasDot?: boolean;
}

interface RoomSceneProps {
    /** 방 그림 너비 (px). 높이는 그림 비율로 정해진다. */
    width: number;
    /** center: 방 가운데 · shelf: 선반 앞 (1-1) */
    spot: keyof typeof CHARACTER_SPOTS;
    mood: AgentMoodCode;
    /** AI가 꺼져 있으면 자는 초불이 */
    offline: boolean;
    /** 답을 기다리는 중 (thinking). 제자리에서 고민하고 이름표를 숨긴다. */
    isThinking: boolean;
    halo: keyof typeof HALO_COLOR;
    labels: RoomObjectLabel[];
    /** 선반 앞에 섰을 때 말풍선 */
    shelfMessage?: string;
    /** 방 가운데에서 초불이가 하는 말 (대화 응답). 있으면 이름표를 숨기고 제자리에 선다. */
    message?: string;
    onPressObject: (object: RoomObject) => void;
}

/**
 * 방 그림 + 물건 이름표 + 초불이
 * 위치는 방 크기에 비례해 계산하므로 className 대신 style로 준다.
 */
export function RoomScene({
    width,
    spot,
    mood,
    offline,
    isThinking,
    halo,
    labels,
    shelfMessage,
    message,
    onPressObject,
}: RoomSceneProps) {
    const unit = width / ROOM_SIZE.width;
    const isAtShelf = spot === 'shelf';
    const centerMessage = isAtShelf ? undefined : message;
    // 글자를 키우거나 화면이 좁아도 이름표가 방 밖으로 나가지 않게 실제 너비를 재서 안쪽으로 당긴다.
    const [labelWidths, setLabelWidths] = useState<Partial<Record<RoomObject, number>>>({});
    const getLabelLeft = (object: RoomObject) => {
        const left = OBJECT_SPOTS[object].x * unit;
        const labelWidth = labelWidths[object] ?? 0;
        return Math.max(LABEL_EDGE_INSET, Math.min(left, width - LABEL_EDGE_INSET - labelWidth));
    };

    // 초불이 묶음 위치(방 좌표)와 크기. 선반 앞·방 가운데로 가거나, 가운데에 있을 땐 러그 위를 돌아다닌다.
    const start = CHARACTER_SPOTS[spot];
    const posX = useSharedValue<number>(start.x);
    const posY = useSharedValue<number>(start.y);
    const posScale = useSharedValue<number>(start.scale);
    const hop = useSharedValue(0);
    /**
     * 1: 그림 그대로 · -1: 좌우 뒤집기. 걷는 그림은 왼쪽을 보고 그려서 오른쪽으로 갈 때 뒤집는다.
     * 멈추면 정면 액션을 하므로 1로 돌린다.
     */
    const facing = useSharedValue(1);
    const isReducedMotion = useReducedMotion();
    const mascotMood = toMascotMood(mood);
    // 걷는 시트를 받기 전에는 이동하는 동안 통통 튀어 걷는 느낌을 낸다.
    const hasWalkSheet = sheetOf('walk', mascotMood) !== null;
    // 자고 있거나, 말하거나 고민 중이거나, 동작 줄이기를 켰으면 제자리에 있는다.
    const canWander = !isAtShelf && !centerMessage && !offline && !isThinking && !isReducedMotion;

    // 걷는 중 (선반·가운데로 가거나 돌아다닐 때)
    /** 걷기 애니메이션 배속 (0이면 서 있음). 빨리 걷는 만큼 발도 빨리 놀린다. */
    const [walkRate, setWalkRate] = useState(0);
    const isWalking = walkRate > 0;
    // 정해진 자리(선반 앞·가운데)에 도착했는지. 말풍선은 도착한 뒤에 띄운다. (걷는 동안 문장이 다 나와 버리지 않게)
    const [hasArrived, setHasArrived] = useState(false);
    // 쉬는 시간이 끝나 출발을 기다리는 걸음. 지금 액션이 끝나면(onActionEnd) 출발한다.
    const pendingWalk = useRef<(() => void) | null>(null);
    const handleActionEnd = useCallback(() => {
        const start = pendingWalk.current;
        pendingWalk.current = null;
        start?.();
    }, []);
    // 말풍선 문장이 다 나왔는지. 나오는 동안은 talking이다.
    const bubbleMessage = hasArrived ? (isAtShelf ? shelfMessage : centerMessage) : undefined;
    const [typedMessage, setTypedMessage] = useState<string | null>(null);
    if (!bubbleMessage && typedMessage !== null) {
        setTypedMessage(null);
    }
    const isTalking = !!bubbleMessage && typedMessage !== bubbleMessage;
    const mascotState: MascotState = isWalking
        ? 'walking'
        : isThinking
          ? 'thinking'
          : isTalking
            ? 'talking'
            : 'idle';

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;

        /** 선반 앞·방 가운데·돌아다닐 자리 모두 같은 속도와 걷기 동작으로 걸어간다. */
        const walkTo = (
            target: { x: number; y: number; scale: number },
            speed: number,
            onArrive?: () => void,
        ) => {
            const dx = target.x - posX.get();
            const distance = Math.hypot(dx, target.y - posY.get());
            if (distance < 1) {
                onArrive?.();
                return;
            }
            const duration = (distance / speed) * 1000;
            setWalkRate(speed / WANDER_SPEED);
            facing.set(dx > 0 ? -1 : 1);
            posX.set(withTiming(target.x, { duration, easing: WALK_EASING }));
            posY.set(withTiming(target.y, { duration, easing: WALK_EASING }));
            posScale.set(withTiming(target.scale, { duration, easing: WALK_EASING }));
            if (!hasWalkSheet) {
                // 짝수 번이라 바닥에서 끝난다.
                const hops = Math.max(2, Math.round(duration / HOP_HALF_MS / 2) * 2);
                hop.set(withRepeat(withTiming(1, { duration: HOP_HALF_MS }), hops, true));
            }
            timer = setTimeout(() => {
                setWalkRate(0);
                facing.set(1);
                onArrive?.();
            }, duration);
        };

        // 쉬었다가, 하던 액션(스트레칭 등)이 끝나 기본 자세로 돌아오면 다음 자리로 출발한다.
        const wander = () => {
            timer = setTimeout(
                () => {
                    pendingWalk.current = () => walkTo(randomWanderSpot(), WANDER_SPEED, wander);
                },
                randomBetween(WANDER_PAUSE_MS.min, WANDER_PAUSE_MS.max),
            );
        };

        // 정해진 자리(선반 앞·가운데)로 먼저 걸어가고, 가운데면 거기서부터 돌아다닌다.
        // (말풍선·고민으로 멈출 때도 가운데로 걸어 돌아온 뒤 말하거나 고민한다) 사용자가 시킨 이동이라 액션이 끝나길 기다리지 않는다.
        timer = setTimeout(
            () =>
                walkTo(CHARACTER_SPOTS[spot], SPOT_SPEED, () => {
                    setHasArrived(true);
                    if (canWander) wander();
                }),
            0,
        );
        return () => {
            clearTimeout(timer);
            pendingWalk.current = null;
            setWalkRate(0);
            setHasArrived(false);
            hop.set(withTiming(0, { duration: HOP_HALF_MS }));
        };
    }, [spot, canWander, hasWalkSheet, posX, posY, posScale, hop, facing]);

    const characterStyle = useAnimatedStyle(() => ({
        left: posX.get() * unit,
        top: posY.get() * unit,
        transform: [{ scale: posScale.get() }],
    }));

    // 통통 튀어 떠오르면 바닥 그림자가 조금 작아진다.
    const shadowStyle = useAnimatedStyle(() => ({
        transform: [{ scale: 1 - hop.get() * 0.15 }],
    }));

    const spriteMotionStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: -hop.get() * HOP_HEIGHT * unit }, { scaleX: facing.get() }],
    }));

    const box = CHARACTER_BOX * unit;

    return (
        <View style={{ width, height: ROOM_SIZE.height * unit }}>
            <Image
                source={ROOM_IMAGE}
                className="absolute inset-0 h-full w-full"
                resizeMode="contain"
                accessibilityIgnoresInvertColors
            />

            {isAtShelf && (
                <Animated.View
                    entering={FadeIn.duration(200)}
                    exiting={FadeOut.duration(150)}
                    className="rounded-full border-2 border-primary-300"
                    style={{
                        position: 'absolute',
                        left: SHELF_RING.x * unit,
                        top: SHELF_RING.y * unit,
                        width: SHELF_RING.size * unit,
                        height: SHELF_RING.size * unit,
                        boxShadow: `0px 0px 0px 6px ${withAlpha(colors.primary[300], 0.25)}`,
                    }}
                />
            )}

            {/* 초불이 묶음: 크기를 줄일 때 왼쪽 위를 기준으로 줄인다. */}
            <Animated.View
                pointerEvents="none"
                style={[
                    { position: 'absolute', width: box, height: box, transformOrigin: 'left top' },
                    characterStyle,
                ]}
            >
                <Svg width={box} height={box} style={{ position: 'absolute' }}>
                    <Defs>
                        <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                            <Stop offset="0" stopColor={HALO_COLOR[halo]} stopOpacity={0.55} />
                            <Stop offset="1" stopColor={HALO_COLOR[halo]} stopOpacity={0} />
                        </RadialGradient>
                    </Defs>
                    <Rect width={box} height={box} fill="url(#halo)" />
                </Svg>
                <Animated.View
                    style={[
                        {
                            position: 'absolute',
                            left: CHARACTER_SHADOW.x * unit,
                            top: CHARACTER_SHADOW.y * unit,
                            width: CHARACTER_SHADOW.width * unit,
                            height: CHARACTER_SHADOW.height * unit,
                        },
                        shadowStyle,
                    ]}
                >
                    <Svg width="100%" height="100%">
                        <Defs>
                            <RadialGradient id="shadow" cx="50%" cy="50%" r="50%">
                                <Stop
                                    offset="0"
                                    stopColor={colors.primary[900]}
                                    stopOpacity={0.3}
                                />
                                <Stop offset="1" stopColor={colors.primary[900]} stopOpacity={0} />
                            </RadialGradient>
                        </Defs>
                        <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#shadow)" />
                    </Svg>
                </Animated.View>
                <Animated.View
                    style={[
                        {
                            position: 'absolute',
                            left: CHARACTER_SPRITE.x * unit,
                            top: CHARACTER_SPRITE.y * unit,
                        },
                        spriteMotionStyle,
                    ]}
                >
                    <MascotSprite
                        state={mascotState}
                        mood={mascotMood}
                        offline={offline}
                        size={CHARACTER_SPRITE.size * unit}
                        playbackRate={walkRate || 1}
                        onActionEnd={handleActionEnd}
                    />
                </Animated.View>
            </Animated.View>

            {!isAtShelf &&
                !centerMessage &&
                !isThinking &&
                labels.map((item) => (
                    <View
                        key={item.object}
                        style={{
                            position: 'absolute',
                            left: getLabelLeft(item.object),
                            top: OBJECT_SPOTS[item.object].y * unit,
                        }}
                        onLayout={(event) => {
                            const measured = event.nativeEvent.layout.width;
                            setLabelWidths((prev) =>
                                prev[item.object] === measured
                                    ? prev
                                    : { ...prev, [item.object]: measured },
                            );
                        }}
                    >
                        <Animated.View
                            entering={FadeIn.duration(200)}
                            exiting={FadeOut.duration(150)}
                        >
                            <RoomLabel
                                label={item.label}
                                hasDot={item.hasDot}
                                accessibilityHint={item.accessibilityHint}
                                onPress={() => onPressObject(item.object)}
                            />
                        </Animated.View>
                    </View>
                ))}

            {hasArrived && centerMessage && (
                <SpeechBubble
                    // 문장이 바뀌면 다시 나타나게 한다.
                    key={centerMessage}
                    message={centerMessage}
                    onTyped={() => setTypedMessage(centerMessage)}
                    tailLeft={
                        (CHARACTER_SPOTS.center.x +
                            CHARACTER_FEET.x * CHARACTER_SPOTS.center.scale -
                            CENTER_BUBBLE.x) *
                        unit
                    }
                    maxHeight={(CENTER_BUBBLE.maxBottom - CENTER_BUBBLE.y) * unit}
                    style={{
                        position: 'absolute',
                        left: CENTER_BUBBLE.x * unit,
                        top: CENTER_BUBBLE.y * unit,
                        width: Math.min(CENTER_BUBBLE.width, width - CENTER_BUBBLE.x * unit - 16),
                    }}
                />
            )}

            {hasArrived && isAtShelf && shelfMessage && (
                <SpeechBubble
                    key={shelfMessage}
                    message={shelfMessage}
                    onTyped={() => setTypedMessage(shelfMessage)}
                    tailLeft={SHELF_BUBBLE.tailLeft}
                    style={{
                        position: 'absolute',
                        left: SHELF_BUBBLE.x * unit,
                        top: SHELF_BUBBLE.y * unit,
                        width: Math.min(SHELF_BUBBLE.width, width - SHELF_BUBBLE.x * unit - 16),
                    }}
                />
            )}
        </View>
    );
}
