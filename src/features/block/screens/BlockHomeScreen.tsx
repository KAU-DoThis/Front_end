import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { cn } from '@/lib/cn';
import { formatWon } from '@/lib/format';
import { Screen } from '@/shared/components/layout/Screen';
import { DropletLayerProvider, useDragState } from '@/shared/components/motion/DropletLayer';
import { AppText } from '@/shared/components/ui/AppText';
import { getWaterColor } from '@/shared/components/ui/BlockBeaker';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

import { useBlockHomeQuery } from '@/features/block/api/useBlockHomeQuery';
import { AddBlockSheet } from '@/features/block/components/AddBlockSheet';
import { AgentBanner } from '@/features/block/components/AgentBanner';
import { AssetCardPager } from '@/features/block/components/AssetCardPager';
import { BlockGrid } from '@/features/block/components/BlockGrid';
import { DragHint } from '@/features/block/components/DragHint';
import { HomeHeader } from '@/features/block/components/HomeHeader';
import { PendingMoneySection } from '@/features/block/components/PendingMoneySection';
import { TransferSheet } from '@/features/block/components/TransferSheet';
import type { HomeBlock } from '@/features/block/types/block';
import type { AgentMessage, BlockHome, PendingMoney } from '@/features/block/types/blockHome';
import { usePushPermissionPrompt } from '@/features/notification/hooks/usePushPermissionPrompt';
import {
    useCoachActivityStore,
    type CoachMove,
} from '@/features/suggestion/stores/coachActivityStore';
import { withRo } from '@/features/suggestion/utils/coachText';
import { QuickInputSheet } from '@/features/transaction/components/QuickInputSheet';

/** 01 홈 · 블록 탭 */
export function BlockHomeScreen() {
    const { data: home, isPending, isError, refetch } = useBlockHomeQuery();
    // 온보딩을 마치고 처음 홈에 들어오면 알림 권한을 한 번 묻는다.
    usePushPermissionPrompt();
    const [isQuickInputOpen, setIsQuickInputOpen] = useState(false);

    return (
        <Screen edges={['top']}>
            <HomeHeader
                hasUnreadNotification={(home?.unreadNotificationCount ?? 0) > 0}
                onPressQuickInput={() => setIsQuickInputOpen(true)}
            />
            {isPending ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={colors.primary[700]} />
                </View>
            ) : isError ? (
                <View className="flex-1 items-center justify-center gap-4 px-5">
                    <AppText className="text-ink-sub">홈 정보를 불러오지 못했어요</AppText>
                    <Button
                        title="다시 시도"
                        variant="secondary"
                        size="sm"
                        onPress={() => refetch()}
                    />
                </View>
            ) : (
                // 물방울은 스크롤 영역 위 레이어에 그린다. (블록 안에 그리면 잘린다)
                <DropletLayerProvider>
                    <HomeContent home={home} />
                </DropletLayerProvider>
            )}
            {/* 저장하면 시트의 mutation이 blockKeys.all을 갱신해서 홈 잔액도 바로 바뀐다. */}
            <QuickInputSheet isOpen={isQuickInputOpen} onClose={() => setIsQuickInputOpen(false)} />
        </Screen>
    );
}

interface TransferTarget {
    fromBlockId: number;
    toBlockId: number;
}

