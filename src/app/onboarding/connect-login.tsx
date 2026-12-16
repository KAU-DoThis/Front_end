import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { goToTutorialAfterConnect } from '@/features/connection/lib/goToTutorialAfterConnect';
import { showConsentRequiredDialog } from '@/features/connection/lib/showConsentRequiredDialog';
import { InstitutionLoginScreen } from '@/features/connection/screens/InstitutionLoginScreen';
import { useConnectionFlowStore } from '@/features/connection/stores/connectionFlowStore';

/** 온보딩 1단계 · 기관 로그인(00-4a). 고른 기관을 차례로 연결한다. */
export default function ConnectLoginRoute() {
    const logout = useAuthStore((state) => state.logout);

    const handleFinish = useCallback(() => {
        const state = useConnectionFlowStore.getState();
        // 하나도 연결하지 못했으면 기관 고르기로 돌아가 실패 안내(5-9)를 보여 준다.
        if (state.connectedCodes.length === 0) {
            router.back();
            return;
        }
        goToTutorialAfterConnect(state, 'replace');
    }, []);

    const handleConsentRequired = useCallback(() => showConsentRequiredDialog(logout), [logout]);

    return (
        <InstitutionLoginScreen
            onFinish={handleFinish}
            onBack={() => router.back()}
            onConsentRequired={handleConsentRequired}
        />
    );
}
