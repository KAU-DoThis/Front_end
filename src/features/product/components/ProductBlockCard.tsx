import { View } from 'react-native';

import { formatAmount } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { Card } from '@/shared/components/ui/Card';
import { MiniBeaker } from '@/shared/components/ui/MiniBeaker';

import type { ProductComparison } from '@/features/product/types/product';

interface ProductBlockCardProps {
    comparison: ProductComparison;
}

/** 블록 요약: 고른 블록의 비커 + 남은 금액·기한 + 매달 넣을 금액 (시안 19 상단 카드) */
export function ProductBlockCard({ comparison }: ProductBlockCardProps) {
    const { block, amountLabel, periodLabel, monthlyAmount } = comparison;

    return (
        <Card className="flex-row items-center gap-3">
            <MiniBeaker color={block.color} status={block.status} fillRate={block.fillRate} />
            <View className="flex-1">
                <AppText numberOfLines={1} className="font-bold text-15">
                    {block.name}
                </AppText>
                <AppText className="mt-0.5 text-13 text-ink-sub">{amountLabel}</AppText>
                {periodLabel && (
                    <AppText className="mt-0.5 text-13 text-ink-sub">{periodLabel}</AppText>
                )}
            </View>
            {monthlyAmount !== null && (
                <View className="items-end">
                    <AppText className="text-11 text-ink-sub">매달</AppText>
                    <AppText className="mt-0.5 font-bold text-15">
                        {`약 ${formatAmount(monthlyAmount)}`}
                    </AppText>
                </View>
            )}
        </Card>
    );
}
