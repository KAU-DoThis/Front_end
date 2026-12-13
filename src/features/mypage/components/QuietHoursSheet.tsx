import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatHourMinute, toHour, toHourMinute } from '@/features/mypage/utils/quietHours';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

interface QuietHoursSheetProps {
    isOpen: boolean;
    onClose: () => void;
    /** HH:mm */
    start: string;
    end: string;
    onSave: (start: string, end: string) => void;
}

/**
 * 에이전트 질문 받는 시간 고르기 (시안 14 '받는 시간' 줄을 누르면 열린다).
 * 시안이 없어 시작·끝 시각을 한 시간씩 옮기는 모양으로 그린다.
 * 고르던 값은 열 때마다 저장된 값에서 다시 시작해야 하므로, 부르는 쪽이 열 때마다 key를 바꿔 새로 만든다.
 */
export function QuietHoursSheet({ isOpen, onClose, start, end, onSave }: QuietHoursSheetProps) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const [startHour, setStartHour] = useState(() => toHour(start));
    const [endHour, setEndHour] = useState(() => toHour(end));

    const isSame = startHour === endHour;

    return (
        <BottomSheet
            isOpen={isOpen}
            onClose={onClose}
            title={t('notificationSettingsScreen.quietHours.title')}
            description={t('notificationSettingsScreen.quietHours.caption')}
        >
            <View className="pb-6">
                <HourStepper
                    label={t('notificationSettingsScreen.quietHours.start')}
                    hour={startHour}
                    onChange={setStartHour}
                />
                <HourStepper
                    label={t('notificationSettingsScreen.quietHours.end')}
                    hour={endHour}
                    onChange={setEndHour}
                />
                {isSame && (
                    <AppText className="mt-2 text-12 text-danger-text">
                        {t('notificationSettingsScreen.quietHours.sameError')}
                    </AppText>
                )}
                <Button
                    className="mt-5"
                    title={tCommon('action.save')}
                    disabled={isSame}
                    onPress={() => {
                        onSave(toHourMinute(startHour), toHourMinute(endHour));
                        onClose();
                    }}
                />
            </View>
        </BottomSheet>
    );
}

interface HourStepperProps {
    label: string;
    /** 0~23 */
    hour: number;
    onChange: (hour: number) => void;
}

/** 이름 + < 9:00 > (한 시간씩, 0시와 23시는 이어진다) */
function HourStepper({ label, hour, onChange }: HourStepperProps) {
    const { t } = useTranslation('mypage');
    const time = formatHourMinute(toHourMinute(hour));

    return (
        <View className="min-h-[60px] flex-row items-center border-b border-line-soft">
            <AppText className="flex-1">{label}</AppText>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('notificationSettingsScreen.quietHours.earlier', { label })}
                hitSlop={10}
                onPress={() => onChange((hour + 23) % 24)}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-neutral active:bg-surface-chip"
            >
                <Icon name="chevron-left" size={18} color={colors.ink.sub} />
            </Pressable>
            <AppText
                accessibilityLiveRegion="polite"
                className="w-[72px] text-center font-semibold text-17"
            >
                {time}
            </AppText>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('notificationSettingsScreen.quietHours.later', { label })}
                hitSlop={10}
                onPress={() => onChange((hour + 1) % 24)}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-neutral active:bg-surface-chip"
            >
                <Icon name="chevron-right" size={18} color={colors.ink.sub} />
            </Pressable>
        </View>
    );
}
