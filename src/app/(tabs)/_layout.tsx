import { Tabs } from 'expo-router';

import { TabBar } from '@/shared/components/layout/TabBar';

import { usePendingQuestionsQuery } from '@/features/transaction/api/usePendingQuestionsQuery';

export default function TabsLayout() {
    // 에이전트 배지 = 아직 답하지 않은 맥락 질문 수 (알림 읽음 수와 따로 센다)
    const { data: pendingQuestions } = usePendingQuestionsQuery();
    const agentBadgeCount = pendingQuestions?.length ?? 0;

    return (
        <Tabs
            screenOptions={{ headerShown: false }}
            tabBar={(props) => <TabBar {...props} agentBadgeCount={agentBadgeCount} />}
        >
            <Tabs.Screen name="index" />
            <Tabs.Screen name="transactions" />
            <Tabs.Screen name="saving" />
            <Tabs.Screen name="report" />
        </Tabs>
    );
}
