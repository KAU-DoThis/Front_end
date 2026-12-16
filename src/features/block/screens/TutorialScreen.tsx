import { useCallback, useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import {
    BackHandler,
    Pressable,
    ScrollView,
    View,
    type LayoutChangeEvent,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen } from '@/shared/components/layout/Screen';
import {
    DropletLayerProvider,
    useDragState,
    useMeasureDropTarget,
    type Rect,
} from '@/shared/components/motion/DropletLayer';
import { AppText } from '@/shared/components/ui/AppText';
import { getWaterColor } from '@/shared/components/ui/BlockBeaker';

import {
    AnalysisDoneCard,
    AnalysisDoneChipTooltip,
} from '@/features/block/components/AnalysisDoneCard';
import { DragHint } from '@/features/block/components/DragHint';
import {
    TutorialBubble,
    type TutorialBubbleAction,
    type TutorialRichText,
} from '@/features/block/components/TutorialBubble';
import { TutorialHomeSample } from '@/features/block/components/TutorialHomeSample';
import { TutorialIntro } from '@/features/block/components/TutorialIntro';
import { TutorialMascot, type TutorialPose } from '@/features/block/components/TutorialMascot';
import { TutorialMissionCard } from '@/features/block/components/TutorialMissionCard';
import { TutorialMoveHint } from '@/features/block/components/TutorialMoveHint';
import {
    TutorialSpotlight,
    type SpotlightHole,
} from '@/features/block/components/TutorialSpotlight';
import {
    TutorialSuccessSheet,
    type TutorialMoveResult,
} from '@/features/block/components/TutorialSuccessSheet';
import { TutorialTopBar } from '@/features/block/components/TutorialTopBar';
import { TutorialWaiting } from '@/features/block/components/TutorialWaiting';
import {
    TUTORIAL_BLOCK_ID,
    TUTORIAL_HOME_SAMPLE,
    TUTORIAL_HOME_SAMPLE_MOVED,
    TUTORIAL_MOVE_AMOUNT,
} from '@/features/block/constants/tutorialSample';
import { useAnalysisProgress } from '@/features/block/hooks/useAnalysisProgress';
import type { HomeBlock } from '@/features/block/types/block';

/** 하단 탭 바 높이 (아래 여백 제외 · TabBar h-17) */
const TAB_BAR_HEIGHT = 68;
/** 말풍선 좌우 여백 */
const BUBBLE_INSET = 20;
/** 말풍선과 설명하는 영역 사이 */
const BUBBLE_GAP = 28;
/** 설명할 영역을 아직 못 쟀을 때 말풍선 자리 */
const BUBBLE_FALLBACK_TOP = 28;
/** 말풍선이 화면 위 · 탭 바와 띄우는 최소 거리 */
const BUBBLE_EDGE = 8;
/** 설명할 영역을 못 쟀을 때 다시 재는 최대 횟수 (프레임마다 한 번) */
const MEASURE_MAX_ATTEMPTS = 30;
/** 첫 배치 뒤 이미지 · 폰트가 자리 잡을 때까지 기다렸다 한 번 더 잰다. */
const MEASURE_SETTLE_MS = 500;
/** 미션 카드와 탭 바 · 블록 사이 */
const MISSION_CARD_GAP = 4;
/** 미션 카드를 위로 올렸을 때 위 여백 (분석 완료 카드와 같은 자리) */
const MISSION_CARD_TOP = 12;
/** 예시 홈을 내릴 때 블록 아래 끝과 탭 바 사이 (설명 단계의 아래 안내 줄 자리) */
const SCROLL_BOTTOM_MARGIN = 40;
/** 예시 홈을 내릴 때 말풍선과 설명하는 블록 사이 */
const SCROLL_BUBBLE_GAP = 12;
/**
 * 예시 홈 높이(상단 바 아래 ~ 화면 끝)가 이보다 짧으면 작은 화면으로 본다. (시안 390×844에서 약 740)
 * 작은 화면에서는 초불이를 빼고 말풍선을 위에 붙여 설명하는 블록이 보일 자리를 만든다.
 */
const COMPACT_STAGE_HEIGHT = 680;

type ExplainStep = 'block' | 'water' | 'move' | 'pending' | 'agent';

type Phase =
    | { kind: 'intro' }
    | { kind: 'explain'; step: ExplainStep }
    | { kind: 'mission' }
    | { kind: 'waiting' };

type TargetKey = 'grid' | 'pending' | 'agent' | 'living' | 'travel';
type TargetRects = Record<TargetKey, Rect>;

interface ExplainConfig {
    target: TargetKey;
    hole: { shape: 'rect'; pad: number; radius: number } | { shape: 'ellipse'; pad: number };
    stepLabel: string;
    body: TutorialRichText;
    dotIndex?: number;
    hasStatusChips?: boolean;
    /** top: 화면 위에서 띄운 거리 · below/above: 영역 아래/위 */
    position: { kind: 'top'; offset: number } | { kind: 'below' } | { kind: 'above' };
    /** 말풍선 아래 초불이 (시안 위치: 말풍선 아래 gap · 왼쪽 left) */
    mascot?: { pose: TutorialPose; width: number; height: number; gap: number; left: number };
    /** 화면을 누르면 다음으로 넘어가는 단계 (버튼이 없는 단계) */
    isTapToNext: boolean;
}

/** 기능 설명 단계 (시안 00-5-1 ~ 00-5-3 · 00-5-7 · 00-5-8) */
const EXPLAIN_STEPS: Record<ExplainStep, ExplainConfig> = {
    block: {
        target: 'grid',
        hole: { shape: 'rect', pad: 8, radius: 28 },
        stepLabel: '기능 1 · 블록  1/3',
        body: [
            '이게 핀트리스의 ',
            ['블록'],
            '이에요. 월급을 저축·생활비·여행처럼 ',
            ['목적별로 나눠 담은 돈'],
            '이에요.',
        ],
        dotIndex: 0,
        position: { kind: 'top', offset: 28 },
        mascot: { pose: 'coin', width: 137, height: 183, gap: 18, left: -12 },
        isTapToNext: true,
    },
    water: {
        target: 'living',
        hole: { shape: 'rect', pad: 6, radius: 24 },
        stepLabel: '기능 1 · 블록  2/3',
        body: [
            '블록에 찬 ',
            ['물 높이'],
            '가 남은 돈이에요. 너무 빨리 줄어들면 ',
            ['색이 바뀌어서'],
            ' 한눈에 알 수 있어요.',
        ],
        dotIndex: 1,
        hasStatusChips: true,
        position: { kind: 'top', offset: 144 },
        mascot: { pose: 'look', width: 153, height: 205, gap: 9, left: -8 },
        isTapToNext: true,
    },
    move: {
        target: 'travel',
        hole: { shape: 'rect', pad: 6, radius: 20 },
        stepLabel: '기능 1 · 블록  3/3',
        body: [
            '블록을 ',
            ['꾹 누르면 같은 색 물방울'],
            '이 생겨요. 물방울을 다른 블록에 떨어뜨리면 ',
            ['돈이 옮겨져요.'],
            ' 직접 해볼까요?',
        ],
        dotIndex: 2,
        position: { kind: 'top', offset: 28 },
        mascot: { pose: 'idea', width: 153, height: 205, gap: 11, left: -16 },
        isTapToNext: false,
    },
    pending: {
        target: 'pending',
        hole: { shape: 'rect', pad: 8, radius: 24 },
        stepLabel: '기능 2 · 나눌 돈',
        body: [
            '월급·절약분처럼 ',
            ['새로 들어온 돈'],
            '은 여기 ',
            ['나눌 돈'],
            '에 잠깐 모여요. ',
            ['나누기'],
            '를 누르면 블록에 나눠 담을 수 있어요.',
        ],
        position: { kind: 'below' },
        mascot: { pose: 'heart', width: 118, height: 158, gap: 24, left: 0 },
        isTapToNext: true,
    },
    agent: {
        target: 'agent',
        hole: { shape: 'ellipse', pad: 25 },
        stepLabel: '기능 3 · 에이전트',
        body: [
            '저는 여기 있어요! 생활비가 너무 빨리 줄거나 ',
            ['평소와 다른 결제'],
            '가 보이면 먼저 알려드려요. 궁금한 건 언제든 물어보세요.',
        ],
        position: { kind: 'above' },
        isTapToNext: false,
    },
};

const EXPLAIN_ORDER: ExplainStep[] = ['block', 'water', 'move', 'pending', 'agent'];

/**
 * 단계마다 화면 안에 꼭 보여야 하는 영역. 탭 바에 가려지면 그만큼 예시 홈을 내린다.
 * 말풍선을 위에 띄우는 설명 단계는 영역 윗부분이 말풍선 밑으로 들어가지 않을 만큼만 내린다.
 * (나눌 돈 · 에이전트는 화면 위 · 탭 바에 있어 맨 위로 둔다)
 */
function getKeepVisibleTargets(
    phase: Extract<Phase, { kind: 'explain' } | { kind: 'mission' }>,
): TargetKey[] {
    if (phase.kind === 'mission') {
        return ['travel', 'living'];
    }
    const config = EXPLAIN_STEPS[phase.step];
    return config.position.kind === 'top' ? [config.target] : [];
}

/** 분석 완료 소식 말풍선 (00-5-10) */
const DONE_BODY: TutorialRichText = [
    ['계좌 분석이 끝났어요!'],
    ' 3개월 거래로 만든 내 블록이 준비됐어요. 지금 볼까요?',
];

interface TutorialScreenProps {
    /** 분석이 끝나 블록 구성(온보딩 3단계)으로 넘어갈 때 */
    onFinish: () => void;
}

/**
 * 00-5 튜토리얼 (온보딩 2/3)
 * 계좌를 분석하는 동안 예시 홈으로 블록 · 나눌 돈 · 에이전트를 소개하고, 블록 옮기기를 직접 해본다.
 * 분석이 끝나면 어느 단계에서든 알려주고, 분석 대기 화면이면 바로 블록 구성으로 넘어간다.
 */
export function TutorialScreen({ onFinish }: TutorialScreenProps) {
    const { progress, isDone } = useAnalysisProgress();
    const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
    // 분석 완료 소식을 '마저 하기'로 닫았는지 (한 번만 알린다)
    const [isDoneNoticeClosed, setIsDoneNoticeClosed] = useState(false);
    // 성공 시트가 열린 동안에는 시트 배경이 완료 칩을 덮어서 칩을 끈다.
    const [isSuccessSheetOpen, setIsSuccessSheetOpen] = useState(false);
    const hasFinishedRef = useRef(false);

    const finish = useCallback(() => {
        if (hasFinishedRef.current) {
            return;
        }
        hasFinishedRef.current = true;
        onFinish();
    }, [onFinish]);

    // 튜토리얼 중에는 뒤로 가기로 계좌 연동 화면에 돌아가지 않는다. (진행 상태가 처음으로 돌아간다)
    useEffect(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
        return () => subscription.remove();
    }, []);

    // 분석 대기 화면에서는 끝나자마자 따로 누르지 않아도 넘어간다.
    useEffect(() => {
        if (isDone && phase.kind === 'waiting') {
            finish();
        }
    }, [finish, isDone, phase.kind]);

    return (
        <Screen edges={['top']}>
            {/* 블록을 꾹 누르는 미션이 iOS 가장자리 밀기(뒤로 가기)로 잡히지 않게 끈다. */}
            <Stack.Screen options={{ gestureEnabled: false }} />
            <TutorialTopBar
                progress={progress}
                isDone={isDone}
                isDoneDisabled={isSuccessSheetOpen}
                onPressDone={finish}
            />
            {phase.kind === 'intro' ? (
                <TutorialIntro
                    onStart={() => setPhase({ kind: 'explain', step: 'block' })}
                    onSkip={() => setPhase({ kind: 'waiting' })}
                />
            ) : phase.kind === 'waiting' ? (
                <TutorialWaiting
                    progress={progress}
                    onReplay={() => setPhase({ kind: 'explain', step: 'block' })}
                />
            ) : (
                <DropletLayerProvider>
                    <TutorialStage
                        phase={phase}
                        onChangePhase={setPhase}
                        isDoneNoticeVisible={isDone && !isDoneNoticeClosed}
                        onCloseDoneNotice={() => setIsDoneNoticeClosed(true)}
                        onGoToBlocks={finish}
                        onSuccessSheetChange={setIsSuccessSheetOpen}
                    />
                </DropletLayerProvider>
            )}
        </Screen>
    );
}

