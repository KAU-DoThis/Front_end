import { Redirect, router } from 'expo-router';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { useConnectionFlowStore } from '@/features/connection/stores/connectionFlowStore';
import { ConnectAccountScreen } from '@/features/connection/screens/ConnectAccountScreen';
import { goToTutorialAfterConnect } from '@/features/connection/lib/goToTutorialAfterConnect';
import { showConsentRequiredDialog } from '@/features/connection/lib/showConsentRequiredDialog';
import { toListParam } from '@/lib/listParam';

/** 온보딩 1단계(계좌·카드 연동). 기관마다 로그인(connect-login)하고, 연동이 끝나면 튜토리얼로 넘어간다. */
export default function ConnectRoute() {
    const logout = useAuthStore((state) => state.logout);
    const onboardingStep = useAuthStore((state) => state.onboardingStep);

    // 이미 연동한 계정은 서버 단계에 맞춰 튜토리얼·블록 구성부터 이어 간다.
    if (onboardingStep === 'TUTORIAL') return <Redirect href="/onboarding/tutorial" />;
    if (onboardingStep === 'BLOCKS') return <Redirect href="/onboarding/blocks" />;

    return (
        <ConnectAccountScreen
            onStartLogin={() => router.push('/onboarding/connect-login')}
            onContinue={() => goToTutorialAfterConnect(useConnectionFlowStore.getState(), 'push')}
            onDemoConnected={(names) =>
                router.push({
                    pathname: '/onboarding/tutorial',
                    params: { connected: toListParam(names), failed: '' },
                })
            }
            onConsentRequired={() => showConsentRequiredDialog(logout)}
            onExit={logout}
        />
    );
}