function HomeContent({ home }: { home: BlockHome }) {
    const [isDragging, setIsDragging] = useState(false);
    const [transfer, setTransfer] = useState<TransferTarget | null>(null);
    const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
    // 열 때마다 바꿔서 지난번 입력값이 남지 않게 한다.
    const [addBlockFormKey, setAddBlockFormKey] = useState(0);
    const { sourceId, hoverId } = useDragState();

    const sourceBlock = home.blocks.find((block) => block.blockId === sourceId) ?? null;
    const hoverBlock = home.blocks.find((block) => block.blockId === hoverId) ?? null;
    // 드래그 중엔 블록 말고는 흐리게 (03-1)
    const dimClass = sourceBlock ? 'opacity-40' : undefined;
    // 4-1: 방금 초불이가 옮긴 일이 있으면 배너를 그 이야기로 바꾼다.
    // 되돌렸거나, 그 뒤로 돈이 또 움직여 지금 값이 옮긴 직후와 다르면 원래 배너로 돌아간다.
    const lastMove = useCoachActivityStore((state) => state.moves[0]);
    const recentMove =
        lastMove && !lastMove.undoResult && isMoveCurrent(lastMove, home) ? lastMove : null;
    const agentMessage = recentMove ? toMoveMessage(recentMove) : home.agentMessage;

    const handlePressBlock = (block: HomeBlock) => {
        router.push({ pathname: '/block/[blockId]', params: { blockId: String(block.blockId) } });
    };

    const handleSplit = (item: PendingMoney) => {
        router.push({
            pathname: '/allocation/[waitingFundId]',
            params: { waitingFundId: String(item.waitingFundId) },
        });
    };

    return (
        <View className="flex-1">
            <ScrollView contentContainerClassName="px-5 pb-10" scrollEnabled={!isDragging}>
                <View className={dimClass}>
                    <AssetCardPager home={home} />
                </View>
                {agentMessage && (
                    <View className={cn('mt-3', dimClass)}>
                        <AgentBanner
                            message={agentMessage}
                            onPress={() =>
                                router.push(
                                    recentMove
                                        ? {
                                              pathname: '/agent',
                                              params: { proposalId: String(recentMove.proposalId) },
                                          }
                                        : '/agent',
                                )
                            }
                        />
                    </View>
                )}

                <View className={cn('mt-5 flex-row items-center', dimClass)}>
                    <AppText className="font-bold text-17">
                        내 블록{' '}
                        <AppText className="text-17 text-ink-sub">{home.blocks.length}</AppText>
                    </AppText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="블록 추가"
                        hitSlop={6}
                        onPress={() => {
                            setAddBlockFormKey((key) => key + 1);
                            setIsAddBlockOpen(true);
                        }}
                        className="ml-3 h-8 flex-row items-center gap-0.5 rounded-16 border border-dashed border-primary-700 px-2.5 active:bg-primary-50"
                    >
                        <Icon
                            name="plus"
                            size={10}
                            strokeWidth={1.65}
                            color={colors.primary[700]}
                        />
                        <AppText className="font-semibold text-12 text-primary-700">
                            블록 추가
                        </AppText>
                    </Pressable>
                    <AppText className="ml-auto text-12 text-ink-sub">
                        꾹 눌러서 다른 블록으로 옮기기
                    </AppText>
                </View>

                <View className={cn('mt-3', dimClass)}>
                    <PendingMoneySection items={home.pendingMoney} onSplit={handleSplit} />
                </View>

                <View className="mt-3">
                    <BlockGrid
                        blocks={home.blocks}
                        totalAssets={home.totalAssets}
                        onPressBlock={handlePressBlock}
                        onDropBlock={(fromBlockId, toBlockId) =>
                            setTransfer({ fromBlockId, toBlockId })
                        }
                        onDraggingChange={setIsDragging}
                    />
                </View>
            </ScrollView>

            {sourceBlock && (
                <DragHint
                    color={getWaterColor(sourceBlock.color, sourceBlock.status)}
                    targetName={hoverBlock?.name ?? null}
                />
            )}

            {/* 03-1에서 놓으면 두 블록이 채워진 03-2가 열린다. 둘 다 직접 고른 이동이라 고정하지 않는다. */}
            <TransferSheet
                isOpen={transfer !== null}
                onClose={() => setTransfer(null)}
                initialFromBlockId={transfer?.fromBlockId ?? null}
                initialToBlockId={transfer?.toBlockId ?? null}
            />
            <AddBlockSheet
                isOpen={isAddBlockOpen}
                onClose={() => setIsAddBlockOpen(false)}
                formKey={addBlockFormKey}
            />
        </View>
    );
}

/** 옮긴 직후 값(받은·보낸 블록 잔액, 하루 쓸 돈)이 지금 홈 값과 같은지 */
function isMoveCurrent({ result, dailyBudget }: CoachMove, home: BlockHome) {
    const balanceOf = (blockId: number) =>
        home.blocks.find((block) => block.blockId === blockId)?.balance;
    return (
        balanceOf(result.to.blockId) === result.to.balanceAfter &&
        balanceOf(result.from.blockId) === result.from.balanceAfter &&
        (dailyBudget === null || home.todayGuide?.available === dailyBudget.after)
    );
}

/** 초불이가 옮긴 일 배너 문구 (4-1) */
function toMoveMessage({ result, dailyBudget }: CoachMove): AgentMessage {
    return {
        title: `방금 ${withRo(result.to.name)} ${formatWon(result.amount)} 옮겼어요`,
        body: dailyBudget
            ? `하루 쓸 수 있는 돈이 ${formatWon(dailyBudget.after)}이 됐어요`
            : `${result.to.name}에 ${formatWon(result.to.balanceAfter)} 있어요`,
    };
}
