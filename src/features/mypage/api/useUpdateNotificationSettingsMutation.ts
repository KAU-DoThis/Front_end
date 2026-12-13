import { useMutation, useQueryClient } from '@tanstack/react-query';

import { updateNotificationSettings } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';
import type {
    NotificationSettings,
    NotificationSettingsPatch,
} from '@/features/mypage/types/mypage';

/**
 * 알림 설정 수정. 토글이 바로 움직이도록 화면 값을 먼저 바꾸고, 실패하면 이전 값으로 되돌린다.
 */
export function useUpdateNotificationSettingsMutation() {
    const queryClient = useQueryClient();
    const queryKey = mypageKeys.notificationSettings();

    return useMutation({
        // 저장은 GET 뒤 바뀐 값만 덮어 PUT 한다. 연달아 바꾸면 앞 저장이 끝난 뒤에 돌게 해 앞 변경이 되돌아가지 않게 한다.
        scope: { id: 'notification-settings' },
        mutationFn: (patch: NotificationSettingsPatch) => updateNotificationSettings(patch),
        onMutate: async (patch) => {
            // 진행 중인 조회가 바꾼 값을 덮어쓰지 않게 멈춘다.
            await queryClient.cancelQueries({ queryKey });
            const previous = queryClient.getQueryData<NotificationSettings>(queryKey);
            if (previous) {
                queryClient.setQueryData<NotificationSettings>(queryKey, {
                    ...previous,
                    ...patch,
                });
            }
            return { previous };
        },
        onError: (_error, _patch, context) => {
            if (context?.previous) {
                queryClient.setQueryData(queryKey, context.previous);
            }
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey }),
    });
}
