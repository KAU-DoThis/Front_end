import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { formatAmount, formatMonthDay } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { ListRow } from '@/shared/components/ui/ListRow';
import { SuggestionCard } from '@/shared/components/ui/SuggestionCard';
import { colors } from '@/styles/tokens';

import type { GoalBlockDetail } from '@/features/block/types/blockDetail';

import { BlockDetailList, InfoLine } from './BlockDetailSection';
import { BlockHeroCard } from './BlockHeroCard';
import { BlockStatRow } from './BlockStatRow';
import { GoalProjectionCard } from './GoalProjectionCard';

const won = (amount: number) => formatAmount(amount, { showUnit: false });

interface GoalDetailContentProps {
    detail: GoalBlockDetail;
    /** '목표일 미루기' → 블록 수정 시트 (기한 고르기) */
    onPostponeDueDate: () => void;
}

/** 02-1 블록 상세 · 목표형 (여행) */
export function GoalDetailContent({ detail, onPostponeDueDate }: GoalDetailContentProps) {
    const { block, monthly } = detail;
    const { t } = useTranslation();
    const dueDate = block.dueDate;

    return (
        <View>
            <BlockHeroCard
                block={block}
                statusReason={detail.statusReason}
                amountLabel="모은 돈"
                total={detail.targetAmount}
                footerLeft={
                    dueDate
                        ? `${formatMonthDay(dueDate)}까지  ${block.fillRate}% 모음`
                        : `${block.fillRate}% 모음`
                }
                footerRight={detail.daysLeft === null ? '' : `D-${detail.daysLeft}`}
            />
            <View className="mt-3">
                <BlockStatRow
                    stats={[
                        {
                            label: '이번 달 목표',
                            value: monthly.target === null ? '-' : won(monthly.target),
                        },
                        { label: '이번 달 모음', value: won(monthly.saved) },
                        { label: '더 필요', value: won(monthly.remaining) },
                    ]}
                />
            </View>
            {detail.projection && dueDate && (
                <View className="mt-3">
                    <GoalProjectionCard
                        projection={detail.projection}
                        targetAmount={detail.targetAmount}
                        dueDate={dueDate}
                    />
                </View>
            )}
            {detail.explanation && (
                // 절약분 넣기(⑤ 배분)는 해당 작업에서 연결한다.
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
                            title: '목표일 미루기',
                            variant: 'secondary',
                            onPress: onPostponeDueDate,
                        },
                        { title: '절약분 넣기', variant: 'primary' },
                    ]}
                />
            )}
            {/*
              금융상품 비교(19)로 한 번에 간다. 서버가 목표형만 항상 결과를 준다.
              눌러서 다른 화면으로 가는 카드라 홈 AgentBanner와 같은 연초록 카드로 그리고, 위쪽 카드들과 묶어 정보 줄(규칙·들어온 돈)과 나눈다.
            */}
            <Pressable
                accessibilityRole="button"
                accessibilityHint="이 목표에 맞는 적금 비교 화면으로 가요"
                onPress={() =>
                    router.push({
                        pathname: '/product-compare/[blockId]',
                        params: { blockId: String(block.blockId) },
                    })
                }
                className="mt-3 flex-row items-center gap-3 rounded-16 border border-primary-100 bg-primary-50 py-3.5 pl-4 pr-3 active:opacity-80"
            >
                <View className="flex-1 gap-0.5">
                    <AppText className="font-bold text-15 leading-[21px]">
                        이 목표에 맞는 적금 비교
                    </AppText>
                    <AppText className="text-13 leading-[19px] text-ink-sub">
                        목표일 안에 만기가 오는 적금을 모아 봤어요
                    </AppText>
                </View>
                <Icon name="chevron-right" size={18} color={colors.primary[700]} />
            </Pressable>
            {detail.ruleText && (
                <View className="mt-5">
                    <InfoLine title="규칙" value={detail.ruleText} />
                </View>
            )}
            <BlockDetailList
                title="들어온 돈"
                // TODO: 들어온 돈(배분·절약분) 전체 기록 화면이 생기면 링크를 단다. 내역 탭은 거래만 보여줘서 비어 보인다.
            >
                {detail.inflows.map((inflow, index) => (
                    <ListRow
                        // 서버 기록에는 ID가 없어서 순서로 구분한다. (최근 3건, 다시 정렬하지 않음)
                        key={`${inflow.occurredAt}-${index}`}
                        title={inflow.title}
                        subtitle={[formatMonthDay(inflow.occurredAt), inflow.note]
                            .filter(Boolean)
                            .join('  ')}
                        amount={inflow.amount}
                        amountTone="up"
                        isLast={index === detail.inflows.length - 1}
                    />
                ))}
            </BlockDetailList>
        </View>
    );
}
