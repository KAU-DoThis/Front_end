import { useQuery } from '@tanstack/react-query';

import { getAgentRules } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';

export function useAgentRulesQuery() {
    return useQuery({ queryKey: mypageKeys.agentRules(), queryFn: getAgentRules });
}
