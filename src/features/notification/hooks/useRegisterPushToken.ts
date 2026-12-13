import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { setUpNotificationChannel, syncPushToken } from '@/features/notification/lib/pushToken';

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
 */
export function useRegisterPushToken() {
    const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

    useEffect(() => {
        setUpNotificationChannel().catch(() => undefined);
        // TODO: 초불이 질문 푸시를 쓸어내려 버튼으로 바로 답하기 (시안 13-2b).
        //  #91 머지 + 백엔드가 푸시에 categoryId를 넣은 뒤, 질문 종류별 알림 카테고리를
        //  setNotificationCategoryAsync로 등록하고 addNotificationResponseReceivedListener에서 답변 API를 부른다.
    }, []);

    useEffect(() => {
        if (!isLoggedIn) return;
        void syncPushToken();
        // 기기 토큰이 바뀌면 Expo 토큰도 다시 받아 등록한다.
        const tokenSubscription = Notifications.addPushTokenListener(() => {
            void syncPushToken();
        });
        // 앱이 켜진 상태에서 알림이 오면 관련 목록을 새로 받는다.
        const receivedSubscription = Notifications.addNotificationReceivedListener(() => {
            // TODO: #91 머지 후 알림함(notificationKeys.all)과 미응답 질문 배지(transactionKeys.pendingQuestions) 쿼리를 무효화한다.
        });
        // TODO: 알림을 눌렀을 때 data(PushData)의 type·refId로 화면을 연다. 알림함(#91) 머지 후 그 이동 규칙을 쓴다.
        return () => {
            tokenSubscription.remove();
            receivedSubscription.remove();
        };
    }, [isLoggedIn]);
}
