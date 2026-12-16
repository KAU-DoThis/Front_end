import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { useAgentRulesQuery } from '@/features/mypage/api/useAgentRulesQuery';
import { useLinkedAccountsQuery } from '@/features/mypage/api/useLinkedAccountsQuery';
import { useSyncLinkedAccountsMutation } from '@/features/mypage/api/useSyncLinkedAccountsMutation';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';
import { useMyProfileQuery } from '@/features/mypage/api/useMyProfileQuery';
import { AgentRulesSheet } from '@/features/mypage/components/AgentRulesSheet';
import { LinkedAccountsSheet } from '@/features/mypage/components/LinkedAccountsSheet';
import { NicknameSheet } from '@/features/mypage/components/NicknameSheet';
import { SettingsRow } from '@/features/mypage/components/SettingsRow';
import { SettingsSection } from '@/features/mypage/components/SettingsSection';
import { useFormatSyncedAt } from '@/features/mypage/hooks/useFormatSyncedAt';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';
import { showDialog } from '@/shared/components/ui/Dialog';
import type { MyProfile } from '@/features/mypage/types/mypage';

const APP_VERSION = Constants.expoConfig?.version ?? '-';
const TOAST_MS = 3_000;

/**
 * 마이 · 설정 (시안 15). 홈 상단의 마이 아이콘으로 들어온다.
 * TODO: FAQ · 약관 · 탈퇴 화면이 나오면 각 줄에 연결한다.
 * 그 전까지는 누르면 '준비 중이에요'를 띄운다.
 */
export function MyPageScreen() {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const logout = useAuthStore((state) => state.logout);
    const showComingSoon = useComingSoonAlert();
    // 같은 문구가 연달아 떠도 표시 시간을 다시 세려고 매번 새 객체로 둔다.
    const [toast, setToast] = useState<{ text: string } | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), TOAST_MS);
        return () => clearTimeout(timer);
    }, [toast]);

    const handleLogout = () => {
        showDialog({
            title: t('logoutConfirm.title'),
            message: t('logoutConfirm.message'),
            buttons: [
                { text: tCommon('action.cancel'), role: 'cancel' },
                {
                    text: t('logoutConfirm.confirm'),
                    // 로그아웃하면 루트 레이아웃이 로그인 화면으로 보낸다.
                    onPress: logout,
                },
            ],
        });
    };

    return (
        <Screen>
            <ScreenHeader title={t('header.title')} />
            <ScrollView contentContainerClassName="pb-10">
                <ProfileRow onNicknameSaved={() => setToast({ text: t('nicknameSheet.saved') })} />

                <SettingsSection title={t('section.money')}>
                    <LinkedAccountsRow />
                    <SettingsRow
                        title={t('resetBlocks.title')}
                        subtitle={t('resetBlocks.subtitle')}
                        onPress={() => router.push('/block-setup')}
                    />
                    <AgentRulesRow />
                </SettingsSection>

                <SettingsSection title={t('section.notification')}>
                    <SettingsRow
                        isFirst
                        title={t('notificationSettings')}
                        onPress={() => router.push('/notification-settings')}
                    />
                </SettingsSection>

                <SettingsSection title={t('section.help')}>
                    <SettingsRow isFirst title={t('faq')} onPress={showComingSoon} />
                    <SettingsRow title={t('terms')} onPress={showComingSoon} />
                    <SettingsRow title={t('appVersion')} value={APP_VERSION} hasChevron={false} />
                </SettingsSection>

                <View className="mt-9 flex-row gap-4 px-5">
                    <Pressable
                        accessibilityRole="button"
                        hitSlop={14}
                        onPress={handleLogout}
                        className="active:opacity-60"
                    >
                        <AppText className="text-13 text-ink-sub">{t('account.logout')}</AppText>
                    </Pressable>
                    {/* TODO: 탈퇴 API가 나오면 확인 다이얼로그와 함께 연결한다. */}
                    <Pressable
                        accessibilityRole="button"
                        hitSlop={14}
                        onPress={showComingSoon}
                        className="active:opacity-60"
                    >
                        <AppText className="text-13 text-ink-sub">{t('account.withdraw')}</AppText>
                    </Pressable>
                </View>
            </ScrollView>
            {toast && (
                <View
                    pointerEvents="none"
                    className="absolute bottom-8 left-5 right-5 rounded-12 bg-primary-900 px-4 py-3"
                    accessibilityLiveRegion="polite"
                >
                    <AppText className="text-13 text-white">{toast.text}</AppText>
                </View>
            )}
        </Screen>
    );
}

/** 아직 화면이 없는 줄을 눌렀을 때 '준비 중이에요'를 띄운다. */
function useComingSoonAlert() {
    const { t } = useTranslation('mypage');
    return () => showDialog({ title: t('comingSoon') });
}

