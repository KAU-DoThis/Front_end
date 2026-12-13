import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, SectionList } from 'react-native';

import { cn } from '@/lib/cn';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { ScreenState } from '@/shared/components/ui/ScreenState';
import { colors } from '@/styles/tokens';

import {
    isAnswerExpired,
    mergeNotificationGroups,
} from '@/features/notification/api/notificationGroups';
import { useMarkNotificationReadMutation } from '@/features/notification/api/useMarkNotificationReadMutation';
import { useNotificationListQuery } from '@/features/notification/api/useNotificationListQuery';
import { NotificationRow } from '@/features/notification/components/NotificationRow';
import type {
    NotificationItem,
    NotificationListResponse,
    NotificationTab,
} from '@/features/notification/types/notification';
import { BLOCK_NOTIFICATION_TYPES } from '@/features/notification/types/notification';

const TABS: NotificationTab[] = ['ALL', 'WARNING', 'QUESTION', 'NEWS'];

const isExpiredQuestion = (item: NotificationItem) =>
    item.type === 'CONTEXT_QUESTION' && isAnswerExpired(item.createdAt, item.expiresAt);

/** 알림을 눌렀을 때 열 화면 (시안 13 규칙 '눌렀을 때') */
function openNotification({ type, refId, notificationId }: NotificationItem) {
    switch (type) {
        case 'CONTEXT_QUESTION':
            if (refId !== null) {
                router.dismissTo({ pathname: '/transactions', params: { questionId: refId } });
            }
            return;
        case 'BURN_RATE':
            router.push({
                pathname: '/notifications/[notificationId]',
                params: { notificationId },
            });
            return;
        case 'SAVING_CONFIRMED':
        case 'REGULAR_INCOME':
        case 'EXTRA_INCOME':
            // 서버는 지금 절약 확정에만 waitingFundId를 준다. 입금은 refId가 생기면 그대로 열린다.
            if (refId !== null) {
                router.push({
                    pathname: '/allocation/[waitingFundId]',
                    params: { waitingFundId: refId },
                });
            }
            return;
        case 'REPORT':
            router.dismissTo('/report');
            return;
        default:
            // 납부 부족 · 월말 부족 · 목표 알림은 refId(blockId)의 블록 상세로 간다.
            // 과배분(OVER_ALLOCATED)·하루 안내(DAILY_GUIDE)는 시안에 열 곳이 없어 읽음 처리만 한다.
            if (BLOCK_NOTIFICATION_TYPES.includes(type) && refId !== null) {
                router.push({ pathname: '/block/[blockId]', params: { blockId: refId } });
            }
            return;
    }
}

interface TabChipProps {
    label: string;
    count: number;
    isSelected: boolean;
    onPress: () => void;
}

/** 알림함 탭 (높이 36). 안 읽은 수는 굵게 붙이고 0이면 숨긴다. */
function TabChip({ label, count, isSelected, onPress }: TabChipProps) {
    const { t } = useTranslation('notification');
    return (
        <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={count > 0 ? t('tab.a11y', { label, count }) : label}
            hitSlop={4}
            onPress={onPress}
            className={cn(
                'h-9 justify-center rounded-full px-3.5 active:opacity-70',
                isSelected ? 'bg-primary-900' : 'border border-line-control bg-white',
            )}
        >
            <AppText className={cn('text-13', isSelected && 'font-bold text-white')}>
                {label}
                {count > 0 && (
                    <AppText className={cn('font-bold text-13', isSelected && 'text-white')}>
                        {` ${count}`}
                    </AppText>
                )}
            </AppText>
        </Pressable>
    );
}

