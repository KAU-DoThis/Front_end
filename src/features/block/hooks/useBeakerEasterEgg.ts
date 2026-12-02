import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { BeakerEasterEggKind } from '@/shared/components/ui/BeakerEasterEgg';
import { useReduceMotion } from '@/shared/hooks/useReduceMotion';

import {
    isEasterEggEligible,
    pickEasterEgg,
    type EasterEggCandidate,
} from '@/features/block/utils/beakerEasterEgg';

/** 한 번 나오면 노는 시간 */
const SHOW_MS = 6_000;
/** 한 번 나오면 이만큼은 어느 화면에서도 다시 나오지 않는다. */
const COOLDOWN_MS = 5 * 60_000;

// shortcut: 앱을 다시 켜면 대기 시간이 초기화된다. 자주 나온다는 의견이 있으면 저장소에 남긴다.
let lastShownAt = 0;

/**
 * 비커 이스터에그를 띄울 블록과 모습. 화면에 들어올 때 한 번만 뽑는다. (한 번에 한 비커)
 * candidates는 useMemo로 넘긴다. 같은 포커스에서 데이터를 다시 받아도 또 뽑지 않는다.
 * 동작 줄이기를 켰거나, 노는 중에 그 블록이 조건을 벗어나면(위험·물 부족) 바로 숨긴다.
 */
export function useBeakerEasterEgg(candidates: EasterEggCandidate[], chance: number) {
    const isReducedMotion = useReduceMotion();
    const [egg, setEgg] = useState<{ blockId: number; kind: BeakerEasterEggKind } | null>(null);
    const hasRolled = useRef(false);

    // 화면을 떠나면 숨기고, 돌아오면 다시 뽑을 수 있게 한다. (대기 시간 안이면 안 나온다)
    useFocusEffect(
        useCallback(
            () => () => {
                hasRolled.current = false;
                setEgg(null);
            },
            [],
        ),
    );

    // 후보가 생기면(데이터가 오면) 이번 포커스에서 한 번 뽑는다.
    useFocusEffect(
        useCallback(() => {
            if (hasRolled.current || isReducedMotion || candidates.length === 0) return;
            hasRolled.current = true;
            if (Date.now() - lastShownAt < COOLDOWN_MS) return;
            const picked = pickEasterEgg(candidates, chance);
            if (!picked) return;
            lastShownAt = Date.now();
            setEgg(picked);
        }, [candidates, chance, isReducedMotion]),
    );

    // 잠깐 놀다가 사라진다.
    useEffect(() => {
        if (!egg) return;
        const timer = setTimeout(() => setEgg(null), SHOW_MS);
        return () => clearTimeout(timer);
    }, [egg]);

    const isStillEligible =
        !!egg &&
        candidates.some(
            (candidate) => candidate.blockId === egg.blockId && isEasterEggEligible(candidate),
        );
    return isReducedMotion || !isStillEligible ? null : egg;
}
