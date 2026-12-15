/**
 * 초불이의 방 배치 (시안 '초불이의 방' 1·1-1, 방 그림 390 × 372 기준 좌표)
 * 화면 너비에 맞춰 방 전체를 같은 비율로 줄이거나 늘린다.
 */
export const ROOM_SIZE = { width: 390, height: 372 } as const;

/**
 * 이름표가 모두 들어가는 방 그림 높이. 이 아래(바닥 끝)는 하단 패널에 가려도 된다.
 * 화면이 낮으면 이 높이가 패널 위에 다 보이도록 방 전체를 줄인다.
 */
export const ROOM_LABEL_SAFE_HEIGHT = 340;

/** 이름표를 화면 가장자리에서 띄우는 거리 (px) */
export const LABEL_EDGE_INSET = 8;

/** 초불이 묶음(후광·그림자·캐릭터)의 기준 상자 = 후광 크기 */
export const CHARACTER_BOX = 151;

/**
 * 스프라이트 프레임 위치 (기준 상자 151 기준)
 * 새 시트는 초불이가 프레임을 크게 채워서, 예전 크기(146)의 80%인 117로 줄였다. (캐릭터 키 약 90)
 * 발바닥(프레임 y 93.36%)은 예전 발 위치(x 76.5, y 132)에 맞췄다.
 */
export const CHARACTER_SPRITE = { x: 18, y: 23, size: 117 } as const;

/** 바닥 그림자 (기준 상자 151 기준). 발바닥 아래에 붙어 있고 캐릭터와 같이 숨쉬지 않는다. */
export const CHARACTER_SHADOW = { x: 50.5, y: 124.5, width: 51, height: 11 } as const;

/** 묶음 안 발바닥 위치 (기준 상자 151 기준). 돌아다닐 때 발 위치로 묶음 위치를 구한다. */
export const CHARACTER_FEET = { x: 76.5, y: 132 } as const;

/**
 * 돌아다니는 바닥 마름모 (발바닥 기준, 방 좌표). 러그보다 넓고, 물건 자리는 WANDER_OBSTACLES로 뺀다.
 * depthScale: 맨 안쪽 0.93배 ~ 맨 앞 1.07배
 */
export const WANDER_AREA = { cx: 188, cy: 258, rx: 115, ry: 58, depthScale: 0.07 } as const;

/**
 * 발이 들어가면 안 되는 물건 바닥 (발바닥 좌표, 방 좌표). 방 그림 위에 초불이를 그리므로
 * 발이 물건 바닥 높이(y1~y2) 안에 있으면 물건 위에 올라선 것처럼 보인다. 물건보다 뒤(위)나 앞(아래)은 괜찮다.
 */
const WANDER_OBSTACLES = [
    /** 왼쪽 받침대 */
    { x1: 72, x2: 118, y1: 235, y2: 265 },
    /** 오른쪽 큐브 */
    { x1: 248, x2: 283, y1: 228, y2: 268 },
    /** 영수증 상자 */
    { x1: 228, x2: 270, y1: 278, y2: 320 },
] as const;

/** 초불이 몸 너비의 절반 (방 좌표). 물건 옆으로 이만큼 더 비킨다. */
const CHARACTER_HALF_WIDTH = 30;

/** 몇 번 뽑아도 빈자리가 안 나오면 마름모 가운데로 간다. */
const MAX_PICK_TRIES = 30;

/**
 * 돌아다닐 발 위치 하나. depth는 -1(맨 안쪽) ~ 1(맨 앞)이라 depthScale을 곱해 크기를 정한다.
 * random은 테스트에서 바꿔 넣는다.
 */
export function randomWanderFeet(random: () => number = Math.random) {
    const { cx, cy, rx, ry } = WANDER_AREA;
    for (let i = 0; i < MAX_PICK_TRIES; i++) {
        const dx = random() * 2 - 1;
        const dy = random() * 2 - 1;
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        const x = cx + dx * rx;
        const y = cy + dy * ry;
        const isOnObject = WANDER_OBSTACLES.some(
            (o) =>
                y >= o.y1 &&
                y <= o.y2 &&
                x >= o.x1 - CHARACTER_HALF_WIDTH &&
                x <= o.x2 + CHARACTER_HALF_WIDTH,
        );
        if (!isOnObject) return { x, y, depth: dy };
    }
    return { x: cx, y: cy, depth: 0 };
}

/** 방 상태별 초불이 묶음 위치와 크기 */
export const CHARACTER_SPOTS = {
    /** 방 가운데 러그 위 */
    center: { x: 114, y: 140, scale: 1 },
    /** 선반 앞 (1-1) */
    shelf: { x: 87, y: 147, scale: 132 / 151 },
} as const;

/** 방 안 물건 라벨 (알약 왼쪽 위 좌표) */
export const OBJECT_SPOTS = {
    frame: { x: 112, y: 37 },
    plant: { x: 208, y: 103 },
    desk: { x: 300, y: 193 },
    shelf: { x: 24, y: 228 },
    receipt: { x: 262, y: 301 },
} as const;

export type RoomObject = keyof typeof OBJECT_SPOTS;

/** 선반을 눌렀을 때 선반 둘레에 그리는 동그라미 */
export const SHELF_RING = { x: 53, y: 140, size: 74 } as const;

/** 선반 앞 말풍선 (1-1) */
export const SHELF_BUBBLE = { x: 120, y: 48, width: 240, tailLeft: 38 } as const;

/**
 * 방 가운데 초불이 위 말풍선 (2·4·8-2 응답). width는 px, 나머지는 방 좌표.
 * 말풍선 아래 끝은 초불이 머리 위(maxBottom)까지만 내려오고, 답이 길면 말풍선 안에서 스크롤한다.
 * 꼬리는 초불이(가운데 자리) 머리 가운데에 맞춘다.
 */
export const CENTER_BUBBLE = { x: 55, y: 30, width: 280, maxBottom: 158 } as const;
