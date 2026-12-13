import { useQuery } from '@tanstack/react-query';

import { getNotificationSettings } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';

export function useNotificationSettingsQuery() {
    return useQuery({
        queryKey: mypageKeys.notificationSettings(),
        queryFn: getNotificationSettings,
    });
}
