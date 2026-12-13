import { Image, useWindowDimensions } from 'react-native';

import { cn } from '@/lib/cn';
import { USE_MOCK } from '@/lib/mock';

/** 표준 배너 광고 비율 (320 × 50, 애드몹 BANNER). 화면 가로를 꽉 채우고 높이는 비율로 정한다. */
const BANNER_ASPECT_RATIO = 320 / 50;

const SHOW_MOCK_AD = USE_MOCK || process.env.EXPO_PUBLIC_DEMO_AD === 'true';

/**
 * shortcut: 발표용 목업 배너 이미지(가상 은행). 광고 SDK·광고 API가 생기면 이 source를 그 이미지로 바꾼다.
 */
const BANNER_SOURCE = require('@/assets/images/ads/product-banner-mock.png');

/**
 * 블록 카드와 탭 사이의 배너 광고 자리. 화면 왼쪽 끝부터 오른쪽 끝까지 붙인다.
 * 화면의 좌우 여백(px-5) 안에 두므로 왼쪽은 -ml-5로 빼고, 너비는 화면 너비로 정한다.
 * (-mx-5만 주면 늘어난 너비가 잡히지 않아 오른쪽 끝에 닿지 않는다)
 */
export function ProductAdSlot({ className }: { className?: string }) {
    const { width } = useWindowDimensions();

    // 없는 상품 광고가 실제 공시 목록 옆에 나오지 않게, 목업 모드와 시연 빌드에서만 보여준다.
    if (!SHOW_MOCK_AD) return null;

    return (
        <Image
            source={BANNER_SOURCE}
            accessibilityRole="image"
            accessibilityLabel="광고: 가람은행 목표달성 적금, 최고 연 3.8%"
            className={cn('-ml-5', className)}
            style={{ width, height: width / BANNER_ASPECT_RATIO }}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
        />
    );
}
