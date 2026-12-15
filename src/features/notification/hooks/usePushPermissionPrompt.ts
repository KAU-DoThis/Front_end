import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { syncPushToken } from '@/features/notification/lib/pushToken';
import { showDialog } from '@/shared/components/ui/Dialog';

/**
 * 알림 권한을 한 번 물어봤는지 (AsyncStorage 사용 금지 → expo-secure-store)
 * 기기에 남는 값이라 로그아웃 때 지운다. 안 지우면 다른 계정으로 새로 가입해도 묻지 않는다. (QA)
 */
const ASKED_KEY = 'pushPermissionAsked';

/** 로그아웃 때 물어본 기록을 지운다. OS 권한이 이미 정해졌으면 다음에도 묻지 않는다. */
export const resetPushPermissionPrompt = () =>
    SecureStore.deleteItemAsync(ASKED_KEY).catch(() => undefined);

/**
 * 온보딩을 마치고 처음 홈에 들어올 때 알림 권한을 한 번만 묻는다.
 * OS 권한 창 전에 앱 안 안내를 띄우고, 거절하면 다시 묻지 않는다. 허용하면 바로 토큰을 등록한다.
 * OS 권한이 이미 정해져 있으면(허용·거부) 묻지 않는다.
 */
export function usePushPermissionPrompt() {
    const { t } = useTranslation('common');

    useEffect(() => {
        let isActive = true;
        (async () => {
            if (await SecureStore.getItemAsync(ASKED_KEY)) return;
            const { status, canAskAgain } = await Notifications.getPermissionsAsync();
            if (!isActive) return;
            await SecureStore.setItemAsync(ASKED_KEY, 'true');
            if (status !== 'undetermined' || !canAskAgain) return;
            showDialog({
                title: t('push.prompt.title'),
                message: t('push.prompt.message'),
                buttons: [
                    { text: t('push.prompt.later'), role: 'cancel' },
                    {
                        text: t('push.prompt.allow'),
                        onPress: async () => {
                            const { granted } = await Notifications.requestPermissionsAsync();
                            if (granted) await syncPushToken();
                        },
                    },
                ],
                mascot: true,
            });
        })().catch(() => undefined);
        return () => {
            isActive = false;
        };
        // 언어가 바뀌어 다시 불려도 물어본 기록이 있어 바로 끝난다.
    }, [t]);
}
