import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, SectionList } from 'react-native';

import { cn } from '@/lib/cn';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { showDialog } from '@/shared/components/ui/Dialog';
import { ScreenState } from '@/shared/components/ui/ScreenState';
import { colors } from '@/styles/tokens';

import {
    isAnswerExpired,
    mergeNotificationGroups,
} from '@/features/notification/api/notificationGroups';
import { useMarkNotificationReadMutation } from '@/features/notification/api/useMarkNotificationReadMutation';
import { useNotificationListQuery } from '@/features/notification/api/useNotificationListQuery';
import { NotificationRow } from '@/features/notification/components/NotificationRow';
import { openNotification } from '@/features/notification/lib/openNotification';
import { BLOCK_NOTIFICATION_TYPES } from '@/features/notification/types/notification';
import type {
    NotificationItem,
    NotificationListResponse,
    NotificationTab,
} from '@/features/notification/types/notification';

const TABS: NotificationTab[] = ['ALL', 'WARNING', 'QUESTION', 'NEWS'];

const isExpiredQuestion = (item: NotificationItem) =>
    item.type === 'CONTEXT_QUESTION' && isAnswerExpired(item.expiresAt);

// 블록이 지워져도 서버는 refId(blockId)를 그대로 줘서, block이 null이면 상세로 보내지 않는다.
// BURN_RATE는 13-1 상세가 지워진 블록을 따로 안내한다.
const isDeletedBlockNotification = (item: NotificationItem) =>
    item.type !== 'BURN_RATE' &&
    BLOCK_NOTIFICATION_TYPES.includes(item.type) &&
    item.refId !== null &&
    item.block === null;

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
        if (isExpiredQuestion(item)) return;
        if (isDeletedBlockNotification(item)) {
            showDialog({
                title: t('item.deletedBlockTitle'),
                message: t('item.deletedBlockMessage'),
            });
            return;
        }
        openNotification(item);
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
                        // 전체 탭은 시안에 숫자가 없어 counts.ALL을 보여주지 않는다.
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
