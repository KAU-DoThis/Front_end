import { useEffect, useState } from 'react';
import { Image, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    cancelAnimation,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

/** dive 물안경 끼고 잠수 · float 튜브 끼고 둥둥 (둘 다 위에서 내려다본 모습) */
export type BeakerEasterEggKind = 'dive' | 'float';

/**
 * 이스터에그 시트 (가로 8열, 2~3프레임 · 4fps 예정)
 * TODO: 건하에게 egg_dive · egg_float 시트를 받으면 source·frames·fps를 sprites.json 값으로 바꾼다.
 * 지금은 초불이 얼굴 그림 한 장을 임시로 쓴다.
 */
const EGG_SHEETS: Record<
    BeakerEasterEggKind,
    { source: ImageSourcePropType; frames: number; fps: number }
> = {
    dive: { source: require('@/assets/images/agent/chobul-head-basic.png'), frames: 1, fps: 4 },
    float: { source: require('@/assets/images/agent/chobul-head-happy.png'), frames: 1, fps: 4 },
};
const SHEET_COLUMNS = 8;

/** 초불이 한 변 (px). 물 면이 이보다 넉넉해야 나온다. (features/block/utils/beakerEasterEgg의 최소 물 높이와 맞춘다) */
const EGG_SIZE = 44;
/** 물결이 출렁이는 윗부분과 비커 가장자리는 피한다. */
const WAVE_TOP = 12;
const EDGE = 6;
/** 다음 자리로 떠가는 시간 */
const DRIFT_MS = { min: 2500, max: 4000 } as const;
/** 떠다닐 수 있는 최소 거리 (위아래·좌우) */
const MIN_DRIFT = 8;
/** 이보다 좁은 물 면에서는 떠다닐 자리가 없어 띄우지 않는다. (등장 조건도 이 값을 쓴다) */
export const EGG_MIN_WATER_HEIGHT = WAVE_TOP + EGG_SIZE + EDGE + MIN_DRIFT;
const EGG_MIN_WATER_WIDTH = EDGE * 2 + EGG_SIZE + MIN_DRIFT;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

interface BeakerEasterEggProps {
    kind: BeakerEasterEggKind;
    /** 물 높이 0~100. 물이 찬 면 안에서만 떠다닌다. */
    rate: number;
}

/**
 * 비커 물속 초불이 (방 엔진과 별개인 간단한 재생기)
 * 물이 찬 면 안에서 천천히 떠다닌다. 튜브는 살랑살랑 돌고, 잠수는 위아래로 흔들리며 물빛에 살짝 비친다.
 * 동작 줄이기면 부르는 쪽에서 띄우지 않는다. 장식이라 스크린 리더는 읽지 않는다.
 */
export function BeakerEasterEgg({ kind, rate }: BeakerEasterEggProps) {
    const [area, setArea] = useState({ width: 0, height: 0 });
    const x = useSharedValue(0);
    const y = useSharedValue(0);
    const sway = useSharedValue(0);
    const frame = useFrame(kind);

    useEffect(() => {
        const maxX = area.width - EGG_SIZE - EDGE;
        const maxY = area.height - EGG_SIZE - EDGE;
        if (area.width < EGG_MIN_WATER_WIDTH || area.height < EGG_MIN_WATER_HEIGHT) return;
        const pick = () => ({ x: randomBetween(EDGE, maxX), y: randomBetween(WAVE_TOP, maxY) });

        const start = pick();
        x.set(start.x);
        y.set(start.y);
        let timer: ReturnType<typeof setTimeout>;
        const drift = () => {
            const next = pick();
            const duration = randomBetween(DRIFT_MS.min, DRIFT_MS.max);
            const easing = Easing.inOut(Easing.sin);
            x.set(withTiming(next.x, { duration, easing }));
            y.set(withTiming(next.y, { duration, easing }));
            timer = setTimeout(drift, duration);
        };
        drift();
        sway.set(
            withRepeat(
                withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
                -1,
                true,
            ),
        );
        return () => {
            clearTimeout(timer);
            cancelAnimation(x);
            cancelAnimation(y);
            cancelAnimation(sway);
        };
    }, [area, x, y, sway]);

    const eggStyle = useAnimatedStyle(() =>
        kind === 'float'
            ? {
                  transform: [
                      { translateX: x.get() },
                      { translateY: y.get() },
                      { rotate: `${sway.get() * 16 - 8}deg` },
                  ],
              }
            : {
                  transform: [{ translateX: x.get() }, { translateY: y.get() + sway.get() * 4 }],
              },
    );

    const sheet = EGG_SHEETS[kind];
    const rows = Math.ceil(sheet.frames / SHEET_COLUMNS);
    const isReady = area.width >= EGG_MIN_WATER_WIDTH && area.height >= EGG_MIN_WATER_HEIGHT;

    return (
        <Animated.View
            pointerEvents="none"
            entering={FadeIn.duration(400)}
            exiting={FadeOut.duration(400)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${rate}%` }}
            onLayout={(event: LayoutChangeEvent) => {
                const { width, height } = event.nativeEvent.layout;
                setArea((prev) =>
                    prev.width === width && prev.height === height ? prev : { width, height },
                );
            }}
        >
            {isReady && (
                <Animated.View
                    style={[
                        {
                            position: 'absolute',
                            width: EGG_SIZE,
                            height: EGG_SIZE,
                            overflow: 'hidden',
                            // 잠수는 물속이라 물빛에 살짝 묻힌다.
                            opacity: kind === 'dive' ? 0.85 : 1,
                        },
                        eggStyle,
                    ]}
                >
                    <Image
                        source={sheet.source}
                        fadeDuration={0}
                        accessibilityIgnoresInvertColors
                        style={{
                            position: 'absolute',
                            width: sheet.frames > 1 ? EGG_SIZE * SHEET_COLUMNS : EGG_SIZE,
                            height: EGG_SIZE * rows,
                            left: -(frame % SHEET_COLUMNS) * EGG_SIZE,
                            top: -Math.floor(frame / SHEET_COLUMNS) * EGG_SIZE,
                        }}
                        resizeMode="contain"
                    />
                </Animated.View>
            )}
        </Animated.View>
    );
}

/** 시트 프레임을 fps에 맞춰 돌린다. (한 장이면 0에 머문다) */
function useFrame(kind: BeakerEasterEggKind) {
    const { frames, fps } = EGG_SHEETS[kind];
    const [frame, setFrame] = useState(0);
    useEffect(() => {
        if (frames <= 1) return;
        const timer = setInterval(() => setFrame((prev) => (prev + 1) % frames), 1000 / fps);
        return () => clearInterval(timer);
    }, [frames, fps]);
    return frame % frames;
}