/** 13 알림함. 날짜 묶음은 서버 label(오늘 · 이번 주 · 이전) 그대로 쓴다. 알림 설정 톱니는 두지 않는다. */
export function NotificationsScreen() {
    const { t } = useTranslation('notification');
    const { t: tCommon } = useTranslation();
    const [tab, setTab] = useState<NotificationTab>('ALL');
    const query = useNotificationListQuery(tab);
    const { mutate: markRead } = useMarkNotificationReadMutation();
    const pages = query.data?.pages ?? [];
    const firstPage: NotificationListResponse | undefined = pages[0];

    // 누르는 순간 읽음 처리하고, 응답을 기다리지 않고 바로 연다.
    // 화면을 켜 둔 채 7일이 지날 수 있어 만료는 누르는 시각으로 다시 본다.
    const handlePress = (item: NotificationItem) => {
        if (!item.read) markRead(item.notificationId);
        if (!isExpiredQuestion(item)) openNotification(item);
    };

    const renderContent = () => {
        if (query.isPending) {
            return <ScreenState variant="loading" title={t('state.loading')} />;
        }
        // 다음 쪽만 실패했으면 받은 목록은 두고 맨 아래에서 다시 받게 한다.
        if (!firstPage) {
            return (
                <ScreenState
                    variant="error"
                    title={t('state.error')}
                    description={tCommon('error.tryAgainLater')}
                    actionTitle={tCommon('action.retry')}
                    onPressAction={() => query.refetch()}
                />
            );
        }
        const groups = mergeNotificationGroups(pages);
        if (groups.length === 0) {
            return <ScreenState variant="empty" title={t('state.empty')} />;
        }
        return (
            <SectionList
                sections={groups.map(({ label, items }) => ({ label, data: items }))}
                keyExtractor={(item) => String(item.notificationId)}
                stickySectionHeadersEnabled={false}
                renderSectionHeader={({ section }) => (
                    <AppText className="mb-2 mt-4 font-semibold text-13 text-ink-sub">
                        {section.label}
                    </AppText>
                )}
                renderItem={({ item }) => (
                    <NotificationRow
                        item={item}
                        isExpired={isExpiredQuestion(item)}
                        onPress={() => handlePress(item)}
                    />
                )}
                onEndReached={() => {
                    if (
                        query.hasNextPage &&
                        !query.isFetchingNextPage &&
                        !query.isFetchNextPageError
                    ) {
                        query.fetchNextPage();
                    }
                }}
                // 읽음 처리 뒤 목록을 다시 받다 실패하면 받은 목록은 두고 위에서 다시 받게 한다.
                ListHeaderComponent={
                    query.isRefetchError ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => query.refetch()}
                            className="mt-4 items-center py-2 active:opacity-60"
                        >
                            <AppText className="text-12 text-ink-sub">
                                {`${t('state.error')} · ${tCommon('action.retry')}`}
                            </AppText>
                        </Pressable>
                    ) : null
                }
                ListFooterComponent={
                    query.isFetchNextPageError ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => query.fetchNextPage()}
                            className="mt-4 items-center py-2 active:opacity-60"
                        >
                            <AppText className="text-12 text-ink-sub">
                                {`${t('state.moreError')} · ${tCommon('action.retry')}`}
                            </AppText>
                        </Pressable>
                    ) : query.hasNextPage ? (
                        <ActivityIndicator className="mt-4" color={colors.primary[700]} />
                    ) : (
                        <AppText className="mt-6 text-center text-12 text-ink-sub">
                            {t('retention', { days: firstPage.retentionDays })}
                        </AppText>
                    )
                }
                contentContainerClassName="px-5 pb-8"
            />
        );
    };

    return (
        <Screen>
            <ScreenHeader title={t('header.title')} />
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                accessibilityRole="tablist"
                className="grow-0"
                contentContainerClassName="gap-2 px-5 pt-2"
            >
                {TABS.map((each) => (
                    <TabChip
                        key={each}
                        label={t(`tab.${each}`)}
                        // 전체 탭은 서버가 숫자를 주지 않는다. (시안도 숫자 없음)
                        count={each === 'ALL' ? 0 : (firstPage?.counts[each] ?? 0)}
                        isSelected={tab === each}
                        onPress={() => setTab(each)}
                    />
                ))}
            </ScrollView>
            {renderContent()}
        </Screen>
    );
}
