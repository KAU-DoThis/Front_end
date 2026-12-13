import { View } from 'react-native';
import Svg, { Ellipse, Path, Rect as SvgRect } from 'react-native-svg';

import type { Rect } from '@/shared/components/motion/DropletLayer';
import { colors } from '@/styles/tokens';

/** 스포트라이트 막 진하기 (시안 76%) */
const DIM_OPACITY = 0.8;
/** 구멍 둘레 테두리와 구멍 사이 간격 */
const BORDER_GAP = 2;

export interface SpotlightHole extends Rect {
    shape: 'rect' | 'ellipse';
    /** rect일 때 모서리 */
    radius?: number;
}

interface TutorialSpotlightProps {
    width: number;
    height: number;
    /** 없으면 구멍 없이 덮기만 한다. */
    hole: SpotlightHole | null;
}

function roundedRectPath({ x, y, width, height }: Rect, radius: number) {
    const r = Math.min(radius, width / 2, height / 2);
    return [
        `M${x + r} ${y}`,
        `H${x + width - r}`,
        `A${r} ${r} 0 0 1 ${x + width} ${y + r}`,
        `V${y + height - r}`,
        `A${r} ${r} 0 0 1 ${x + width - r} ${y + height}`,
        `H${x + r}`,
        `A${r} ${r} 0 0 1 ${x} ${y + height - r}`,
        `V${y + r}`,
        `A${r} ${r} 0 0 1 ${x + r} ${y}`,
        'Z',
    ].join(' ');
}

function ellipsePath({ x, y, width, height }: Rect) {
    const rx = width / 2;
    const ry = height / 2;
    const cy = y + ry;
    return `M${x} ${cy} A${rx} ${ry} 0 1 0 ${x + width} ${cy} A${rx} ${ry} 0 1 0 ${x} ${cy} Z`;
}

/**
 * 튜토리얼 스포트라이트 (시안 Tutorial/Spotlight · 딤 + 스포트라이트 테두리)
 * 화면을 어둡게 덮고 설명하는 영역만 뚫어 둔다. 누르기는 받지 않는다.
 */
export function TutorialSpotlight({ width, height, hole }: TutorialSpotlightProps) {
    const holePath = hole
        ? hole.shape === 'ellipse'
            ? ellipsePath(hole)
            : roundedRectPath(hole, hole.radius ?? 0)
        : '';

    return (
        <View pointerEvents="none" className="absolute inset-0">
            <Svg width={width} height={height}>
                <Path
                    d={`M0 0H${width}V${height}H0Z ${holePath}`}
                    fill={colors.primary[900]}
                    fillOpacity={DIM_OPACITY}
                    fillRule="evenodd"
                />
                {hole &&
                    (hole.shape === 'ellipse' ? (
                        <Ellipse
                            cx={hole.x + hole.width / 2}
                            cy={hole.y + hole.height / 2}
                            rx={hole.width / 2 + BORDER_GAP}
                            ry={hole.height / 2 + BORDER_GAP}
                            stroke={colors.primary[300]}
                            strokeWidth={2}
                            fill="none"
                        />
                    ) : (
                        <SvgRect
                            x={hole.x - BORDER_GAP}
                            y={hole.y - BORDER_GAP}
                            width={hole.width + BORDER_GAP * 2}
                            height={hole.height + BORDER_GAP * 2}
                            rx={(hole.radius ?? 0) + BORDER_GAP}
                            stroke={colors.primary[300]}
                            strokeWidth={2}
                            fill="none"
                        />
                    ))}
            </Svg>
        </View>
    );
}
