import { ActivityIndicator, View } from 'react-native';

import { AppText } from '@/shared/components/ui/AppText';
import { Card } from '@/shared/components/ui/Card';
import { Mascot } from '@/shared/components/ui/Mascot';
import { colors } from '@/styles/tokens';

interface AllocationReasonCardProps {
    /** 추천 이유. null이면 AI 제안을 기다리는 중 */
    reason: string | null;
}

/** 06 'AI 제안' 추천 이유. 리포트 '에이전트의 한 달 정리' 카드와 같은 모양 */
export function AllocationReasonCard({ reason }: AllocationReasonCardProps) {
    return (
        <Card variant="tinted" className="mt-4 border border-primary-100">
            <View className="flex-row items-center gap-2">
                <Mascot pose="head-basic" className="h-8 w-8" />
                <AppText className="font-semibold text-13 text-primary-700">
                    초불이가 이렇게 나눴어요
                </AppText>
            </View>
            {reason === null ? (
                <View className="mt-3 flex-row items-center gap-2" accessibilityLiveRegion="polite">
                    <ActivityIndicator size="small" color={colors.primary[700]} />
                    <AppText className="text-15 text-ink-sub">초불이가 분배하고 있어요</AppText>
                </View>
            ) : (
                <AppText className="mt-3 text-15 leading-[23px]" accessibilityLiveRegion="polite">
                    {reason}
                </AppText>
            )}
        </Card>
    );
}
