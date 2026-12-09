import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { Card } from '@/shared/components/ui/Card';
import { LineChart } from '@/shared/components/ui/LineChart';
import { colors } from '@/styles/tokens';

import type { SpendingBlockDetail } from '@/features/block/types/blockDetail';

interface BurnRateCardProps {
    burnRate: NonNullable<SpendingBlockDetail['burnRate']>;
}

/** 소진 속도: 지난달 누적 사용(연한 선)과 이번 달 누적 사용(진한 선)을 같은 날끼리 비교 (시안 02) */
export function BurnRateCard({ burnRate }: BurnRateCardProps) {
    const { diffPercent, paceText, spentAmount, plannedAmount, totalDays, actual, previous } =
        burnRate;
    const amounts = [...actual, ...(previous ?? [])].map((point) => point.amount);
    // 두 기간 일수가 달라도(28~31일) 경과 일수 그대로 두고 긴 쪽에 x축을 맞춘다.
    const lastDay = Math.max(totalDays, previous?.[previous.length - 1]?.day ?? 0);

    return (
        <Card>
            <View className="flex-row items-center justify-between">
                <AppText className="font-bold text-15">소진 속도</AppText>
                {paceText !== '' && (
                    <AppText
                        className={cn(
                            'font-semibold text-12',
                            diffPercent > 0 ? 'text-caution-soft-text' : 'text-primary-700',
                        )}
                    >
                        {paceText}
                    </AppText>
                )}
            </View>
            <View className="mt-3">
                <LineChart
                    height={96}
                    xDomain={[0, lastDay]}
                    yMax={Math.max(plannedAmount, ...amounts)}
                    series={[
                        ...(previous
                            ? [
                                  {
                                      points: previous.map((point) => ({
                                          x: point.day,
                                          y: point.amount,
                                      })),
                                      color: colors.primary[100],
                                      width: 3,
                                  },
                              ]
                            : []),
                        {
                            points: actual.map((point) => ({ x: point.day, y: point.amount })),
                            color: colors.primary[600],
                            width: 2.5,
                            endDot: 'filled',
                            dropLine: true,
                        },
                    ]}
                />
            </View>
            <View className="mt-2 flex-row items-center gap-1.5">
                <View className="h-[3px] w-3.5 rounded-full bg-primary-600" />
                <AppText className="mr-3 text-12 text-ink-sub">
                    이번 달 {formatAmount(spentAmount)}
                </AppText>
                {previous && (
                    <>
                        <View className="h-[3px] w-3.5 rounded-full bg-primary-100" />
                        <AppText className="text-12 text-ink-sub">지난달</AppText>
                    </>
                )}
            </View>
            {!previous && (
                <AppText className="mt-1 text-12 text-ink-sub">
                    지난달 기록이 쌓이면 같은 날끼리 비교해 드려요
                </AppText>
            )}
        </Card>
    );
}
