import { router } from 'expo-router';

import { BlockSetupScreen } from '@/features/block/screens/BlockSetupScreen';

/** 마이 '블록 구성 다시 하기'. 온보딩 04와 같은 화면이고 [시작하기]를 눌러야 지금 블록을 지운다. */
export default function BlockSetupRedoRoute() {
    return (
        <BlockSetupScreen
            isRedo
            missingInstitutionNames={[]}
            connectedInstitutionNames={[]}
            // 새 블록이 보이게 홈으로 돌아간다.
            onComplete={() => router.dismissAll()}
            onExit={() => router.back()}
        />
    );
}
