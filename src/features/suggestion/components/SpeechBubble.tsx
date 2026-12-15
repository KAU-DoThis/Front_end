import { useEffect, useState } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { withAlpha } from '@/lib/color';
import { AppText } from '@/shared/components/ui/AppText';
import { colors } from '@/styles/tokens';

import { hangulTypingFrames } from '@/features/suggestion/utils/hangulTyping';

/** 방 그림 위에 뜨는 카드 그림자 (시안 0 4 14 primary-900 22%) */
const BUBBLE_SHADOW = `0px 4px 14px 0px ${withAlpha(colors.primary[900], 0.22)}`;

/** 자음·모음 하나를 치는 간격 */
const TYPING_INTERVAL_MS = 22;

interface SpeechBubbleProps {
    message: string;
    /** 꼬리 가운데의 왼쪽 거리 (px) */
    tailLeft: number;
    className?: string;
    style?: StyleProp<ViewStyle>;
    /** 문장이 다 나오면 한 번 불린다. (초불이 talking이 끝나는 때) */
    onTyped?: () => void;
    /** 말풍선(꼬리 뺀) 최대 높이. 넘치면 안에서 스크롤한다. */
    maxHeight?: number;
}

/**
 * 초불이 말풍선 (아래쪽 꼬리). 나타날 때 200ms 동안 흐릿한 상태에서 또렷해진다.
 * 문장은 키보드로 치듯 자음·모음을 하나씩 더해 나온다. (ㄷ → 다 → 달 → 닭) (동작 줄이기면 한 번에) 문장이 바뀌면 key를 바꿔 다시 그린다.
 */
export function SpeechBubble({
    message,
    tailLeft,
    className,
    style,
    onTyped,
    maxHeight,
}: SpeechBubbleProps) {
    const isReducedMotion = useReducedMotion();
    const [frames] = useState(() => hangulTypingFrames(message));
    const [typedCount, setTypedCount] = useState(isReducedMotion ? frames.length : 0);
    const isTyped = typedCount >= frames.length;

    // 한 번 그리는 데 간격보다 오래 걸려도 속도가 처지지 않게, 지난 시간만큼 한꺼번에 친다.
    useEffect(() => {
        if (isReducedMotion) return;
        const startedAt = performance.now();
        const timer = setInterval(() => {
            const count = Math.min(
                frames.length,
                Math.floor((performance.now() - startedAt) / TYPING_INTERVAL_MS),
            );
            setTypedCount(count);
            if (count >= frames.length) clearInterval(timer);
        }, TYPING_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [frames.length, isReducedMotion]);

    // 다 나온 뒤 onTyped가 바뀌면 다시 불릴 수 있으니, 여러 번 불려도 같은 결과가 되게 쓴다.
    useEffect(() => {
        if (isTyped) onTyped?.();
    }, [isTyped, onTyped]);

    return (
        <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            className={className}
            style={style}
            accessibilityLiveRegion="polite"
            accessible
            accessibilityLabel={message}
        >
            <View className="rounded-16 bg-white" style={{ boxShadow: BUBBLE_SHADOW, maxHeight }}>
                {/* 긴 답은 말풍선 안에서 스크롤한다. 스크롤 막대를 늘 보여 더 있다는 걸 알린다. (Android) */}
                <ScrollView
                    style={{ flexGrow: 0 }}
                    contentContainerClassName="px-4 py-3"
                    persistentScrollbar
                >
                    {/* 다 나온 문장 크기로 말풍선을 먼저 잡아 두고, 그 위에 나온 만큼 겹쳐 그린다. */}
                    <AppText className="font-semibold text-15 leading-[22px] opacity-0">
                        {message}
                    </AppText>
                    <AppText className="absolute left-4 right-4 top-3 font-semibold text-15 leading-[22px]">
                        {isTyped ? message : (frames[typedCount - 1] ?? '')}
                    </AppText>
                </ScrollView>
            </View>
            {/* 꼬리: 45도 돌린 정사각형의 아래 반쪽 */}
            <View
                className="absolute -bottom-2 h-4 w-4 rotate-45 bg-white"
                style={{ left: tailLeft - 8 }}
            />
        </Animated.View>
    );
}
