import { useTranslation } from 'react-i18next';

import { todayInKorea } from '@/lib/date';
import { getLanguage } from '@/lib/i18n';

const toDayNumber = (date: string) => {
    const [year, month, day] = date.slice(0, 10).split('-').map(Number);
    return Date.UTC(year, month - 1, day) / 86_400_000;
};

/**
 * 마지막으로 새로 가져온 시각(2026-12-13T09:00:00, 한국 시간)을 지금 언어로 바꾼다.
 * 오늘·어제는 한국 날짜 기준이다. 오늘 → "오늘 09:00", 어제 → "어제 09:00", 그 전 → "12월 1일"
 * 공통 formatRelativeDateTime은 한국어만 만들어서 마이 화면은 이 함수를 쓴다.
 */
export function useFormatSyncedAt() {
    const { t } = useTranslation('mypage');

    return (dateTime: string) => {
        const dayDiff = toDayNumber(todayInKorea()) - toDayNumber(dateTime);
        const time = dateTime.slice(11, 16);

        if (dayDiff === 0) {
            return t('syncedAt.today', { time });
        }
        if (dayDiff === 1) {
            return t('syncedAt.yesterday', { time });
        }
        const [year, month, day] = dateTime.slice(0, 10).split('-').map(Number);
        return new Intl.DateTimeFormat(getLanguage(), {
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
        }).format(new Date(Date.UTC(year, month - 1, day)));
    };
}
