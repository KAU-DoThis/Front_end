import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import i18n from '@/lib/i18n';
import { USE_MOCK } from '@/lib/mock';

import { deletePushToken, registerPushToken } from '@/features/notification/api/pushTokenApi';
import type { NotificationType } from '@/features/notification/types/notification';

/** 푸시 data (백엔드 PushDispatcher). type은 NotificationType 이름 그대로다. */
export interface PushData {
    notificationId: number;
    type: NotificationType;
    /** 알림함 item.refId와 같은 대상 ID. 없으면 오지 않는다. */
    refId?: number;
    /**
     * 질문 알림이면 그 거래의 지금 카테고리 ID (data.categoryId). 알림 액션용 Expo categoryId가 아니다.
     * 질문 시트는 대기 질문 목록으로 카테고리를 그려서 지금은 쓰는 곳이 없다.
     */
    transactionCategoryId?: number;
}

const toId = (value: unknown) =>
    value != null && Number.isInteger(Number(value)) ? Number(value) : undefined;

/** 푸시 data는 밖에서 오는 값이라 꼴을 확인한다. 모르는 type은 openNotification이 아무 데도 열지 않는다. */
export function parsePushData(data: Record<string, unknown> | null | undefined): PushData | null {
    const notificationId = Number(data?.notificationId);
    if (!Number.isInteger(notificationId) || typeof data?.type !== 'string') return null;
    return {
        notificationId,
        type: data.type as NotificationType,
        refId: toId(data.refId),
        transactionCategoryId: toId(data.categoryId),
    };
}

/** 서버에 등록한 Expo 토큰 (로그아웃 때 지우려고 기억한다. AsyncStorage 사용 금지 → expo-secure-store) */
const REGISTERED_TOKEN_KEY = 'pushToken';

/** Android 8 이상은 채널이 있어야 알림이 뜨고, Android 13 권한 창도 채널을 만든 뒤에 뜬다. */
export async function setUpNotificationChannel() {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync('default', {
        name: i18n.t('common:push.channel'),
        importance: Notifications.AndroidImportance.DEFAULT,
    });
}

/** 이 앱의 Expo 푸시 토큰. projectId는 app.json extra.eas.projectId */
export async function getExpoPushToken() {
    const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string') {
        throw new Error('app.json에 extra.eas.projectId가 없어요');
    }
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
}

/**
 * 권한이 있으면 토큰을 서버에 등록한다. 로그인한 상태에서만 부른다.
 * 실패(서버 미배포 404 포함)는 조용히 넘기고 다음 실행 때 다시 보낸다.
 */
export async function syncPushToken() {
    try {
        const { granted } = await Notifications.getPermissionsAsync();
        if (!granted) return;
        const token = await getExpoPushToken();
        // 목업 토큰은 서버가 모르는 값이라 목업 모드에서는 서버에 보내지 않는다.
        if (USE_MOCK) return;
        await registerPushToken(token);
        await SecureStore.setItemAsync(REGISTERED_TOKEN_KEY, token);
    } catch {
        // 다음 실행 때 다시 시도한다.
    }
}

/**
 * 푸시를 켤 때 권한을 확인한다. 아직 물을 수 있으면 OS 권한 창을 띄우고, 권한이 생기면 바로 토큰을 등록한다.
 * blocked: 전에 거절해서 다시 물을 수 없다 → 휴대폰 설정으로 안내한다.
 */
export async function ensurePushPermission(): Promise<'granted' | 'denied' | 'blocked'> {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted && !current.canAskAgain) return 'blocked';
    const { granted } = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (!granted) return 'denied';
    await syncPushToken();
    return 'granted';
}

/** 로그아웃 때 등록한 토큰을 서버에서 지운다. 실패해도 로그아웃은 이어 간다. */
export async function removePushToken() {
    try {
        const token = await SecureStore.getItemAsync(REGISTERED_TOKEN_KEY);
        if (!token) return;
        if (!USE_MOCK) await deletePushToken(token);
        await SecureStore.deleteItemAsync(REGISTERED_TOKEN_KEY);
    } catch {
        // 지우지 못한 토큰은 다음 로그인 때 서버가 그 사용자로 옮긴다.
    }
}
