import { useMutation } from '@tanstack/react-query';

import { linkInstitution } from './connectionApi';

/**
 * 기관 1곳 연결. 같은 기관이 두 번 등록되지 않게 다시 시도하지 않는다.
 * mutation 변수에 비밀번호가 담기므로 끝나면 캐시에서 바로 지운다(gcTime 0). 화면도 결과를 받으면 reset()한다.
 */
export function useLinkInstitutionMutation() {
    return useMutation({ mutationFn: linkInstitution, retry: false, gcTime: 0 });
}
