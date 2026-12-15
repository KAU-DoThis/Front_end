import { useQuery } from '@tanstack/react-query';

import { getUserSettings } from './authApi';
import { authKeys } from './authKeys';

/** 온보딩 상태 (GET /users/me/settings). 블록 확정 시각처럼 화면에서 읽을 값에 쓴다. */
export function useUserSettingsQuery() {
    return useQuery({ queryKey: authKeys.settings(), queryFn: () => getUserSettings() });
}
