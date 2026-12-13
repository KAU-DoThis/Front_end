import { router } from 'expo-router';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { ConnectAccountScreen } from '@/features/connection/screens/ConnectAccountScreen';
import { toListParam } from '@/lib/listParam';

/** 온보딩 1단계(계좌·카드 연동). 연동이 끝나면 튜토리얼로 넘어간다. */
export default function ConnectRoute() {
    const logout = useAuthStore((state) => state.logout);

    const handleConnected = (failedCodes: string[]) => {
        router.push({
            pathname: '/onboarding/tutorial',
            params: { failed: toListParam(failedCodes) },
        });
    };

    return <ConnectAccountScreen onConnected={handleConnected} onExit={logout} />;
}
