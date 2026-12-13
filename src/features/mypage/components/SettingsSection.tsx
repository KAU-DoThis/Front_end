import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/shared/components/ui/AppText';

interface SettingsSectionProps {
    title: string;
    children: ReactNode;
}

/** 마이 화면 묶음: 회색 소제목 + 설정 줄들 (시안 15 돈 관리 · 알림 · 도움) */
export function SettingsSection({ title, children }: SettingsSectionProps) {
    return (
        <View className="mt-4 px-5">
            <AppText
                accessibilityRole="header"
                className="mb-1.5 font-semibold text-13 text-ink-sub"
            >
                {title}
            </AppText>
            {children}
        </View>
    );
}
