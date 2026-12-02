import type { BeakerEasterEggKind } from '@/shared/components/ui/BeakerEasterEgg';
import type { Status } from '@/shared/components/ui/StatusTag';

/**
 * 비커 이스터에그: 비커 물속에서 가끔 초불이가 잠수하거나 튜브를 끼고 떠 있다. (위에서 내려다본 모습)
 * 물이 찬 면 안에서만 떠다니므로, 물 면이 초불이가 들어갈 만큼 넓은 비커만 고른다.
 */

export interface EasterEggCandidate {
    blockId: number;
    fillRate: number;
    status: Status;
    /** 비커 높이 (px). 물 면 높이 = 비커 높이 × 물 높이 */
    beakerHeight: number;
}

/** 물이 이만큼(%)은 차 있어야 나온다. */
const MIN_FILL_RATE = 30;
/** 물 면 높이가 이만큼(px)은 되어야 나온다. (BeakerEasterEgg의 초불이 44px + 물결·여백) */
const MIN_WATER_HEIGHT = 56;

/** 화면에 들어올 때 이스터에그가 나올 확률 */
export const EASTER_EGG_CHANCE = { home: 0.15, detail: 0.2 } as const;

/**
 * 나올 비커 하나와 모습을 고른다. 안 나오면 null
 * 위험(DANGER) 블록에서는 놀지 않는다. random은 테스트에서 바꿔 넣는다.
 */
export function pickEasterEgg(
    candidates: EasterEggCandidate[],
    chance: number,
    random: () => number = Math.random,
): { blockId: number; kind: BeakerEasterEggKind } | null {
    const eligible = candidates.filter(
        (candidate) =>
            candidate.status !== 'DANGER' &&
            candidate.fillRate >= MIN_FILL_RATE &&
            (candidate.beakerHeight * candidate.fillRate) / 100 >= MIN_WATER_HEIGHT,
    );
    if (eligible.length === 0 || random() >= chance) return null;
    const picked = eligible[Math.min(eligible.length - 1, Math.floor(random() * eligible.length))];
    return { blockId: picked.blockId, kind: random() < 0.5 ? 'dive' : 'float' };
}
