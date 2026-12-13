import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { withAlpha } from '@/lib/color';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { colors } from '@/styles/tokens';

/** 카드 그림자 (시안 0 14 32 primary-900 22%) */
const CARD_SHADOW = `0px 14px 32px 0px ${withAlpha(colors.primary[900], 0.22)}`;

interface AnalysisDoneCardProps {
    onContinue: () => void;
    onGoToBlocks: () => void;
}

/** 00-5-9 체험 중에 계좌 분석이 끝났을 때 위에 뜨는 카드 */
export function AnalysisDoneCard({ onContinue, onGoToBlocks }: AnalysisDoneCardProps) {
    return (
        <Animated.View
            entering={FadeInUp.duration(220)}
            accessibilityLiveRegion="polite"
            className="gap-3 rounded-24 border-1.5 border-primary-300 bg-white p-3.5"
            style={{ boxShadow: CARD_SHADOW }}
        >
            <View className="flex-row items-center gap-2.5">
                <Mascot pose="head-happy" className="h-12 w-10" />
                <View className="gap-0.5">
                    <AppText className="font-bold text-16">계좌 분석이 끝났어요!</AppText>
                    <AppText className="text-12 text-ink-sub">
                        3개월 거래로 만든 내 블록이 준비됐어요
                    </AppText>
                </View>
            </View>
            <View className="flex-row gap-2">
                <Button
                    title="체험 마저 하기"
                    variant="secondary"
                    size="md"
                    className="flex-1"
                    onPress={onContinue}
                />
                <Button
                    title="내 블록 보러가기"
                    size="md"
                    className="flex-1"
                    onPress={onGoToBlocks}
                />
            </View>
        </Animated.View>
    );
}

/** 00-5-10 위쪽 완료 칩 아래 툴팁: 튜토리얼 중에도 언제든 누를 수 있어요 */
export function AnalysisDoneChipTooltip() {
    return (
        <Animated.View entering={FadeInUp.duration(220)} pointerEvents="none" className="items-end">
            {/* 꼬리: 칩 가운데를 가리킨다. */}
            <View className="mr-[60px] h-3 w-3 translate-y-1.5 rotate-45 bg-white" />
            <View
                className="rounded-12 bg-white px-3 py-2"
                style={{ boxShadow: `0px 6px 8px 0px ${withAlpha(colors.primary[900], 0.2)}` }}
            >
                <AppText className="font-semibold text-12">
                    튜토리얼 중에도 언제든 누를 수 있어요
                </AppText>
            </View>
        </Animated.View>
    );
}