interface TutorialStageProps {
    phase: Extract<Phase, { kind: 'explain' } | { kind: 'mission' }>;
    onChangePhase: (phase: Phase) => void;
    isDoneNoticeVisible: boolean;
    onCloseDoneNotice: () => void;
    onGoToBlocks: () => void;
    onSuccessSheetChange: (isOpen: boolean) => void;
}

/** 예시 홈 + 설명(스포트라이트 · 말풍선) · 체험(미션) 겹침 */
function TutorialStage({
    phase,
    onChangePhase,
    isDoneNoticeVisible,
    onCloseDoneNotice,
    onGoToBlocks,
    onSuccessSheetChange,
}: TutorialStageProps) {
    const insets = useSafeAreaInsets();
    const measureDropTarget = useMeasureDropTarget();
    const { sourceId } = useDragState();
    const stageRef = useRef<View>(null);
    const gridRef = useRef<View>(null);
    const pendingRef = useRef<View>(null);
    const agentRef = useRef<View>(null);
    const scrollRef = useRef<ScrollView>(null);
    // 예시 홈의 실제 스크롤 위치. 바뀌면 영역을 다시 잰다.
    const scrollYRef = useRef(0);
    const [scrollY, setScrollY] = useState(0);
    // rects를 잴 때의 스크롤 위치 (블록의 예시 홈 안 위치 = 잰 y + 이 값)
    const [measuredScrollY, setMeasuredScrollY] = useState(0);
    // 설명 말풍선 묶음의 아래 끝 (stage 기준). 어느 단계의 값인지 함께 둔다.
    const [bubbleBottom, setBubbleBottom] = useState<{ step: ExplainStep; y: number } | null>(null);
    const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
    const [rects, setRects] = useState<TargetRects | null>(null);
    const [isMoved, setIsMoved] = useState(false);
    // 체험 결과. 성공 시트가 다 내려갈 때까지 들고 있다. (그동안 드래그 · 분석 완료 카드도 막는다)
    const [moveResult, setMoveResultState] = useState<TutorialMoveResult | null>(null);
    const [isSuccessSheetOpen, setIsSuccessSheetOpen] = useState(false);
    // 시트를 닫은 버튼. 시트가 다 내려간 뒤에 그 동작을 한다.
    // 닫히는 중에 다음 단계(분석 완료 말풍선 등 등장 애니메이션)를 그리면 시트 배경이 화면에 남아 터치를 막는다.
    const afterSheetCloseRef = useRef<'next' | 'retry' | null>(null);
    const openSuccessSheet = (result: TutorialMoveResult) => {
        setMoveResultState(result);
        setIsSuccessSheetOpen(true);
        onSuccessSheetChange(true);
    };
    const closeSuccessSheet = (then: 'next' | 'retry') => {
        afterSheetCloseRef.current = then;
        setIsSuccessSheetOpen(false);
    };
    const handleSuccessSheetClosed = () => {
        const then = afterSheetCloseRef.current;
        afterSheetCloseRef.current = null;
        setMoveResultState(null);
        onSuccessSheetChange(false);
        if (then === 'next') {
            onChangePhase({ kind: 'explain', step: 'pending' });
        } else if (then === 'retry') {
            setIsMoved(false);
        }
    };
    const [missionCardHeight, setMissionCardHeight] = useState(0);

    const home = isMoved ? TUTORIAL_HOME_SAMPLE_MOVED : TUTORIAL_HOME_SAMPLE;
    const isDragging = sourceId !== null;
    const tabBarTop = stageSize.height - TAB_BAR_HEIGHT - Math.max(insets.bottom, 7);
    // 미션 카드는 탭 바 위에 둔다. 화면이 짧아 미션 블록(여행 · 생활비)을 가리면 위쪽으로 올린다.
    const missionCardBottomTop = tabBarTop - MISSION_CARD_GAP - missionCardHeight;
    const missionBlocksBottom = rects
        ? Math.max(rects.travel.y + rects.travel.height, rects.living.y + rects.living.height)
        : 0;
    const isCompact = stageSize.height > 0 && stageSize.height < COMPACT_STAGE_HEIGHT;
    const isMissionCardOnTop =
        missionCardHeight > 0 && missionCardBottomTop < missionBlocksBottom + MISSION_CARD_GAP;

    /** 설명할 영역을 화면 좌표로 재서 겹침 좌표(stage 기준)로 바꾼다. */
    const measureTargets = useCallback(async (): Promise<boolean> => {
        const measureView = (view: View | null) =>
            new Promise<Rect | null>((resolve) => {
                if (!view) {
                    resolve(null);
                    return;
                }
                view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
            });
        const [stage, grid, pending, agent, living, travel] = await Promise.all([
            measureView(stageRef.current),
            measureView(gridRef.current),
            measureView(pendingRef.current),
            measureView(agentRef.current),
            measureDropTarget(TUTORIAL_BLOCK_ID.LIVING),
            measureDropTarget(TUTORIAL_BLOCK_ID.TRAVEL),
        ]);
        const scrollYAtMeasure = scrollYRef.current;
        if (!stage || !grid || !pending || !agent || !living || !travel) {
            return false;
        }
        const toStage = (rect: Rect): Rect => ({
            ...rect,
            x: rect.x - stage.x,
            y: rect.y - stage.y,
        });
        setRects({
            grid: toStage(grid),
            pending: toStage(pending),
            agent: toStage(agent),
            living: toStage(living),
            travel: toStage(travel),
        });
        setMeasuredScrollY(scrollYAtMeasure);
        return true;
    }, [measureDropTarget]);

    // 블록 크기가 바뀌면(옮긴 뒤) 다시 잰다. 배치가 끝난 다음 프레임에 재고,
    // 아직 못 잰 영역이 있으면 다음 프레임에 다시 잰다. 이미지 · 폰트가 늦게 자리 잡는 것도 한 번 더 잰다.
    useEffect(() => {
        let frame = 0;
        let attempts = 0;
        let isCancelled = false;
        const measure = () => {
            frame = requestAnimationFrame(async () => {
                const isMeasured = await measureTargets();
                attempts += 1;
                if (!isMeasured && !isCancelled && attempts < MEASURE_MAX_ATTEMPTS) {
                    measure();
                }
            });
        };
        measure();
        const settleTimer = setTimeout(() => void measureTargets(), MEASURE_SETTLE_MS);
        return () => {
            isCancelled = true;
            cancelAnimationFrame(frame);
            clearTimeout(settleTimer);
        };
    }, [measureTargets, home, stageSize, scrollY]);

    // 화면이 짧아 설명할 블록이 탭 바에 가려지면, 보일 만큼만 예시 홈을 내린다. 아니면 맨 위로 둔다.
    const keepVisibleTargets = getKeepVisibleTargets(phase);
    const keepVisibleKey = keepVisibleTargets.join(',');
    const explainStep = phase.kind === 'explain' ? phase.step : null;
    const bubbleBottomY =
        explainStep !== null && bubbleBottom?.step === explainStep ? bubbleBottom.y : null;
    useEffect(() => {
        if (!rects || stageSize.height === 0) {
            return;
        }
        // 설명 단계는 말풍선을 아직 못 쟀으면 기다린다. (재면 다시 계산한다)
        if (explainStep !== null && keepVisibleTargets.length > 0 && bubbleBottomY === null) {
            return;
        }
        const pad = explainStep !== null ? EXPLAIN_STEPS[explainStep].hole.pad : 0;
        // 예시 홈 안 위치 (지금 스크롤과 상관없는 값)
        const tops = keepVisibleTargets.map((key) => rects[key].y + measuredScrollY - pad);
        const bottoms = keepVisibleTargets.map(
            (key) => rects[key].y + rects[key].height + measuredScrollY + pad,
        );
        // 아래 끝이 탭 바 위에 오려면 내려야 하는 만큼
        const scrollToShowBottom = Math.max(0, ...bottoms) - (tabBarTop - SCROLL_BOTTOM_MARGIN);
        // 윗부분이 말풍선(미션은 화면 위) 밑으로 들어가지 않는 한도
        const topLimit = bubbleBottomY === null ? 0 : bubbleBottomY + SCROLL_BUBBLE_GAP;
        const scrollLimitByTop = tops.length > 0 ? Math.min(...tops) - topLimit : 0;
        const nextScrollY = Math.max(0, Math.ceil(Math.min(scrollToShowBottom, scrollLimitByTop)));
        if (Math.abs(nextScrollY - scrollYRef.current) < 1) {
            return;
        }
        scrollRef.current?.scrollTo({ y: nextScrollY, animated: false });
        // keepVisibleTargets는 렌더마다 새 배열이라 keepVisibleKey로 바뀜을 본다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        keepVisibleKey,
        explainStep,
        bubbleBottomY,
        rects,
        measuredScrollY,
        stageSize.height,
        tabBarTop,
    ]);

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const y = event.nativeEvent.contentOffset.y;
        scrollYRef.current = y;
        setScrollY(y);
    };

    const handleStageLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setStageSize({ width, height });
    };

    const goToNextExplain = (step: ExplainStep) => {
        const next = EXPLAIN_ORDER[EXPLAIN_ORDER.indexOf(step) + 1];
        onChangePhase(next ? { kind: 'explain', step: next } : { kind: 'waiting' });
    };

    const restart = () => {
        setIsMoved(false);
        onChangePhase({ kind: 'explain', step: 'block' });
    };

    const handleDropBlock = (fromBlockId: number, toBlockId: number) => {
        // 미션은 여행 → 생활비. 다른 곳에 놓으면 취소된 것으로 본다.
        if (fromBlockId !== TUTORIAL_BLOCK_ID.TRAVEL || toBlockId !== TUTORIAL_BLOCK_ID.LIVING) {
            return;
        }
        const findBlock = (blocks: HomeBlock[], blockId: number) =>
            blocks.find((block) => block.blockId === blockId) as HomeBlock;
        setIsMoved(true);
        openSuccessSheet({
            from: {
                before: findBlock(TUTORIAL_HOME_SAMPLE.blocks, fromBlockId),
                after: findBlock(TUTORIAL_HOME_SAMPLE_MOVED.blocks, fromBlockId),
            },
            to: {
                before: findBlock(TUTORIAL_HOME_SAMPLE.blocks, toBlockId),
                after: findBlock(TUTORIAL_HOME_SAMPLE_MOVED.blocks, toBlockId),
            },
            amount: TUTORIAL_MOVE_AMOUNT,
        });
    };

    const travelBlock = home.blocks.find((block) => block.blockId === TUTORIAL_BLOCK_ID.TRAVEL);
    const travelColor = travelBlock ? getWaterColor(travelBlock.color, travelBlock.status) : '';
    const dragSource = home.blocks.find((block) => block.blockId === sourceId);

    return (
        <View ref={stageRef} collapsable={false} className="flex-1" onLayout={handleStageLayout}>
            <TutorialHomeSample
                home={home}
                scrollRef={scrollRef}
                onScroll={handleScroll}
                gridRef={gridRef}
                pendingRef={pendingRef}
                agentRef={agentRef}
                canDragBlock={(block) =>
                    // 체험 미션은 여행 → 생활비라서 여행만 끌 수 있다.
                    phase.kind === 'mission' &&
                    moveResult === null &&
                    block.blockId === TUTORIAL_BLOCK_ID.TRAVEL
                }
                onDropBlock={handleDropBlock}
                onDraggingChange={() => undefined}
            />

            {phase.kind === 'explain' && (
                <ExplainOverlay
                    step={phase.step}
                    rects={rects}
                    stageSize={stageSize}
                    tabBarTop={tabBarTop}
                    isCompact={isCompact}
                    onBubbleBottomChange={(y) => setBubbleBottom({ step: phase.step, y })}
                    travelColor={travelColor}
                    isDoneNoticeVisible={isDoneNoticeVisible}
                    onNext={() => goToNextExplain(phase.step)}
                    onTryMission={() => {
                        setIsMoved(false);
                        onChangePhase({ kind: 'mission' });
                    }}
                    onRestart={restart}
                    onSkip={() => onChangePhase({ kind: 'waiting' })}
                    onCloseDoneNotice={onCloseDoneNotice}
                    onGoToBlocks={onGoToBlocks}
                />
            )}

            {phase.kind === 'mission' && (
                <>
                    {rects && !isDragging && !isMoved && (
                        <TutorialMoveHint
                            source={rects.travel}
                            target={rects.living}
                            color={travelColor}
                        />
                    )}
                    {dragSource && (
                        <>
                            <DragHint
                                color={getWaterColor(dragSource.color, dragSource.status)}
                                // 미션 블록(여행)을 끌 때는 놓을 자리(생활비)를 처음부터 알려준다.
                                targetName={
                                    dragSource.blockId === TUTORIAL_BLOCK_ID.TRAVEL
                                        ? (home.blocks.find(
                                              (block) => block.blockId === TUTORIAL_BLOCK_ID.LIVING,
                                          )?.name ?? null)
                                        : null
                                }
                            />
                            <View
                                pointerEvents="none"
                                className="absolute left-0 right-0 top-[66px] items-center"
                            >
                                <View className="rounded-12 bg-white px-2 py-0.5">
                                    <AppText className="text-12 text-ink-sub">
                                        다른 곳에서 떼면 취소돼요
                                    </AppText>
                                </View>
                            </View>
                        </>
                    )}
                    {/* 위로 올린 카드는 드래그 안내 · 분석 완료 카드와 자리가 겹쳐 그동안 숨긴다. */}
                    {!isMoved && !(isMissionCardOnTop && (isDragging || isDoneNoticeVisible)) && (
                        <View
                            pointerEvents="box-none"
                            className="absolute left-4 right-4"
                            style={
                                isMissionCardOnTop
                                    ? { top: MISSION_CARD_TOP }
                                    : { bottom: stageSize.height - tabBarTop + MISSION_CARD_GAP }
                            }
                            onLayout={(event) =>
                                setMissionCardHeight(event.nativeEvent.layout.height)
                            }
                        >
                            <TutorialMissionCard
                                title={
                                    isDragging
                                        ? '좋아요! 물방울을 생활비 위에서 놓아보세요'
                                        : '여행 블록을 꾹 눌러 물방울을 생활비로 옮겨보세요'
                                }
                                onSkip={() => onChangePhase({ kind: 'explain', step: 'pending' })}
                            />
                        </View>
                    )}
                    {isDoneNoticeVisible && !isDragging && moveResult === null && (
                        <View pointerEvents="box-none" className="absolute left-3 right-3 top-3">
                            <AnalysisDoneCard
                                onContinue={onCloseDoneNotice}
                                onGoToBlocks={onGoToBlocks}
                            />
                        </View>
                    )}
                </>
            )}

            <TutorialSuccessSheet
                isOpen={isSuccessSheetOpen}
                result={moveResult}
                onNext={() => closeSuccessSheet('next')}
                onRetry={() => closeSuccessSheet('retry')}
                onClosed={handleSuccessSheetClosed}
            />
        </View>
    );
}

