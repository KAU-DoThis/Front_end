import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { shade, withAlpha } from '@/lib/color';
import type { Rect } from '@/shared/components/motion/DropletLayer';
import { AppText } from '@/shared/components/ui/AppText';
import { colors } from '@/styles/tokens';

/** 끌어오기 화살표 그림 크기 (시안 200 × 200) */
const ARROW_SIZE = 200;
/** 화살표 그림 안에서 동그라미(물방울 자리) 가운데 */
const ARROW_ORIGIN = { x: 150, y: 156 };
const DROPLET_SIZE = 26;
/** 물방울 둘레 고리 반지름 (시안 r20) */
const DROPLET_RING_RADIUS = 20;
/** 화살 끝과 받는 블록 테두리 사이 */
const ARROW_END_GAP = 10;
/** 화살촉 날개 길이 · 벌어진 각도 */
const ARROW_HEAD_LENGTH = 9;
const ARROW_HEAD_ANGLE = Math.PI / 6;
/** 곡선이 휘는 정도 (화살표 길이 대비) */
const ARROW_BEND = 0.2;
/** 여행 강조 바깥 고리 (시안 0 0 0 6 primary-600 18%) */
const SOURCE_RING = `0px 0px 0px 6px ${withAlpha(colors.primary[600], 0.18)}`;

interface TutorialMoveHintProps {
    /** 물방울을 뽑을 블록 (여행) */
    source: Rect;
    /** 물방울을 떨어뜨릴 블록 (생활비). 있으면 놓을 자리를 표시한다. (00-5-4) */
    target?: Rect;
    /** 물방울 색 (보내는 블록 물 색) */
    color: string;
    /** 화살표 옆 라벨 (00-5-3: 꾹 눌러 물방울 끌어오기) */
    label?: string;
}

/**
 * 블록 옮기기 안내 그림 (시안 00-5-3 · 00-5-4)
 * 뽑아낸 물방울에서 받는 블록 쪽으로 점선 화살표를 그린다. 누르기는 받지 않는다.
 */
export function TutorialMoveHint({ source, target, color, label }: TutorialMoveHintProps) {
    // 물방울은 보내는 블록 오른쪽 가운데쯤 (시안: 블록 왼쪽에서 76 · 가운데 높이)
    const dropletCenter = { x: source.x + source.width * 0.52, y: source.y + source.height / 2 };
    const arrowLeft = dropletCenter.x - ARROW_ORIGIN.x;
    const arrowTop = dropletCenter.y - ARROW_ORIGIN.y;

    return (
        <View pointerEvents="none" className="absolute inset-0">
            {target && (
                <>
                    <View
                        className="absolute items-center justify-center rounded-24 border-2 border-dashed border-primary-700"
                        style={{
                            left: target.x - 4,
                            top: target.y - 4,
                            width: target.width + 8,
                            height: target.height + 8,
                        }}
                    >
                        <View className="rounded-12 bg-primary-900 px-2.5 py-[5px]">
                            <AppText className="font-bold text-12 text-white">
                                여기에 떨어뜨려요
                            </AppText>
                        </View>
                    </View>
                    <View
                        className="absolute rounded-16 border-2 border-primary-700"
                        style={{
                            left: source.x - 4,
                            top: source.y - 4,
                            width: source.width + 8,
                            height: source.height + 8,
                            boxShadow: SOURCE_RING,
                        }}
                    />
                </>
            )}
            {target ? (
                <TargetArrow from={dropletCenter} target={target} />
            ) : (
                <Svg
                    width={ARROW_SIZE}
                    height={ARROW_SIZE}
                    viewBox={`0 0 ${ARROW_SIZE} ${ARROW_SIZE}`}
                    style={{ position: 'absolute', left: arrowLeft, top: arrowTop }}
                >
                    <Path
                        d="M150 140C150.287 139.21 150.561 138.431 150.823 137.662M150 92C150.369 92.7375 150.722 93.4826 151.06 94.2366M152.862 98.8447C153.378 100.386 153.821 101.972 154.182 103.612M154.985 108.494C155.16 110.085 155.259 111.729 155.274 113.434M155.092 118.38C154.963 119.965 154.767 121.601 154.496 123.293M153.549 128.149C153.195 129.699 152.783 131.294 152.31 132.937"
                        stroke={colors.primary[700]}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        fill="none"
                    />
                    <Path
                        d="M143 98L150 90L156 99"
                        stroke={colors.primary[700]}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
                    <Circle
                        cx={150}
                        cy={156}
                        r={20}
                        stroke={colors.primary[700]}
                        strokeOpacity={0.35}
                        strokeWidth={2}
                        fill="none"
                    />
                </Svg>
            )}
            {/* 뽑아낸 직후 물방울 (시안 drag/droplet · 뽑아낸 직후) */}
            <Svg
                width={DROPLET_SIZE}
                height={DROPLET_SIZE}
                viewBox="0 0 26 26"
                style={{
                    position: 'absolute',
                    left: dropletCenter.x - DROPLET_SIZE / 2,
                    top: dropletCenter.y - DROPLET_SIZE / 2,
                }}
            >
                <Circle cx={13} cy={13} r={12.5} fill={color} stroke={shade(color, 0.78)} />
                <Path
                    d="M9.97617 10.1925C12.4989 9.06934 14.1068 7.17721 13.5677 5.96632C13.0286 4.75543 10.5465 4.68432 8.02383 5.80749C5.50115 6.93066 3.89315 8.82279 4.43227 10.0337C4.9714 11.2446 7.45348 11.3157 9.97617 10.1925Z"
                    fill={colors.white}
                    fillOpacity={0.6}
                />
            </Svg>
            {label && (
                <View
                    className="absolute rounded-12 bg-white px-2.5 py-[5px]"
                    style={{ left: dropletCenter.x - 168, top: dropletCenter.y - 90 }}
                >
                    <AppText className="font-bold text-12">{label}</AppText>
                </View>
            )}
        </View>
    );
}

