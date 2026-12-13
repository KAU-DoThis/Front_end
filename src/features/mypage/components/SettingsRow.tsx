import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

interface SettingsRowProps {
    title: string;
    /** 둘째 줄 회색 설명 */
    subtitle?: string;
    /** 오른쪽 회색 값 (예: 3개, 1.0.0) */
    value?: string;
    /** 오른쪽 값 자리에 넣을 요소 (예: 새로 가져오기 버튼) */
    trailing?: ReactNode;
    /** false면 오른쪽 화살표를 그리지 않는다. (앱 버전처럼 누를 수 없는 줄) */
    hasChevron?: boolean;
    /** 묶음의 첫 줄은 위 구분선을 뺀다. */
    isFirst?: boolean;
    onPress?: () => void;
}

/** 마이 화면 설정 한 줄 (높이 73, 위 구분선 line/soft) */
export function SettingsRow({
    title,
    subtitle,
    value,
    trailing,
    hasChevron = true,
    isFirst = false,
    onPress,
}: SettingsRowProps) {
    return (
        <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            disabled={!onPress}
            onPress={onPress}
            className={cn(
                'min-h-[73px] flex-row items-center gap-3 py-3 active:bg-surface-neutral',
                !isFirst && 'border-t border-line-soft',
            )}
        >
            <View className="flex-1 gap-px">
                <AppText>{title}</AppText>
                {subtitle && (
                    <AppText numberOfLines={1} className="text-12 text-ink-sub">
                        {subtitle}
                    </AppText>
                )}
            </View>
            {value && <AppText className="text-13 text-ink-sub">{value}</AppText>}
            {trailing}
            {hasChevron && <Icon name="chevron-right" size={18} color={colors.ink.sub} />}
        </Pressable>
    );
}
