import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, ScrollView, View } from 'react-native';

import { useNotificationSettingsQuery } from '@/features/mypage/api/useNotificationSettingsQuery';
import { useUpdateNotificationSettingsMutation } from '@/features/mypage/api/useUpdateNotificationSettingsMutation';
import { QuietHoursSheet } from '@/features/mypage/components/QuietHoursSheet';
import { SettingsRow } from '@/features/mypage/components/SettingsRow';
import { SettingsSection } from '@/features/mypage/components/SettingsSection';
import type {
    NotificationSettings,
    NotificationSettingsPatch,
    QuestionFrequency,
} from '@/features/mypage/types/mypage';
import { formatHourMinute } from '@/features/mypage/utils/quietHours';
import { ensurePushPermission } from '@/features/notification/lib/pushToken';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { ScreenState } from '@/shared/components/ui/ScreenState';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { Toggle } from '@/shared/components/ui/Toggle';
import { showDialog } from '@/shared/components/ui/Dialog';

const QUESTION_FREQUENCIES: QuestionFrequency[] = ['EVERY_SYNC', 'UP_TO_3', 'DAILY_DIGEST'];

/** 토글 하나로 켜고 끄는 알림 (블록 경고 · 소식) */
type AlertKey =
    | 'burnRateAlert'
    | 'paymentShortAlert'
    | 'goalShortAlert'
    | 'monthlyNewsAlert'
    | 'marketingAlert';

/**
 * 알림 설정 (시안 14 · F-22). 마이 화면 '알림 설정' 줄로만 들어온다. (알림함에는 톱니가 없다)
 * 휴대폰 설정에서 알림을 끈 경우는 따로 알려주지 않는다. (모든 알림이 꺼진 것으로 본다)
 */
export function NotificationSettingsScreen() {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const { data: settings, isError, refetch } = useNotificationSettingsQuery();

    return (
        <Screen>
            <ScreenHeader title={t('notificationSettings')} />
            {settings ? (
                <SettingsContent settings={settings} />
            ) : isError ? (
                <ScreenState
                    variant="error"
                    title={tCommon('error.tryAgainLater')}
                    actionTitle={tCommon('action.retry')}
                    onPressAction={() => void refetch()}
                />
            ) : (
                <ScreenState variant="loading" title={t('notificationSettingsScreen.loading')} />
            )}
        </Screen>
    );
}

interface SettingsContentProps {
    settings: NotificationSettings;
}

