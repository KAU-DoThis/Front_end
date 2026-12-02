import { useWindowDimensions, View } from 'react-native';

import { cn } from '@/lib/cn';
import { USE_MOCK } from '@/lib/mock';
import { AppText } from '@/shared/components/ui/AppText';

/** 표준 배너 광고 비율 (320 × 50, 애드몹 BANNER). 화면 가로를 꽉 채우고 높이는 비율로 정한다. */
const BANNER_ASPECT_RATIO = 320 / 50;

/**
 * 블록 카드와 탭 사이의 배너 광고 자리 (시안에 없음). 화면 왼쪽 끝부터 오른쪽 끝까지 붙인다.
 * 화면의 좌우 여백(px-5) 안에 두므로 왼쪽은 -ml-5로 빼고, 너비는 화면 너비로 정한다.
 * (-mx-5만 주면 늘어난 너비가 잡히지 않아 오른쪽 끝에 닿지 않는다)
 * TODO: 광고 SDK(애드몹 등)를 붙이면 이 안에 배너를 넣는다. 그 전까지는 목업 모드에서만 회색 자리를 보여주고,
 * 실제 서버 모드에서는 빈 자리가 남지 않게 아무것도 그리지 않는다.
 */
export function ProductAdSlot({ className }: { className?: string }) {
    const { width } = useWindowDimensions();

    if (!USE_MOCK) {
        return null;
    }
    return (
        <View
            accessibilityLabel="광고 자리"
            className={cn('-ml-5 items-center justify-center bg-surface-neutral', className)}
            style={{ width, height: width / BANNER_ASPECT_RATIO }}
        >
            <AppText className="text-12 text-ink-disabled">광고</AppText>
        </View>
    );
}
