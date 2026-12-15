import { router, useLocalSearchParams } from 'expo-router';

import { useUpdateUserSettingsMutation } from '@/features/auth/api/useUpdateUserSettingsMutation';
import { TutorialScreen } from '@/features/block/screens/TutorialScreen';

/** 온보딩 2단계(튜토리얼). 계좌 분석이 끝나면 블록 구성으로 넘어간다. */
export default function TutorialRoute() {
    const { failed, connected } = useLocalSearchParams<{
        failed?: string | string[];
        connected?: string | string[];
    }>();
    const { mutate: updateSettings } = useUpdateUserSettingsMutation();

    const handleFinish = () => {
        // 튜토리얼을 봤다고 서버에 남긴다. 실패해도 블록 구성은 할 수 있어 기다리지 않는다.
        updateSettings({ tutorialDone: true });
        // 연동에서 받은 '연결된 기관·연결하지 못한 기관'을 그대로 넘긴다.
        router.replace({ pathname: '/onboarding/blocks', params: { failed, connected } });
    };

    return <TutorialScreen onFinish={handleFinish} />;
}
