import { useQuery } from '@tanstack/react-query';

import { getLinkedAccounts } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';

export function useLinkedAccountsQuery() {
    return useQuery({ queryKey: mypageKeys.linkedAccounts(), queryFn: getLinkedAccounts });
}
