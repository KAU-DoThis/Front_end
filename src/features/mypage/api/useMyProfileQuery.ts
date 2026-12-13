import { useQuery } from '@tanstack/react-query';

import { getMyProfile } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';

export function useMyProfileQuery() {
    return useQuery({ queryKey: mypageKeys.profile(), queryFn: getMyProfile });
}