interface ExplainOverlayProps {
    step: ExplainStep;
    rects: TargetRects | null;
    stageSize: { width: number; height: number };
    tabBarTop: number;
    /** 작은 화면: 초불이를 빼고 말풍선을 위에 붙인다. */
    isCompact: boolean;
    /** 말풍선 묶음의 아래 끝 (stage 기준) */
    onBubbleBottomChange: (y: number) => void;
    /** 물방울 색 (여행 블록 물 색) */
    travelColor: string;
    isDoneNoticeVisible: boolean;
    onNext: () => void;
    onTryMission: () => void;
    onRestart: () => void;
    onSkip: () => void;
    onCloseDoneNotice: () => void;
    onGoToBlocks: () => void;
}

/** 기능 설명: 스포트라이트 + 초불이 말풍선 (00-5-1 ~ 00-5-3 · 00-5-7 · 00-5-8 · 00-5-10) */
function ExplainOverlay({
    step,
    rects,
    stageSize,
    tabBarTop,
    isCompact,
    onBubbleBottomChange,
    travelColor,
    isDoneNoticeVisible,
    onNext,
    onTryMission,
    onRestart,
    onSkip,
    onCloseDoneNotice,
    onGoToBlocks,
}: ExplainOverlayProps) {
    const config = EXPLAIN_STEPS[step];
    const target = rects?.[config.target] ?? null;
    const hole = target ? toHole(target, config.hole) : null;
    const isTapToNext = config.isTapToNext && !isDoneNoticeVisible;

    const actions = getActions(step, {
        onTryMission,
        onSkipMission: onNext,
        onRestart,
        onEnd: onSkip,
    });
    // 영역을 아직 못 쟀으면 말풍선은 기본 자리에 먼저 띄우고, 재면 영역 옆으로 옮긴다.
    // 말풍선 묶음 높이. 영역 아래에 붙이면 탭 바에 가려질 때 위로 옮기는 데 쓴다.
    const [bubbleHeight, setBubbleHeight] = useState(0);
    const bubbleStyle = getBubblePosition({
        config,
        hole,
        stageHeight: stageSize.height,
        tabBarTop,
        bubbleHeight,
        isCompact,
    });
    // 작은 화면에서는 초불이를 빼서 설명하는 영역이 보일 자리를 만든다.
    const mascot = isCompact ? undefined : config.mascot;

    return (
        <View className="absolute inset-0">
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={isTapToNext ? '다음 설명 보기' : undefined}
                accessible={isTapToNext}
                disabled={!isTapToNext}
                onPress={onNext}
                className="absolute inset-0"
            >
                <TutorialSpotlight width={stageSize.width} height={stageSize.height} hole={hole} />
            </Pressable>

            {/* 힌트를 보고 여행 블록을 바로 꾹 눌러도 미션으로 넘어가게 한다. (QA 7행: 눌러도 안 넘어감) */}
            {step === 'move' && rects && !isDoneNoticeVisible && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="여행 블록을 꾹 눌러 직접 해보기"
                    delayLongPress={400}
                    onLongPress={onTryMission}
                    className="absolute"
                    style={{
                        left: rects.travel.x,
                        top: rects.travel.y,
                        width: rects.travel.width,
                        height: rects.travel.height,
                    }}
                />
            )}
            {step === 'move' && rects && !isDoneNoticeVisible && (
                <TutorialMoveHint
                    source={rects.travel}
                    color={travelColor}
                    label="꾹 눌러 물방울 끌어오기"
                />
            )}

            {bubbleStyle && (
                <View
                    key={`${step}-${isDoneNoticeVisible}`}
                    pointerEvents="box-none"
                    className="absolute"
                    style={{ left: BUBBLE_INSET, right: BUBBLE_INSET, ...bubbleStyle }}
                    onLayout={(event) => {
                        const { y, height } = event.nativeEvent.layout;
                        setBubbleHeight(height);
                        onBubbleBottomChange(y + height);
                    }}
                >
                    {isDoneNoticeVisible ? (
                        <TutorialBubble
                            speaker="초불이 · 방금 소식"
                            stepLabel={config.stepLabel}
                            body={DONE_BODY}
                            primaryAction={{ title: '내 블록 보러가기', onPress: onGoToBlocks }}
                            secondaryAction={{
                                title: '설명 마저 듣기',
                                onPress: onCloseDoneNotice,
                            }}
                            tailLeft={mascot ? 60 : undefined}
                        />
                    ) : (
                        <TutorialBubble
                            stepLabel={config.stepLabel}
                            body={config.body}
                            dots={
                                config.dotIndex === undefined
                                    ? undefined
                                    : { count: 3, index: config.dotIndex }
                            }
                            hasStatusChips={config.hasStatusChips}
                            primaryAction={actions?.primary}
                            secondaryAction={actions?.secondary}
                            tailLeft={mascot ? 52 : undefined}
                        />
                    )}
                    {mascot &&
                        (isDoneNoticeVisible ? (
                            <TutorialMascot
                                pose="yay"
                                width={97}
                                height={126}
                                isCropped
                                style={{ marginTop: 40, marginLeft: 14 }}
                            />
                        ) : (
                            <TutorialMascot
                                pose={mascot.pose}
                                width={mascot.width}
                                height={mascot.height}
                                style={{
                                    marginTop: mascot.gap,
                                    marginLeft: mascot.left,
                                }}
                            />
                        ))}
                </View>
            )}

            {isDoneNoticeVisible && (
                <View pointerEvents="none" className="absolute right-4 top-2.5">
                    <AnalysisDoneChipTooltip />
                </View>
            )}

            {/* 아래쪽 안내 줄 (시안: 탭 바 바로 위) */}
            {step !== 'agent' && !isDoneNoticeVisible && (
                <View
                    pointerEvents="box-none"
                    className="absolute left-5 right-5 flex-row items-center justify-between"
                    style={{ top: tabBarTop - 30 }}
                >
                    <Pressable
                        accessibilityRole="button"
                        hitSlop={12}
                        onPress={onSkip}
                        className="active:opacity-60"
                    >
                        <AppText className="text-13 text-white">튜토리얼 건너뛰기</AppText>
                    </Pressable>
                    <AppText className="text-13 text-primary-100" importantForAccessibility="no">
                        {config.isTapToNext ? '화면을 탭하면 다음으로 ›' : '버튼을 눌러 선택해요'}
                    </AppText>
                </View>
            )}
        </View>
    );
}

