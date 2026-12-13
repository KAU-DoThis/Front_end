#!/usr/bin/env python3
"""
초불이 스프라이트 기분별 색 입히기

건하가 준 원본 시트(연두)에서 몸 연두색만 골라 기분별 색으로 바꾼 시트를 만든다.
볼터치·눈물·입·돋보기·물음표 같은 다른 색은 그대로 둔다.

    행복·중간 → 초록(원본)   걱정 → 노랑   슬픔 → 주황   분노 → 빨강   잘 때 → 보라

- 기분별 시트(idle_breath_sad 등)는 자기 기분 색 한 벌만 만든다 (파일 이름 그대로).
- 기분 공통 시트(idle_blink 등)는 초록·노랑·주황·빨강 네 벌을 만든다 (idle_blink_yellow@2x.png 처럼 뒤에 색 이름).
- sleep은 보라 한 벌만 만든다.
- effects/rain_cloud@2x.png는 가장자리 분홍빛을 지워서 복사하고, 붙일 위치를 sprites.json에 적는다.

필요한 것:  pip install pillow numpy opencv-python-headless
사용법:     python scripts/recolor_mascot.py <원본 폴더> <결과 폴더>
"""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

# 색 이름 → (OpenCV 색상값 0~180, 채도 배율, 밝기 배율). green은 원본 그대로
TINTS: dict[str, tuple[int, float, float] | None] = {
    'green': None,
    'yellow': (26, 1.35, 1.0),
    'orange': (13, 1.5, 0.97),
    'red': (1, 1.4, 0.95),
    'purple': (135, 0.85, 1.0),
}

MOOD_TINT = {
    'happy': 'green',
    'neutral': 'green',
    'worried': 'yellow',
    'sad': 'orange',
    'angry': 'red',
}
SLEEP_TINT = 'purple'
COMMON_TINTS = ['green', 'yellow', 'orange', 'red']

# 원본 몸 연두색 범위 (OpenCV HSV). 이 범위만 색을 바꾼다
BODY_HUE = (28, 85)
BODY_MIN_SAT = 35
SOURCE_HUE = 45  # 원본 연두의 대표 색상값

# 볼터치(복숭아색). 몸 색이 바뀌면 노랗게 보여서 분홍으로 돌린다
BLUSH_HUE = (12, 28)
BLUSH_SAT = (55, 115)
BLUSH_TO_HUE = 172

# 먹구름: 슬픔일 때 머리 위에 겹친다 (512 프레임 기준 px)
RAIN_CLOUD = {
    'file': 'effects/rain_cloud@2x.png',
    'moods': ['sad'],
    # 시트에 구름이 이미 그려져 있거나(walk_sad) 기분을 안 보여주는 동작(sleep)은 겹치지 않는다
    'skipSheets': ['walk_sad', 'sleep'],
    'width': 113,
    # 구름 가로 중앙 x, 구름 위쪽 y. 오른쪽은 left를 좌우 반전 (x → 512 - x)
    'position': {
        'front': {'centerX': 256, 'top': 4},
        'left': {'centerX': 291, 'top': 16},
    },
}


def _to_rgb(hsv: np.ndarray) -> np.ndarray:
    return cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)


def recolor(rgba: np.ndarray, tint: str) -> np.ndarray:
    """몸 연두색만 tint 색으로 바꾼다. 경계는 살짝 흐리게 섞어서 계단이 안 생기게 한다."""
    spec = TINTS[tint]
    if spec is None:
        return rgba
    hue, sat_scale, val_scale = spec

    hsv = cv2.cvtColor(np.ascontiguousarray(rgba[..., :3]), cv2.COLOR_RGB2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    body = ((h >= BODY_HUE[0]) & (h <= BODY_HUE[1]) & (s >= BODY_MIN_SAT)).astype(np.float32)
    body = cv2.GaussianBlur(body, (3, 3), 0)[..., None]
    blush = (
        (h >= BLUSH_HUE[0]) & (h < BLUSH_HUE[1])
        & (s >= BLUSH_SAT[0]) & (s <= BLUSH_SAT[1])
        & (rgba[..., 3] > 150)
    ).astype(np.float32)
    blush = cv2.GaussianBlur(blush, (3, 3), 0)[..., None]

    tinted = hsv.copy()
    tinted[..., 0] = (h - SOURCE_HUE + hue) % 180
    tinted[..., 1] = s * sat_scale
    tinted[..., 2] = v * val_scale

    pink = hsv.copy()
    pink[..., 0] = BLUSH_TO_HUE
    pink[..., 1] = s * 0.9

    out = rgba[..., :3].astype(np.float32)
    out = _to_rgb(tinted) * body + out * (1 - body)
    out = _to_rgb(pink) * blush + out * (1 - blush)
    return np.dstack([out.astype(np.uint8), rgba[..., 3]])


def defringe_cloud(rgba: np.ndarray) -> np.ndarray:
    """먹구름 가장자리에 남은 분홍빛(배경 지운 자국)을 구름 회색으로 칠한다. 빗방울(파랑)은 건드리지 않는다."""
    a = rgba.astype(int)
    r, g, b, alpha = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    solid = (alpha > 200).astype(np.uint8)
    inner = cv2.erode(solid, np.ones((13, 13), np.uint8))
    edge = (alpha > 0) & (inner == 0)
    pinkish = edge & (r > g + 4) & (b >= g - 2) & (b < r + 40) & ~(b > r + 25)
    out = rgba.copy()
    out[pinkish, :3] = (78, 81, 86)
    return out


def tints_for(sheet: dict) -> list[str]:
    if sheet.get('mood'):
        return [MOOD_TINT[sheet['mood']]]
    if sheet['action'] == 'sleep':
        return [SLEEP_TINT]
    return COMMON_TINTS


def main() -> None:
    ap = argparse.ArgumentParser(description='초불이 스프라이트 기분별 색 입히기')
    ap.add_argument('src', type=Path, help='원본 시트 폴더 (sprites.json 포함)')
    ap.add_argument('dst', type=Path, help='결과 폴더')
    args = ap.parse_args()

    src_json = json.loads((args.src / 'sprites.json').read_text(encoding='utf-8'))
    args.dst.mkdir(parents=True, exist_ok=True)

    out = {k: v for k, v in src_json.items() if k != 'sheets'}
    out['tints'] = {**MOOD_TINT, 'sleep': SLEEP_TINT}
    out['sheets'] = {}

    for name, sheet in src_json['sheets'].items():
        image = np.asarray(Image.open(args.src / sheet['file']).convert('RGBA'))
        common = not sheet.get('mood') and sheet['action'] != 'sleep'
        for tint in tints_for(sheet):
            key = f'{name}_{tint}' if common else name
            file = f'{key}@2x.png'
            Image.fromarray(recolor(image, tint)).save(args.dst / file)
            out['sheets'][key] = {**sheet, 'file': file, 'tint': tint}

    cloud_src = args.src / RAIN_CLOUD['file']
    if cloud_src.exists():
        (args.dst / 'effects').mkdir(exist_ok=True)
        cloud = np.asarray(Image.open(cloud_src).convert('RGBA'))
        Image.fromarray(defringe_cloud(cloud)).save(args.dst / RAIN_CLOUD['file'])
        out['effects'] = {'rainCloud': RAIN_CLOUD}
    else:
        print(f'먹구름 파일이 없어 건너뜀: {cloud_src}')

    (args.dst / 'sprites.json').write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{len(out["sheets"])}개 시트 → {args.dst}')


if __name__ == '__main__':
    main()
