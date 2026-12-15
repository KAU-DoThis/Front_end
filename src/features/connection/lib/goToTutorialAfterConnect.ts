import { router } from 'expo-router';

import { findInstitution, toFullName } from '@/features/connection/constants/institutions';
import type { LinkFailure } from '@/features/connection/stores/connectionFlowStore';
import { toListParam } from '@/lib/listParam';

const toFullNames = (codes: string[]) =>
    codes.map((code) => {
        const institution = findInstitution(code);
        return institution ? toFullName(institution) : '기관';
    });

/**
 * 하나라도 연결되면 튜토리얼 → 블록 구성(04)으로 간다.
 * 04 위쪽 안내(5-10)에 쓰려고 연결된 기관과 빠진 기관 이름을 같이 넘긴다.
 */
export function goToTutorialAfterConnect(
    { connectedCodes, failures }: { connectedCodes: string[]; failures: LinkFailure[] },
    mode: 'push' | 'replace',
) {
    const params = {
        connected: toListParam(toFullNames(connectedCodes)),
        failed: toListParam(toFullNames(failures.map(({ institution }) => institution.code))),
    };
    router[mode]({ pathname: '/onboarding/tutorial', params });
}
