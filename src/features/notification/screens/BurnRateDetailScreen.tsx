import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { shade, tint } from '@/lib/color';
import { formatMonthDay, formatWon } from '@/lib/format';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { BarChart } from '@/shared/components/ui/BarChart';
import type { BlockColor } from '@/shared/components/ui/BlockBeaker';
import { Button } from '@/shared/components/ui/Button';
import { MiniBeaker } from '@/shared/components/ui/MiniBeaker';
import { ScreenState } from '@/shared/components/ui/ScreenState';
import { StatusTag, type Status } from '@/shared/components/ui/StatusTag';
import { ApiError } from '@/shared/types/api';
import { colors } from '@/styles/tokens';

import { useBlockHomeQuery } from '@/features/block/api/useBlockHomeQuery';
import { TransferSheet } from '@/features/block/components/TransferSheet';
import { useBurnRateDetailQuery } from '@/features/notification/api/useBurnRateDetailQuery';
import type { BurnRateDetailResponse } from '@/features/notification/types/notification';

/** 시안 13-1 막대: 가장 큰 막대 높이 113 · 너비 24 */
const MAX_BAR_HEIGHT = 113;
const BAR_WIDTH = 24;

/** 상세가 없는 알림(400) · 블록이 지워진 알림(404) — 다시 시도해도 같아서 안내만 한다. */
const NOTICE_KEY: Partial<Record<string, 'detail.state.noDetail' | 'detail.state.blockGone'>> = {
    NOTIFICATION_NO_DETAIL: 'detail.state.noDetail',
    NOTIFICATION_BLOCK_GONE: 'detail.state.blockGone',
};

/** 13-1 이상 징후 상세 (소진 속도 알림). 주소 값으로 notificationId를 받는다. */
export function BurnRateDetailScreen() {
    const { t } = useTranslation('notification');
    const { t: tCommon } = useTranslation('common');
    const { notificationId } = useLocalSearchParams<{ notificationId: string }>();
    const id = Number(notificationId);
    // 숫자가 아닌 ID는 쿼리가 꺼진 채 isPending으로 남으므로 먼저 걸러 낸다.
    const isValidId = Number.isInteger(id) && id > 0;
    const { data: detail, isPending, error, refetch } = useBurnRateDetailQuery(id);

    const renderContent = () => {
        if (!isValidId) {
            return <ScreenState variant="empty" title={t('detail.state.noDetail')} />;
        }
        if (isPending) {
            return <ScreenState variant="loading" title={t('detail.state.loading')} />;
        }
        if (!detail) {
            const noticeKey = error instanceof ApiError ? NOTICE_KEY[error.code] : undefined;
            if (noticeKey) return <ScreenState variant="empty" title={t(noticeKey)} />;
            return (
                <ScreenState
                    variant="error"
                    title={t('detail.state.error')}
                    description={tCommon('error.tryAgainLater')}
                    actionTitle={tCommon('action.retry')}
                    onPressAction={() => refetch()}
                />
            );
        }
        // 다른 블록에서 채운 뒤에는 잔액이 바뀌므로 서버에 다시 계산을 받는다.
        return <DetailContent detail={detail} onTransferred={() => refetch()} />;
    };

    return (
        <Screen>
            <ScreenHeader title={t('detail.header')} />
            {renderContent()}
        </Screen>
    );
}

interface DetailContentProps {
    detail: BurnRateDetailResponse;
    onTransferred: () => void;
}

