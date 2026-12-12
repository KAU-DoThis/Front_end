import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
    Easing,
    cancelAnimation,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { withAlpha } from '@/lib/color';
import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { ONBOARDING_STEP, ONBOARDING_TOTAL_STEPS } from '@/shared/constants/onboarding';
import { colors } from '@/styles/tokens';

/** 완료 칩 바깥 고리 (시안 0 0 0 4 primary-600 20%) */
const DONE_RING = `0px 0px 0px 4px ${withAlpha(colors.primary[600], 0.2)}`;

interface TutorialTopBarProps {
    /** 계좌 분석 진행률 0~100 */
    progress: number;
    isDone: boolean;
    /** 완료 칩을 잠시 누를 수 없게 한다. (성공 시트가 열린 동안) */
    isDoneDisabled?: boolean;
    /** 완료 칩을 눌렀을 때 (내 블록 보러가기) */
    onPressDone: () => void;
}

/** 튜토리얼 위쪽 줄: 온보딩 단계 + 계좌 분석 칩 (시안 Tutorial/TopBar · 진행 중 / 완료) */
export function TutorialTopBar({
    progress,
    isDone,
    isDoneDisabled = false,
    onPressDone,
}: TutorialTopBarProps) {
    const step = ONBOARDING_STEP.TUTORIAL;

    return (
        <View className="h-14 flex-row items-center justify-between border-b border-line-soft bg-white pl-5 pr-4">
            <View
                className="flex-row items-center gap-2"
                accessible
                accessibilityLabel={`${ONBOARDING_TOTAL_STEPS}단계 중 ${step}단계`}
            >
                <View className="flex-row gap-1">
                    {Array.from({ length: ONBOARDING_TOTAL_STEPS }, (_, index) => (
                        <View
                            key={index}
                            className={cn(
                                'h-1 w-4.5 rounded-full',
                                index < step ? 'bg-primary-600' : 'bg-primary-100',
                            )}
                        />
                    ))}
                </View>
                <AppText className="text-12 text-ink-sub" importantForAccessibility="no">
                    {`${step} / ${ONBOARDING_TOTAL_STEPS}`}
                </AppText>
            </View>

            {isDone ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="분석 완료, 내 블록 보기"
                    accessibilityState={{ disabled: isDoneDisabled }}
                    disabled={isDoneDisabled}
                    onPress={onPressDone}
                    hitSlop={6}
                    className="h-8 flex-row items-center gap-[5px] rounded-16 bg-primary-700 pl-[11px] pr-2.5 active:bg-primary-800"
                    style={{ boxShadow: DONE_RING }}
                >
                    <Svg width={14} height={14} viewBox="0 0 14 14">
                        <Circle cx={7} cy={7} r={6} fill={colors.primary[300]} />
                        <Path
                            d="M4.3 7.2L6.2 9L9.7 5.4"
                            stroke={colors.primary[900]}
                            strokeWidth={1.6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                        />
                    </Svg>
                    <AppText className="font-bold text-12 text-white">
                        분석 완료 · 내 블록 보기
                    </AppText>
                    <Svg width={12} height={12} viewBox="0 0 12 12">
                        <Path
                            d="M4.5 2.5L8 6L4.5 9.5"
                            stroke={colors.white}
                            strokeWidth={1.6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                        />
                    </Svg>
                </Pressable>
            ) : (
                <View
                    accessible
                    accessibilityLabel={`계좌 분석 중 ${progress}%`}
                    className="h-8 flex-row items-center gap-1.5 overflow-hidden rounded-16 border border-primary-100 bg-surface-app pl-2.5 pr-3"
                >
                    {/* 진행 채움: 폭 = 진행률 */}
                    <View
                        className="absolute bottom-0 left-0 top-0 bg-primary-50"
                        style={{ width: `${progress}%` }}
                    />
                    <ArcSpinner size={14} />
                    <AppText className="font-semibold text-12">계좌 분석 중</AppText>
                    <AppText className="font-bold text-12 text-primary-700">{progress}%</AppText>
                </View>
            )}
        </View>
    );
}

interface ArcSpinnerProps {
    size: number;
}

/** 돌아가는 호 (시안 spinner). 동작 줄이기면 멈춰 둔다. */
export function ArcSpinner({ size }: ArcSpinnerProps) {
    const rotation = useSharedValue(0);
    const isReducedMotion = useReducedMotion();

    useEffect(() => {
        if (isReducedMotion) {
            return;
        }
        rotation.set(
            withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false),
        );
        return () => cancelAnimation(rotation);
    }, [isReducedMotion, rotation]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotation.get()}deg` }],
    }));

    return (
        <Animated.View style={[{ width: size, height: size }, animatedStyle]}>
            <Svg width={size} height={size} viewBox="0 0 14 14">
                <Circle
                    cx={7}
                    cy={7}
                    r={5.5}
                    stroke={colors.primary[100]}
                    strokeWidth={2}
                    fill="none"
                />
                <Path
                    d="M7 1.5A5.5 5.5 0 0 1 12.5 7"
                    stroke={colors.primary[700]}
                    strokeWidth={2}
                    strokeLinecap="round"
                    fill="none"
                />
            </Svg>
        </Animated.View>
    );
}
