import { useLocalSearchParams } from 'expo-router';

import { useAuthStore } from '@/features/auth/stores/authStore';
import { BlockSetupScreen } from '@/features/block/screens/BlockSetupScreen';
import { fromListParam } from '@/lib/listParam';

/** 온보딩 3단계(블록 구성). 블록을 만들면 온보딩을 마치고 홈으로 간다. */
export default function BlockSetupRoute() {
    const completeOnboarding = useAuthStore((state) => state.completeOnboarding);
    const logout = useAuthStore((state) => state.logout);
    // 연동 화면이 기관 이름으로 넘긴다. (연결된 곳 · 연결하지 못한 곳)
    const { failed, connected } = useLocalSearchParams<{
        failed?: string | string[];
        connected?: string | string[];
    }>();

    return (
        <BlockSetupScreen
            missingInstitutionNames={fromListParam(failed)}
            connectedInstitutionNames={fromListParam(connected)}
            onComplete={completeOnboarding}
            onExit={logout}
        />
    );
}
