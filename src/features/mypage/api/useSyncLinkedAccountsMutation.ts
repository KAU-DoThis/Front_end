import { useMutation, useQueryClient } from '@tanstack/react-query';

import { blockKeys } from '@/features/block/api/blockKeys';
import { syncLinkedAccounts } from '@/features/mypage/api/mypageApi';
import { mypageKeys } from '@/features/mypage/api/mypageKeys';
import { transactionKeys } from '@/features/transaction/api/transactionKeys';

/** [새로 가져오기]. 끝나면 계좌 목록(가져온 시각)과 잔액·거래를 쓰는 화면을 다시 받는다. */
export function useSyncLinkedAccountsMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: syncLinkedAccounts,
        onSuccess: () =>
            Promise.all([
                queryClient.invalidateQueries({ queryKey: mypageKeys.linkedAccounts() }),
                queryClient.invalidateQueries({ queryKey: blockKeys.all }),
                queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
            ]),
    });
}
