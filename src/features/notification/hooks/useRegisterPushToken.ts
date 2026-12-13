import * as Notifications from 'expo-notifications';
import { useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';

import { queryClient } from '@/lib/queryClient';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { markNotificationRead } from '@/features/notification/api/notificationApi';
import { notificationKeys } from '@/features/notification/api/notificationKeys';
import { invalidateAfterRead } from '@/features/notification/api/useMarkNotificationReadMutation';
import { openNotification } from '@/features/notification/lib/openNotification';
import {
    parsePushData,
    setUpNotificationChannel,
    syncPushToken,
} from '@/features/notification/lib/pushToken';
import { transactionKeys } from '@/features/transaction/api/transactionKeys';

// 앱을 보고 있을 때 온 푸시도 OS 배너로 보여준다. (모듈을 처음 불러올 때 한 번만 설정)
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
    }),
});

/**
 * 푸시 설정 (루트 레이아웃에서 한 번)
 * - Android 기본 알림 채널을 만든다.
 * - 로그인 상태면 토큰을 등록한다: 앱 시작 후 로그인 확인 직후 · 로그인/가입 직후 · 토큰이 바뀔 때
 *   (권한을 막 허용한 직후는 usePushPermissionPrompt가 등록한다.) 권한이 없으면 등록하지 않는다.
 * - 알림을 누르면 알림함과 같은 규칙으로 화면을 연다.
 */
export function useRegisterPushToken() {
    const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

    useEffect(() => {
        setUpNotificationChannel().catch(() => undefined);
        // TODO: 초불이 질문 푸시를 쓸어내려 버튼으로 바로 답하기 (시안 13-2b).
        //  백엔드가 푸시에 categoryId를 넣은 뒤, 질문 종류별 알림 카테고리를
        //  setNotificationCategoryAsync로 등록하고 addNotificationResponseReceivedListener에서 답변 API를 부른다.
    }, []);

    useEffect(() => {
        if (!isLoggedIn) return;
        void syncPushToken();
        // 기기 토큰이 바뀌면 Expo 토큰도 다시 받아 등록한다.
        const tokenSubscription = Notifications.addPushTokenListener(() => {
            void syncPushToken();
        });
        // 앱이 켜진 상태에서 알림이 오면 알림함과 미응답 질문 배지를 새로 받는다.
        const receivedSubscription = Notifications.addNotificationReceivedListener(() => {
            void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
            void queryClient.invalidateQueries({ queryKey: transactionKeys.pendingQuestions() });
        });
        return () => {
            tokenSubscription.remove();
            receivedSubscription.remove();
        };
    }, [isLoggedIn]);

    useOpenPushNotification();
}

/**
 * 알림을 눌렀을 때 화면을 연다. 켜진·백그라운드에서 누른 것과 꺼진 앱이 푸시로 켜진 것을
 * useLastNotificationResponse 하나로 받는다. (리스너를 같이 달면 한 번 눌러 두 번 열린다.)
 * 라우터·로그인 확인이 끝날 때까지 기다렸다가 알림 하나당 한 번만 연다.
 */
function useOpenPushNotification() {
    const response = Notifications.useLastNotificationResponse();
    const isNavigationReady = Boolean(useRootNavigationState()?.key);
    const isRestored = useAuthStore((state) => state.isRestored);
    const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
    const needsOnboarding = useAuthStore((state) => state.needsOnboarding);
    const onboardingCheckFailed = useAuthStore((state) => state.onboardingCheckFailed);
    const handledIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
            return;
        }
        const id = response.notification.request.identifier;
        if (handledIdRef.current === id) return;
        // 온보딩 상태를 못 받았으면 Stack이 없어 열 수 없다. 다시 시도해 풀리면 그때 연다.
        if (!isNavigationReady || !isRestored || onboardingCheckFailed) return;

        handledIdRef.current = id;
        // 개발 중 새로고침해도 같은 알림이 다시 열리지 않게 지운다.
        Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
        // 로그인 전·온보딩 중에는 열지 않는다. 로그인을 마치면 가드가 홈으로 보낸다.
        if (!isLoggedIn || needsOnboarding) return;

        const data = parsePushData(response.notification.request.content.data);
        if (!data) return;
        markNotificationRead(data.notificationId)
            .then(() => invalidateAfterRead(queryClient))
            .catch(() => undefined);
        openNotification({ ...data, refId: data.refId ?? null });
    }, [response, isNavigationReady, isRestored, isLoggedIn, needsOnboarding, onboardingCheckFailed]);
}
