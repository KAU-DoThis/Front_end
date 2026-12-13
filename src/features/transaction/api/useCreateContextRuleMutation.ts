import { useMutation } from '@tanstack/react-query';

import { createContextRule } from './transactionApi';

/** 규칙 저장: 다음부터 같은 거래는 묻지 않고 자동으로 적용한다. */
export function useCreateContextRuleMutation() {
    return useMutation({ mutationFn: createContextRule });
}