function DetailContent({ detail, onTransferred }: DetailContentProps) {
    const { t } = useTranslation('notification');
    const [isTransferOpen, setIsTransferOpen] = useState(false);
    const { block, recent7Days, depletion, topIncreases, actions } = detail;

    // 응답에 블록 색·상태·물 높이가 없어 홈 블록 목록에서 찾는다.
    const { data: home } = useBlockHomeQuery();
    const homeBlock = home?.blocks.find((each) => each.blockId === block.blockId);
    // 홈에서 못 찾으면 알림함 행과 같은 기준(urgent)으로 그린다.
    const status: Status = homeBlock?.status ?? (detail.urgent ? 'DANGER' : 'CAUTION');
    const color: BlockColor = homeBlock?.color ?? 'i';
    const waterColor = colors.block[color][STATUS_WATER_KEY[status]];

    const hasUsual = recent7Days.usualDailyAvg !== null;
    const canFill = actions.includes('FILL_FROM_OTHER');
    const canCreateGoal = actions.includes('CREATE_SAVING_GOAL');

    return (
        <>
            <ScrollView contentContainerClassName="px-5 pb-8 pt-3">
                <View className="flex-row items-center">
                    <MiniBeaker
                        color={color}
                        status={status}
                        // shortcut: 홈에 없는 블록은 물 높이를 몰라 알림함 행처럼 60으로 둔다.
                        fillRate={homeBlock?.fillRate ?? 60}
                    />
                    <View className="ml-3 flex-1">
                        <View className="flex-row items-center gap-2">
                            <AppText className="font-bold text-15">{block.name}</AppText>
                            <StatusTag status={status} />
                        </View>
                        <AppText className="mt-1 text-13 text-ink-sub">
                            {t('detail.remaining', {
                                balance: formatWon(block.balance),
                                days: block.remainingDays,
                            })}
                        </AppText>
                    </View>
                </View>

                <AppText className="mt-5 font-bold text-24 leading-[32px] tracking-[-0.4px]">
                    {detail.headline}
                </AppText>

                <View className="mt-6 flex-row items-center justify-between">
                    <AppText className="font-bold text-15">{t('detail.chart.title')}</AppText>
                    <AppText className="text-13 text-ink-sub">
                        {t('detail.chart.dailyAvg')}{' '}
                        <AppText className="font-bold text-13">
                            {formatWon(recent7Days.dailyAvg)}
                        </AppText>
                    </AppText>
                </View>
                <View className="mt-1">
                    <BarChart
                        maxBarHeight={MAX_BAR_HEIGHT}
                        barWidth={BAR_WIDTH}
                        radius={{ top: 6, bottom: 2 }}
                        referenceValue={recent7Days.usualDailyAvg ?? undefined}
                        accessibilityLabel={recent7Days.series
                            .map(({ date, amount }) =>
                                t('detail.chart.a11y', {
                                    day: dayOf(date),
                                    amount: formatWon(amount),
                                }),
                            )
                            .join(', ')}
                        bars={recent7Days.series.map(({ date, amount, aboveUsual }) => ({
                            key: date,
                            value: amount,
                            color: aboveUsual ? shade(waterColor, 0.75) : tint(waterColor, 0.55),
                            footer: (
                                <AppText className="text-12 text-ink-sub">
                                    {t('detail.chart.day', { day: dayOf(date) })}
                                </AppText>
                            ),
                        }))}
                    />
                </View>
                {hasUsual && (
                    <View className="mt-3 flex-row items-center">
                        <View className="w-4 border-t border-dashed border-line-control" />
                        <AppText className="ml-2 text-12 text-ink-sub">
                            {t('detail.chart.usual', {
                                amount: formatWon(recent7Days.usualDailyAvg ?? 0),
                            })}
                        </AppText>
                        <View
                            className="ml-4 h-2.5 w-2.5 rounded-[3px]"
                            style={{ backgroundColor: shade(waterColor, 0.75) }}
                        />
                        <AppText className="ml-2 text-12 text-ink-sub">
                            {t('detail.chart.above')}
                        </AppText>
                    </View>
                )}

                <View className="mt-6 flex-row gap-2">
                    <View className="min-h-[84px] flex-1 rounded-12 bg-surface-neutral px-4 py-3">
                        <AppText className="text-12 text-ink-sub">
                            {t('detail.depletion.title')}
                        </AppText>
                        {depletion ? (
                            <>
                                <AppText className="mt-1 font-bold text-20">
                                    {formatMonthDay(depletion.date)}
                                </AppText>
                                <AppText className="mt-0.5 text-12 text-ink-sub">
                                    {t('detail.depletion.short', { days: depletion.shortDays })}
                                </AppText>
                            </>
                        ) : (
                            <AppText className="mt-1 font-bold text-15">
                                {t('detail.depletion.none')}
                            </AppText>
                        )}
                    </View>
                    <View className="min-h-[84px] flex-1 rounded-12 border border-ink px-4 py-3">
                        <AppText className="font-semibold text-12">
                            {t('detail.safe.title')}
                        </AppText>
                        <AppText className="mt-1 font-bold text-20">
                            {formatWon(detail.safeDaily)}
                        </AppText>
                        <AppText className="mt-0.5 text-12 text-ink-sub">
                            {t('detail.safe.sub')}
                        </AppText>
                    </View>
                </View>

                {topIncreases.length > 0 && (
                    <View className="mt-6">
                        <AppText className="mb-2 font-semibold text-13 text-ink-sub">
                            {t('detail.increases.title')}
                        </AppText>
                        {topIncreases.map((each) => (
                            <View
                                key={each.label}
                                className="flex-row items-center border-t border-line-soft py-2.5"
                            >
                                <View className="flex-1">
                                    <AppText className="text-15">{each.label}</AppText>
                                    <AppText className="mt-0.5 text-12 text-ink-sub">
                                        {each.summary}
                                    </AppText>
                                </View>
                                <AppText className="font-bold text-15 text-danger-text">
                                    {formatWon(each.extraAmount, { showSign: true })}
                                </AppText>
                            </View>
                        ))}
                    </View>
                )}
                {/* TODO: 시안의 초불이 한마디 말풍선 — 서버 필드가 생기면 추가한다. */}
            </ScrollView>

            {(canFill || canCreateGoal) && (
                <View className="flex-row gap-2 border-t border-line px-5 pb-2 pt-3">
                    {canFill && (
                        <Button
                            title={t('detail.action.fill')}
                            variant="secondary"
                            className="flex-1"
                            onPress={() => setIsTransferOpen(true)}
                        />
                    )}
                    {canCreateGoal && (
                        <Button
                            title={t('detail.action.savingGoal')}
                            className="flex-1"
                            // TODO: 응답에 절약 후보 suggestionId가 생기면 SetSavingGoalSheet를 바로 연다.
                            onPress={() => router.dismissTo('/saving')}
                        />
                    )}
                </View>
            )}

            {/* 블록 상세 '다른 블록에서 채우기'와 같다: 이 블록을 받는 블록으로 고정한다. */}
            <TransferSheet
                isOpen={isTransferOpen}
                onClose={() => setIsTransferOpen(false)}
                initialToBlockId={block.blockId}
                lockedSide="to"
                onTransferred={onTransferred}
            />
        </>
    );
}

const STATUS_WATER_KEY = { SAFE: 'safe', CAUTION: 'caution', DANGER: 'danger' } as const;

/** yyyy-MM-dd → 일 (2026-10-08 → 8) */
const dayOf = (date: string) => Number(date.slice(8, 10));
