import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteAgentRule } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';

export function useDeleteAgentRuleMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (ruleId: number) => deleteAgentRule(ruleId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: mypageKeys.agentRules() }),
    });
}
