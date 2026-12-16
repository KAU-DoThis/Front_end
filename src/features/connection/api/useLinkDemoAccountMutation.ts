import { useMutation } from '@tanstack/react-query';

import { linkDemoAccount } from './connectionApi';

/** 개발자 계좌로 진행해보기. 중복 연결을 막으려고 다시 시도하지 않는다. */
export function useLinkDemoAccountMutation() {
    return useMutation({ mutationFn: linkDemoAccount, retry: false });
}