interface Point {
    x: number;
    y: number;
}

interface TargetArrowProps {
    /** 물방울 가운데 */
    from: Point;
    /** 받는 블록 */
    target: Rect;
}

/**
 * 물방울에서 받는 블록까지 휘어진 점선 화살표 (00-5-4)
 * 블록 배치가 화면마다 달라서, 두 블록의 실제 위치로 방향과 길이를 정한다.
 */
function TargetArrow({ from, target }: TargetArrowProps) {
    const center = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
    const toFrom = { x: from.x - center.x, y: from.y - center.y };
    // 받는 블록 가운데에서 물방울 쪽으로 그은 선이 테두리와 만나는 점
    const edgeScale = Math.min(
        toFrom.x === 0 ? Infinity : target.width / 2 / Math.abs(toFrom.x),
        toFrom.y === 0 ? Infinity : target.height / 2 / Math.abs(toFrom.y),
    );
    const distance = Math.hypot(toFrom.x, toFrom.y);
    if (distance === 0 || edgeScale >= 1) {
        return null;
    }
    const unit = { x: toFrom.x / distance, y: toFrom.y / distance };
    const end = {
        x: center.x + toFrom.x * edgeScale + unit.x * ARROW_END_GAP,
        y: center.y + toFrom.y * edgeScale + unit.y * ARROW_END_GAP,
    };
    const start = {
        x: from.x - unit.x * (DROPLET_RING_RADIUS + 4),
        y: from.y - unit.y * (DROPLET_RING_RADIUS + 4),
    };
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    // 가운데에서 옆으로 밀어 살짝 휘게 한다.
    const control = {
        x: (start.x + end.x) / 2 - unit.y * length * ARROW_BEND,
        y: (start.y + end.y) / 2 + unit.x * length * ARROW_BEND,
    };
    // 화살촉은 곡선이 끝나는 방향(조절점 → 끝점)을 따른다.
    const headAngle = Math.atan2(end.y - control.y, end.x - control.x);
    const wing = (side: 1 | -1) => ({
        x: end.x - ARROW_HEAD_LENGTH * Math.cos(headAngle + side * ARROW_HEAD_ANGLE),
        y: end.y - ARROW_HEAD_LENGTH * Math.sin(headAngle + side * ARROW_HEAD_ANGLE),
    });
    const left = wing(1);
    const right = wing(-1);

    return (
        <Svg width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0 }}>
            <Path
                d={`M${start.x} ${start.y}Q${control.x} ${control.y} ${end.x} ${end.y}`}
                stroke={colors.primary[700]}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray="2 5"
                fill="none"
            />
            <Path
                d={`M${left.x} ${left.y}L${end.x} ${end.y}L${right.x} ${right.y}`}
                stroke={colors.primary[700]}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
            <Circle
                cx={from.x}
                cy={from.y}
                r={DROPLET_RING_RADIUS}
                stroke={colors.primary[700]}
                strokeOpacity={0.35}
                strokeWidth={2}
                fill="none"
            />
        </Svg>
    );
}