/** 아바타 + 이름 + 이메일. 누르면 이름 바꾸기 시트가 열린다. (프로필을 불러온 뒤) */
function ProfileRow({ onNicknameSaved }: { onNicknameSaved: () => void }) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const queryClient = useQueryClient();
    const { data: profile, isError, isFetching, refetch } = useMyProfileQuery();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);

    const openSheet = () => {
        setFormKey((key) => key + 1);
        setIsSheetOpen(true);
    };
    const handleSaved = (nickname: string) => {
        // 진행 중이던 프로필 조회가 늦게 끝나 예전 이름으로 덮지 않게 먼저 취소한다.
        void queryClient.cancelQueries({ queryKey: mypageKeys.profile() });
        queryClient.setQueryData<MyProfile>(mypageKeys.profile(), (old) =>
            old ? { ...old, nickname } : old,
        );
        setIsSheetOpen(false);
        onNicknameSaved();
    };

    const name = (() => {
        if (profile) {
            return (
                <AppText numberOfLines={1} className="font-bold text-17">
                    {profile.nickname ?? t('profile.fallbackName')}
                </AppText>
            );
        }
        if (isError) {
            return (
                <View className="flex-row items-center gap-3">
                    <AppText className="text-13 text-ink-sub">{t('profile.error')}</AppText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ busy: isFetching }}
                        disabled={isFetching}
                        hitSlop={12}
                        onPress={() => void refetch()}
                        className="active:opacity-60"
                    >
                        <AppText className="font-semibold text-13 text-primary-700">
                            {tCommon('action.retry')}
                        </AppText>
                    </Pressable>
                </View>
            );
        }
        return <AppText className="text-13 text-ink-sub">{t('profile.loading')}</AppText>;
    })();

    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                    profile
                        ? [profile.nickname ?? t('profile.fallbackName'), profile.email]
                              .filter(Boolean)
                              .join(', ')
                        : undefined
                }
                accessibilityHint={t('nicknameSheet.title')}
                disabled={!profile}
                onPress={openSheet}
                className="mt-4 flex-row items-center gap-3 px-5 active:opacity-60"
            >
                <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-surface-neutral">
                    <Icon name="user" size={24} strokeWidth={1.8} color={colors.ink.sub} />
                </View>
                <View className="flex-1 gap-0.5">
                    {name}
                    {profile?.email && (
                        <AppText numberOfLines={1} className="text-13 text-ink-sub">
                            {profile.email}
                        </AppText>
                    )}
                </View>
                {profile && <Icon name="chevron-right" size={18} color={colors.ink.sub} />}
            </Pressable>
            <NicknameSheet
                isOpen={isSheetOpen}
                onClose={() => setIsSheetOpen(false)}
                currentName={profile?.nickname ?? ''}
                formKey={formKey}
                onSaved={handleSaved}
            />
        </>
    );
}

/** 연결된 계좌·카드 수 · 마지막으로 가져온 시각 + 새로 가져오기. 줄을 누르면 목록 시트가 열린다. */
function LinkedAccountsRow() {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const { data, isError, isFetching, refetch } = useLinkedAccountsQuery();
    const sync = useSyncLinkedAccountsMutation();
    const isRefreshing = sync.isPending || isFetching;
    const formatSyncedAt = useFormatSyncedAt();

    const handleSync = () => {
        sync.mutate(undefined, {
            onSuccess: (result) => {
                if (result === 'DONE') return;
                const key = {
                    SKIPPED: 'linkedAccounts.sync.skipped',
                    FAILED: 'linkedAccounts.sync.failed',
                    IN_PROGRESS: 'linkedAccounts.sync.inProgress',
                } as const;
                showDialog({ title: t(key[result]) });
            },
            onError: () => showDialog({ title: tCommon('error.tryAgainLater') }),
        });
    };
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    const subtitle = (() => {
        if (data) {
            const count = data.linkedAccounts.length;
            return data.lastSyncedAt
                ? t('linkedAccounts.summary', {
                      count,
                      time: formatSyncedAt(data.lastSyncedAt),
                  })
                : t('linkedAccounts.countOnly', { count });
        }
        return isError ? t('linkedAccounts.error') : t('linkedAccounts.loading');
    })();

    return (
        <>
            <SettingsRow
                isFirst
                title={t('linkedAccounts.title')}
                subtitle={subtitle}
                onPress={() => setIsSheetOpen(true)}
                trailing={
                    // 은행에서 거래를 새로 가져온다(POST /linked-accounts/sync). 끝나면 가져온 시각이 바뀐다.
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ busy: isRefreshing }}
                        disabled={isRefreshing}
                        hitSlop={4}
                        onPress={handleSync}
                        className="h-9 flex-row items-center gap-1.5 rounded-8 border border-line-control bg-white px-3 active:bg-surface-chip"
                    >
                        {isRefreshing ? (
                            <ActivityIndicator size="small" color={colors.ink.DEFAULT} />
                        ) : (
                            <Icon name="refresh" size={14} />
                        )}
                        <AppText className="font-bold text-13">
                            {t('linkedAccounts.refresh')}
                        </AppText>
                    </Pressable>
                }
            />
            <LinkedAccountsSheet
                isOpen={isSheetOpen}
                onClose={() => setIsSheetOpen(false)}
                description={subtitle}
                accounts={data?.linkedAccounts}
                isError={isError}
                onRetry={() => void refetch()}
            />
        </>
    );
}

/** 에이전트가 기억한 규칙: 예시 한 줄 + 개수. 줄을 누르면 규칙 목록 시트가 열린다. */
function AgentRulesRow() {
    const { t } = useTranslation('mypage');
    const { data: rules, isError, refetch } = useAgentRulesQuery();
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    return (
        <>
            <SettingsRow
                title={t('agentRules.title')}
                subtitle={t('agentRules.example')}
                value={rules ? t('agentRules.count', { count: rules.length }) : undefined}
                onPress={() => setIsSheetOpen(true)}
            />
            <AgentRulesSheet
                isOpen={isSheetOpen}
                onClose={() => setIsSheetOpen(false)}
                rules={rules}
                isError={isError}
                onRetry={() => void refetch()}
            />
        </>
    );
}