function toHole(target: Rect, hole: ExplainConfig['hole']): SpotlightHole {
    const padded = {
        x: target.x - hole.pad,
        y: target.y - hole.pad,
        width: target.width + hole.pad * 2,
        height: target.height + hole.pad * 2,
    };
    return hole.shape === 'ellipse'
        ? { ...padded, shape: 'ellipse' }
        : { ...padded, shape: 'rect', radius: hole.radius };
}

/**
 * 말풍선 묶음(말풍선 + 초불이) 자리. 위에서 띄우거나, 설명하는 영역 아래·위에 붙인다.
 * 작은 화면에서는 위에서 띄우는 말풍선을 모두 맨 위에 붙인다. (아래에 블록이 보일 자리를 남긴다)
 */
function getBubblePosition({
    config,
    hole,
    stageHeight,
    tabBarTop,
    bubbleHeight,
    isCompact,
}: {
    config: ExplainConfig;
    hole: Rect | null;
    stageHeight: number;
    tabBarTop: number;
    /** 아직 못 쟀으면 0 */
    bubbleHeight: number;
    isCompact: boolean;
}) {
    if (config.position.kind === 'top') {
        return { top: isCompact ? BUBBLE_FALLBACK_TOP : config.position.offset };
    }
    if (!hole) {
        return { top: BUBBLE_FALLBACK_TOP };
    }
    switch (config.position.kind) {
        case 'below': {
            const belowTop = hole.y + hole.height + BUBBLE_GAP;
            // 아래에 붙이면 버튼이 탭 바 밑으로 잘리는 경우(작은 화면 · 분석 완료 말풍선):
            // 영역 위로 옮기고, 위에도 자리가 없으면 탭 바 바로 위에 둔다. 버튼은 늘 누를 수 있어야 한다.
            if (bubbleHeight === 0 || belowTop + bubbleHeight <= tabBarTop - BUBBLE_EDGE) {
                return { top: belowTop };
            }
            const aboveTop = hole.y - BUBBLE_GAP - bubbleHeight;
            if (aboveTop >= BUBBLE_EDGE) {
                return { top: aboveTop };
            }
            return { top: Math.max(BUBBLE_EDGE, tabBarTop - BUBBLE_EDGE - bubbleHeight) };
        }
        case 'above':
            return { bottom: stageHeight - hole.y + BUBBLE_GAP };
    }
}

interface StepHandlers {
    onTryMission: () => void;
    /** 설명만 볼래요: 체험 없이 다음 기능으로 */
    onSkipMission: () => void;
    onRestart: () => void;
    /** 튜토리얼 끝내기: 분석 대기로 */
    onEnd: () => void;
}

/** 버튼이 있는 단계: 블록 옮기기(직접 해보기 · 설명만) · 에이전트(끝내기 · 처음부터) */
function getActions(
    step: ExplainStep,
    handlers: StepHandlers,
): { primary: TutorialBubbleAction; secondary: TutorialBubbleAction } | null {
    if (step === 'move') {
        return {
            primary: { title: '직접 해보기', onPress: handlers.onTryMission },
            secondary: { title: '설명만 볼래요', onPress: handlers.onSkipMission },
        };
    }
    if (step === 'agent') {
        return {
            primary: { title: '튜토리얼 끝내기', onPress: handlers.onEnd },
            secondary: { title: '처음부터 다시', onPress: handlers.onRestart },
        };
    }
    return null;
}