function SettingsContent({ settings }: SettingsContentProps) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const { mutate } = useUpdateNotificationSettingsMutation();
    const [isQuietHoursOpen, setIsQuietHoursOpen] = useState(false);
    // 열 때마다 시트를 새로 만들어, 저장하지 않고 닫았던 값이 남지 않게 한다.
    const [quietHoursKey, setQuietHoursKey] = useState(0);
    // OS 알림 권한. 설정 앱에서 끄고 돌아와도 켜짐으로 보이지 않게 화면에 올 때·앱으로 돌아올 때 다시 읽는다.
    const [isOsGranted, setIsOsGranted] = useState(true);
    useFocusEffect(
        useCallback(() => {
            const read = () =>
                Notifications.getPermissionsAsync()
                    .then(({ granted }) => setIsOsGranted(granted))
                    .catch(() => undefined);
            void read();
            const subscription = AppState.addEventListener('change', (state) => {
                if (state === 'active') void read();
            });
            return () => subscription.remove();
        }, []),
    );

    const update = (patch: NotificationSettingsPatch) => {
        mutate(patch, {
            // 화면 값은 이전으로 돌아가므로 실패만 알린다.
            onError: () => showDialog({ title: tCommon('error.tryAgainLater') }),
        });
    };

    const toggleRow = (key: AlertKey, isFirst = false) => (
        <SettingsRow
            isFirst={isFirst}
            title={t(`notificationSettingsScreen.alerts.${key}.title`)}
            subtitle={t(`notificationSettingsScreen.alerts.${key}.caption`)}
            hasChevron={false}
            trailing={
                <Toggle
                    value={settings[key]}
                    onValueChange={(value) => update({ [key]: value })}
                    accessibilityLabel={t(`notificationSettingsScreen.alerts.${key}.title`)}
                />
            }
        />
    );

    return (
        <ScrollView contentContainerClassName="pb-10">
            <View className="mx-5 mt-2 min-h-[82px] flex-row items-center gap-3 rounded-16 border border-line px-4 py-4">
                <View className="flex-1 gap-px">
                    <AppText className="font-bold">
                        {t('notificationSettingsScreen.push.title')}
                    </AppText>
                    <AppText className="text-12 text-ink-sub">
                        {t('notificationSettingsScreen.push.caption')}
                    </AppText>
                </View>
                <Toggle
                    value={settings.pushEnabled && isOsGranted}
                    onValueChange={(value) => {
                        if (!value) {
                            update({ pushEnabled: false });
                            return;
                        }
                        // 권한이 끝내 없으면 켜진 채 알림이 안 오지 않게 저장하지 않는다.
                        ensurePushPermission()
                            .then((permission) => {
                                if (permission === 'granted') {
                                    setIsOsGranted(true);
                                    update({ pushEnabled: true });
                                }
                                if (permission === 'blocked') {
                                    showDialog({
                                        title: t(
                                            'notificationSettingsScreen.push.permission.title',
                                        ),
                                        message: t(
                                            'notificationSettingsScreen.push.permission.message',
                                        ),
                                        buttons: [
                                            { text: tCommon('action.cancel'), role: 'cancel' },
                                            {
                                                text: t(
                                                    'notificationSettingsScreen.push.permission.openSettings',
                                                ),
                                                onPress: () => void Linking.openSettings(),
                                            },
                                        ],
                                    });
                                }
                            })
                            .catch(() => showDialog({ title: tCommon('error.tryAgainLater') }));
                    }}
                    accessibilityLabel={t('notificationSettingsScreen.push.title')}
                />
            </View>

            <View className="mt-2">
                <SettingsSection title={t('notificationSettingsScreen.question.section')}>
                    <AppText className="mb-2">
                        {t('notificationSettingsScreen.question.frequency')}
                    </AppText>
                    <SegmentedControl
                        size="sm"
                        options={QUESTION_FREQUENCIES.map((value) => ({
                            value,
                            label: t(`notificationSettingsScreen.question.options.${value}`),
                        }))}
                        value={settings.questionFrequency}
                        onChange={(value) => update({ questionFrequency: value })}
                    />
                    <AppText className="mb-2 mt-2 text-12 text-ink-sub">
                        {t('notificationSettingsScreen.question.help')}
                    </AppText>
                    <SettingsRow
                        title={t('notificationSettingsScreen.quietHours.title')}
                        subtitle={t('notificationSettingsScreen.quietHours.caption')}
                        trailing={
                            <AppText className="font-semibold">
                                {`${formatHourMinute(settings.quietStart)} ~ ${formatHourMinute(settings.quietEnd)}`}
                            </AppText>
                        }
                        onPress={() => {
                            setQuietHoursKey((key) => key + 1);
                            setIsQuietHoursOpen(true);
                        }}
                    />
                </SettingsSection>
            </View>

            <SettingsSection title={t('notificationSettingsScreen.blockAlertSection')}>
                {toggleRow('burnRateAlert', true)}
                {toggleRow('paymentShortAlert')}
                {toggleRow('goalShortAlert')}
            </SettingsSection>

            <SettingsSection title={t('notificationSettingsScreen.newsSection')}>
                {toggleRow('monthlyNewsAlert', true)}
                {toggleRow('marketingAlert')}
            </SettingsSection>

            <QuietHoursSheet
                key={quietHoursKey}
                isOpen={isQuietHoursOpen}
                onClose={() => setIsQuietHoursOpen(false)}
                start={settings.quietStart}
                end={settings.quietEnd}
                onSave={(quietStart, quietEnd) => update({ quietStart, quietEnd })}
            />
        </ScrollView>
    );
}
