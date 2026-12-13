import { Pressable, View } from 'react-native';

import { withAlpha } from '@/lib/color';
import { AppText } from '@/shared/components/ui/AppText';
import { Mascot } from '@/shared/components/ui/Mascot';
import { colors } from '@/styles/tokens';

/** 미션 카드 그림자 (시안 0 8 12 primary-900 14%) */
const CARD_SHADOW = `0px 8px 12px 0px ${withAlpha(colors.primary[900], 0.14)}`;

interface TutorialMissionCardProps {
    title: string;
    onSkip: () => void;
}

/** 체험 미션 카드 (시안 Tutorial/MissionCard) */
export function TutorialMissionCard({ title, onSkip }: TutorialMissionCardProps) {
    return (
        <View
            className="flex-row items-start gap-2.5 rounded-16 border border-primary-100 bg-white px-3.5 py-3"
            style={{ boxShadow: CARD_SHADOW }}
            accessibilityLiveRegion="polite"
        >
            <Mascot className="h-11 w-12" />
            <View className="flex-1 gap-[3px]">
                <View className="flex-row items-center justify-between">
                    <AppText className="font-bold text-11 text-primary-700">
                        미션 · 직접 해보기
                    </AppText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="체험 건너뛰기"
                        hitSlop={14}
                        onPress={onSkip}
                        className="active:opacity-60"
                    >
                        <AppText className="text-12 text-ink-sub">건너뛰기</AppText>
                    </Pressable>
                </View>
                <AppText className="font-bold text-15 leading-[21px]">{title}</AppText>
                <AppText className="text-12 text-ink-sub">
                    연습이라 실제 돈은 움직이지 않아요
                </AppText>
            </View>
        </View>
    );
}
