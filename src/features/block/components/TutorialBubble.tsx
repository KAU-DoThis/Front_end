import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { withAlpha } from '@/lib/color';
import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { colors } from '@/styles/tokens';

/** 말풍선 그림자 (시안 0 10 15 25%) */
const BUBBLE_SHADOW = `0px 10px 15px 0px ${withAlpha(colors.primary[900], 0.25)}`;

/** 강조(청록 굵은 글씨)가 섞인 문장. 문자열은 그대로, [문자열]은 강조로 그린다. */
export type TutorialRichText = (string | [string])[];

export function RichText({ parts, className }: { parts: TutorialRichText; className?: string }) {
    return (
        <AppText className={className}>
            {parts.map((part, index) =>
                typeof part === 'string' ? (
                    part
                ) : (
                    <AppText key={index} className={cn(className, 'font-bold text-primary-700')}>
                        {part[0]}
                    </AppText>
                ),
            )}
        </AppText>
    );
}

export interface TutorialBubbleAction {
    title: string;
    onPress: () => void;
}

interface TutorialBubbleProps {
    /** 머리 줄 왼쪽 (기본: 초불이) */
    speaker?: string;
    /** 머리 줄 오른쪽 (예: 기능 1 · 블록  1/3) */
    stepLabel: string;
    body: TutorialRichText;
    /** 단계 점 (기능 1의 세 단계에서만) */
    dots?: { count: number; index: number };
    /** 안전 · 주의 · 위험 칩 (물 높이 설명) */
    hasStatusChips?: boolean;
    primaryAction?: TutorialBubbleAction;
    secondaryAction?: TutorialBubbleAction;
    /** 꼬리 가운데의 왼쪽 거리. 없으면 가운데 */
    tailLeft?: number;
    style?: StyleProp<ViewStyle>;
}

/** 초불이 말풍선 (시안 Tutorial/Bubble). 꼬리는 아래쪽, 말하는 초불이를 가리킨다. */
export function TutorialBubble({
    speaker = '초불이',
    stepLabel,
    body,
    dots,
    hasStatusChips = false,
    primaryAction,
    secondaryAction,
    tailLeft,
    style,
}: TutorialBubbleProps) {
    const hasActions = !!primaryAction || !!secondaryAction;

    return (
        <Animated.View
            entering={FadeIn.duration(200)}
            style={style}
            accessibilityLiveRegion="polite"
        >
            <View
                className={cn(
                    'gap-1.5 rounded-24 bg-white px-4.5 pt-3.5',
                    hasActions ? 'pb-4' : 'pb-3.5',
                )}
                style={{ boxShadow: BUBBLE_SHADOW }}
            >
                <View className="flex-row items-center justify-between">
                    <AppText className="font-bold text-12 text-primary-700">{speaker}</AppText>
                    <AppText className="text-11 text-ink-sub">{stepLabel}</AppText>
                </View>
                <RichText parts={body} className="text-16 leading-6" />
                {hasStatusChips && (
                    <View className="flex-row gap-1.5">
                        <StatusTag status="SAFE" className="bg-primary-50" />
                        <StatusTag status="CAUTION" />
                        <StatusTag status="DANGER" />
                    </View>
                )}
                {dots && (
                    <View className="flex-row gap-1">
                        {Array.from({ length: dots.count }, (_, index) => (
                            <View
                                key={index}
                                className={cn(
                                    'h-1 rounded-full',
                                    index === dots.index ? 'w-4 bg-primary-700' : 'w-1.5 bg-line',
                                )}
                            />
                        ))}
                    </View>
                )}
                {hasActions && (
                    <View className="flex-row gap-2">
                        {primaryAction && (
                            <Button
                                title={primaryAction.title}
                                size="md"
                                className="flex-1"
                                onPress={primaryAction.onPress}
                            />
                        )}
                        {secondaryAction && (
                            <Button
                                title={secondaryAction.title}
                                variant="secondary"
                                size="md"
                                onPress={secondaryAction.onPress}
                            />
                        )}
                    </View>
                )}
            </View>
            {/* 꼬리: 45도 돌린 정사각형의 아래 반쪽 */}
            <View
                className={cn(
                    'absolute -bottom-1.5 h-3.5 w-3.5 rotate-45 bg-white',
                    tailLeft === undefined && 'self-center',
                )}
                style={tailLeft === undefined ? undefined : { left: tailLeft - 7 }}
            />
        </Animated.View>
    );
}
