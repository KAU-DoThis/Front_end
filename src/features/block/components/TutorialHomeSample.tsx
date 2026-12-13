import type { RefObject } from 'react';
import {
    Image,
    ScrollView,
    View,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';
import { useDragState } from '@/shared/components/motion/DropletLayer';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { Mascot } from '@/shared/components/ui/Mascot';
import { colors } from '@/styles/tokens';

import { AssetCardPager } from '@/features/block/components/AssetCardPager';
import { BlockGrid } from '@/features/block/components/BlockGrid';
import { HomeHeader } from '@/features/block/components/HomeHeader';
import { PendingMoneySection } from '@/features/block/components/PendingMoneySection';
import type { HomeBlock } from '@/features/block/types/block';
import type { BlockHome } from '@/features/block/types/blockHome';

/** 하단 탭 (TabBar와 같은 모양 · 누를 수 없음) */
const SAMPLE_TABS = [
    { label: '블록', icon: require('@/assets/icons/tab-block.png'), isFocused: true },
    { label: '내역', icon: require('@/assets/icons/tab-transactions.png'), isFocused: false },
    { label: '절약', icon: require('@/assets/icons/tab-saving.png'), isFocused: false },
    { label: '리포트', icon: require('@/assets/icons/tab-report.png'), isFocused: false },
];

interface TutorialHomeSampleProps {
    home: BlockHome;
    /** 예시 홈 스크롤. 사용자는 못 움직이고, 설명할 블록이 가려질 때만 코드로 내린다. */
    scrollRef: RefObject<ScrollView | null>;
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    /** 내 블록 영역 (기능 1 · 블록 1/3 스포트라이트) */
    gridRef: RefObject<View | null>;
    /** 나눌 돈 영역 (기능 2) */
    pendingRef: RefObject<View | null>;
    /** 가운데 에이전트 버튼 (기능 3) */
    agentRef: RefObject<View | null>;
    /** 꾹 눌러 끌 수 있는 블록 (체험 중 여행 블록만). 설명 중에는 모두 false */
    canDragBlock: (block: HomeBlock) => boolean;
    onDropBlock: (fromBlockId: number, toBlockId: number) => void;
    onDraggingChange: (isDragging: boolean) => void;
}

/**
 * 튜토리얼 예시 홈 (시안 Tutorial/HomeSample). 01 홈과 같은 컴포넌트에 예시 데이터를 넣어 그린다.
 * 블록 말고는 누를 수 없다. (DropletLayerProvider 안에서 쓴다)
 */
export function TutorialHomeSample({
    home,
    scrollRef,
    onScroll,
    gridRef,
    pendingRef,
    agentRef,
    canDragBlock,
    onDropBlock,
    onDraggingChange,
}: TutorialHomeSampleProps) {
    const { sourceId } = useDragState();
    // 드래그 중엔 블록 말고는 흐리게 (03-1과 같음)
    const dimClass = sourceId !== null ? 'opacity-40' : undefined;

    return (
        <View className="flex-1 bg-white">
            <ScrollView
                ref={scrollRef}
                scrollEnabled={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                className="flex-1"
                contentContainerClassName="pb-6"
            >
                <View pointerEvents="none" className={dimClass}>
                    <HomeHeader />
                </View>
                <View className="px-5">
                    <View pointerEvents="none" className={dimClass}>
                        <AssetCardPager home={home} />
                    </View>

                    <View
                        pointerEvents="none"
                        className={cn('mt-5 flex-row items-center', dimClass)}
                    >
                        <AppText className="font-bold text-17">
                            내 블록{' '}
                            <AppText className="text-17 text-ink-sub">{home.blocks.length}</AppText>
                        </AppText>
                        <View className="ml-3 h-8 flex-row items-center gap-0.5 rounded-16 border border-dashed border-primary-700 px-2.5">
                            <Icon
                                name="plus"
                                size={10}
                                strokeWidth={1.65}
                                color={colors.primary[700]}
                            />
                            <AppText className="font-semibold text-12 text-primary-700">
                                블록 추가
                            </AppText>
                        </View>
                        <AppText className="ml-auto text-12 text-ink-sub">
                            꾹 눌러서 다른 블록으로 옮기기
                        </AppText>
                    </View>

                    <View
                        ref={pendingRef}
                        collapsable={false}
                        pointerEvents="none"
                        className={cn('mt-3', dimClass)}
                    >
                        <PendingMoneySection items={home.pendingMoney} />
                    </View>

                    {/* 홈(01)과 같은 드래그. 설명 중에는 제스처만 끄고 화면 구조는 그대로 둔다. */}
                    <View ref={gridRef} collapsable={false} className="mt-3">
                        <BlockGrid
                            blocks={home.blocks}
                            totalAssets={home.totalAssets}
                            onPressBlock={() => undefined}
                            onDropBlock={onDropBlock}
                            onDraggingChange={onDraggingChange}
                            canDragBlock={canDragBlock}
                        />
                    </View>

                    <View className={cn('mt-3.5 items-center', dimClass)}>
                        <View className="rounded-12 bg-surface-neutral px-2.5 py-1">
                            <AppText className="text-11 text-ink-sub">
                                예시 데이터예요 · 실제 계좌와 무관해요
                            </AppText>
                        </View>
                    </View>
                </View>
            </ScrollView>
            <SampleTabBar agentRef={agentRef} />
        </View>
    );
}

/** 하단 탭 바 모양 (shared TabBar와 같은 치수 · 튜토리얼에서는 누를 수 없다) */
function SampleTabBar({ agentRef }: { agentRef: RefObject<View | null> }) {
    const insets = useSafeAreaInsets();
    const tabs = SAMPLE_TABS.map((tab) => (
        <View key={tab.label} className="h-17 flex-1 items-center justify-center gap-1">
            <Image
                source={tab.icon}
                className="h-6 w-6"
                style={{ tintColor: tab.isFocused ? colors.primary[700] : colors.ink.sub }}
            />
            <AppText
                className={cn(
                    'text-12',
                    tab.isFocused ? 'font-semibold text-primary-700' : 'text-ink-sub',
                )}
            >
                {tab.label}
            </AppText>
        </View>
    ));

    tabs.splice(
        2,
        0,
        <View key="agent" className="h-17 flex-1 items-center justify-end pb-1.5">
            <View
                ref={agentRef}
                collapsable={false}
                className="absolute -top-6.5 h-14.5 w-14.5 items-center justify-center rounded-full border border-primary-100 bg-primary-50"
            >
                <Mascot className="h-11 w-11" />
            </View>
            <AppText className="font-bold text-12 text-primary-700">초불이의 방</AppText>
        </View>,
    );

    return (
        <View
            pointerEvents="none"
            className="flex-row border-t border-line bg-white"
            style={{ paddingBottom: Math.max(insets.bottom, 7) }}
        >
            {tabs}
        </View>
    );
}
