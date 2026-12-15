import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { goToTutorialAfterConnect } from '@/features/connection/lib/goToTutorialAfterConnect';
import { InstitutionLoginScreen } from '@/features/connection/screens/InstitutionLoginScreen';
import { useConnectionFlowStore } from '@/features/connection/stores/connectionFlowStore';
import { showDialog } from '@/shared/components/ui/Dialog';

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

    // 지금 로그인 화면이 동의 화면으로 바로 갈 수 없어, 다시 로그인하면 동의부터 받게 로그아웃한다.
    const handleConsentRequired = useCallback(() => {
        showDialog({
            title: '약관 동의가 필요해요',
            message:
                '금융거래정보 조회에 동의해야 연결할 수 있어요. 다시 로그인하면 동의 화면이 나와요.',
            buttons: [{ text: '확인', onPress: logout }],
        });
    }, [logout]);

    return (
        <InstitutionLoginScreen
            onFinish={handleFinish}
            onBack={() => router.back()}
            onConsentRequired={handleConsentRequired}
        />
    );
}
