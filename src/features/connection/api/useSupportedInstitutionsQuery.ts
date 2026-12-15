import { useQuery } from '@tanstack/react-query';

import { getSupportedInstitutions } from './connectionApi';

/** 서버가 연동을 지원하는 기관 (여기 없는 기관은 로그인 없이 '준비 중' 화면을 보여 준다) */
export function useSupportedInstitutionsQuery() {
    return useQuery({
        queryKey: ['connection', 'institutions'],
        queryFn: getSupportedInstitutions,
        staleTime: 5 * 60 * 1000,
    });
}
