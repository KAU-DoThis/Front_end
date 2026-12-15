import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatAmount, formatMonthDay, formatRelativeDateTime } from '@/lib/format';
import { ListRow } from '@/shared/components/ui/ListRow';
import { SuggestionCard } from '@/shared/components/ui/SuggestionCard';

import type { SpendingBlockDetail } from '@/features/block/types/blockDetail';

import { BlockDetailList, InfoLine } from './BlockDetailSection';
import { BlockHeroCard } from './BlockHeroCard';
import { BlockStatRow } from './BlockStatRow';
import { BurnRateCard } from './BurnRateCard';

/** "10월 1일 ~ 31일" — 같은 달이면 뒤쪽 월을 뺀다. */
function formatPeriod(startDate: string, endDate: string) {
    const isSameMonth = startDate.slice(0, 7) === endDate.slice(0, 7);
    const end = isSameMonth ? `${Number(endDate.slice(8, 10))}일` : formatMonthDay(endDate);
    return `${formatMonthDay(startDate)} ~ ${end}`;
}

const won = (amount: number) => formatAmount(amount, { showUnit: false });

interface SpendingDetailContentProps {
    detail: SpendingBlockDetail;
    /** '다른 블록에서 채우기' → 03-2 자금 이동 시트 */
    onFillFromOther: () => void;
}

/** 02 블록 상세 · 사용형 (생활비) */
export function SpendingDetailContent({ detail, onFillFromOther }: SpendingDetailContentProps) {
    const { block, today } = detail;
    const { t } = useTranslation();

    return (
        <View>
            <BlockHeroCard
                block={block}
                statusReason={detail.statusReason}
                amountLabel="남은 금액"
                total={detail.allocatedAmount}
                footerLeft={`${formatPeriod(detail.periodStartDate, detail.periodEndDate)}  ${block.fillRate}% 남음`}
                footerRight={`${detail.remainingDays}일 남음`}
            />
            <View className="mt-3">
                <BlockStatRow
                    stats={[
                        { label: '오늘 가능', value: won(today.available) },
                        { label: '오늘 씀', value: won(today.spent) },
                        { label: '오늘 남음', value: won(today.remaining) },
                    ]}
                />
            </View>
            {detail.burnRate && (
                <View className="mt-3">
                    <BurnRateCard
                        burnRate={detail.burnRate}
                        periodStartDate={detail.periodStartDate}
                    />
                </View>
            )}
            {detail.explanation && (
                <SuggestionCard
                    className="mt-3"
                    title={t(
                        block.status === 'DANGER'
                            ? 'block.whyStatus.DANGER'
                            : 'block.whyStatus.CAUTION',
                    )}
                    message={detail.explanation}
                    actions={[
                        {
                            title: '절약 제안 보기',
                            variant: 'secondary',
                            // TODO: 절약 후보 화면이 생기면 그쪽으로 보낸다. 지금은 절약 탭을 연다. (리포트·소비 분석과 같음)
                            onPress: () => router.push('/saving'),
                        },
                        {
                            title: '다른 블록에서 채우기',
                            variant: 'primary',
                            onPress: onFillFromOther,
                        },
                    ]}
                />
            )}
            {detail.ruleText && (
                <View className="mt-4">
                    <InfoLine title="규칙" value={detail.ruleText} />
                </View>
            )}
            <BlockDetailList
                title="최근 거래"
                more={{
                    label: `${block.name} 거래 전체 보기`,
                    href: {
                        pathname: '/transactions',
                        params: { blockId: block.blockId, returnBlockId: block.blockId },
                    },
                }}
            >
                {detail.recentTransactions.map((transaction, index) => (
                    <ListRow
                        key={transaction.transactionId}
                        title={transaction.merchantOrPayee ?? '알 수 없는 거래'}
                        subtitle={[
                            transaction.categoryName,
                            formatRelativeDateTime(transaction.occurredAt),
                        ]
                            .filter(Boolean)
                            .join('  ')}
                        tag={transaction.contextTag ?? undefined}
                        amount={
                            transaction.direction === 'OUT'
                                ? -transaction.amount
                                : transaction.amount
                        }
                        amountTone={transaction.direction === 'IN' ? 'up' : 'default'}
                        isLast={index === detail.recentTransactions.length - 1}
                    />
                ))}
            </BlockDetailList>
        </View>
    );
}
