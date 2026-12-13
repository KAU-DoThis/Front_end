import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatMonth } from '@/lib/format';
import { MonthNavigator } from '@/shared/components/ui/MonthNavigator';

interface ReportHeaderProps {
    /** yyyy-MM */
    month: string;
    canGoNext: boolean;
    onChangeMonth: (month: string) => void;
}

/** ‹ 9월 리포트 › */
export function ReportHeader({ month, canGoNext, onChangeMonth }: ReportHeaderProps) {
    const { t } = useTranslation('report');

    return (
        <View className="flex-row items-center pr-5 pt-4">
            <View className="flex-1">
                <MonthNavigator
                    month={month}
                    canGoNext={canGoNext}
                    onChange={onChangeMonth}
                    label={t('header.title', { month: formatMonth(`${month}-01`) })}
                />
            </View>
        </View>
    );
}
