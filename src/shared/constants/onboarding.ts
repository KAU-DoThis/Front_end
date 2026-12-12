/**
 * 온보딩 단계 (시안 ① 시작 · 가입 · 온보딩)
 * 1 계좌·카드 연동 → 2 튜토리얼 (계좌 분석을 기다리는 동안) → 3 블록 구성
 */
export const ONBOARDING_TOTAL_STEPS = 3;

export const ONBOARDING_STEP = {
    CONNECT: 1,
    TUTORIAL: 2,
    BLOCK_SETUP: 3,
} as const;
