import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    ActivityIndicator,
    BackHandler,
    Keyboard,
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatAmount } from '@/lib/format';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { ApiError } from '@/shared/types/api';
import { colors } from '@/styles/tokens';

import { useAcceptProposalMutation } from '@/features/suggestion/api/useAcceptProposalMutation';
import { useAgentRoomQuery } from '@/features/suggestion/api/useAgentRoomQuery';
import { useCoachRoomQuery } from '@/features/suggestion/api/useCoachRoomQuery';
import { useSendCoachMessageMutation } from '@/features/suggestion/api/useSendCoachMessageMutation';
import { useUndoProposalMutation } from '@/features/suggestion/api/useUndoProposalMutation';
import { ActivityLogPanel } from '@/features/suggestion/components/ActivityLogPanel';
import { AgentHomePanel } from '@/features/suggestion/components/AgentHomePanel';
import { AgentRoomHeader } from '@/features/suggestion/components/AgentRoomHeader';
import type { CoachProgress } from '@/features/suggestion/api/coachApi';
import { CoachThinkingPanel } from '@/features/suggestion/components/CoachThinkingPanel';
import { ContextQuestionPanel } from '@/features/suggestion/components/ContextQuestionPanel';
import { ProposalPanel } from '@/features/suggestion/components/ProposalPanel';
import {
    ROOM_LABEL_SAFE_HEIGHT,
    ROOM_SIZE,
    type RoomObject,
} from '@/features/suggestion/components/roomLayout';
import { RoomScene, type RoomObjectLabel } from '@/features/suggestion/components/RoomScene';
import { ShelfPanel } from '@/features/suggestion/components/ShelfPanel';
import { TransferResultPanel } from '@/features/suggestion/components/TransferResultPanel';
import { UndoProposalSheet } from '@/features/suggestion/components/UndoProposalSheet';
import {
    useCoachActivityStore,
    type CoachMove,
} from '@/features/suggestion/stores/coachActivityStore';
import type { AgentMoodCode, AgentRoom } from '@/features/suggestion/types/agentRoom';
import { COACH_ERROR_CODE, type TransferProposalCard } from '@/features/suggestion/types/coach';
import { usePendingQuestionsQuery } from '@/features/transaction/api/usePendingQuestionsQuery';
import {
    DutchPaySheet,
    type DutchPayTarget,
} from '@/features/transaction/components/DutchPaySheet';
import { useContextQuestionAnswer } from '@/features/transaction/hooks/useContextQuestionAnswer';
import type { ContextQuestion } from '@/features/transaction/types/transaction';

/** 초불이가 서 있는 곳 — 방 가운데(1) · 선반 앞(1-1) */
type RoomSpot = 'center' | 'shelf';

/** 초불이의 방 (하단 탭 가운데 버튼으로 여는 전체 화면) */
export function AgentScreen() {
    const { data: room, isPending, isError, refetch } = useAgentRoomQuery();

    return (
        <Screen edges={['top']} className="bg-primary-900">
            <StatusBar style="light" />
            {isPending || isError ? (
                // 불러오지 못해도 방을 닫을 수 있게 상단 바는 그대로 둔다.
                <>
                    <AgentRoomHeader leading="close" onPressLeading={() => router.back()} />
                    <View className="flex-1 items-center justify-center gap-4 px-5">
                        {isPending ? (
                            <ActivityIndicator color={colors.white} />
                        ) : (
                            <>
                                <AppText className="text-primary-100">
                                    초불이의 방을 불러오지 못했어요
                                </AppText>
                                <Button
                                    title="다시 시도"
                                    variant="secondary"
                                    size="sm"
                                    onPress={() => refetch()}
                                />
                            </>
                        )}
                    </View>
                </>
            ) : (
                <AgentRoomContent room={room} />
            )}
        </Screen>
    );
}

/**
 * 아래 패널 상태
 * home: 1 기본 · thinking: 2-0 생각하는 중 · confirm: 2 명령 → 확인
 * result: 4 완료 / 8-2 되돌린 뒤 · history: 8 초불이가 한 일
 */
type Panel =
    | { kind: 'home' }
    | { kind: 'thinking'; text: string; progress: CoachProgress | null }
    | { kind: 'confirm'; text: string; card: TransferProposalCard }
    | { kind: 'result'; proposalId: number }
    | { kind: 'history' };

const PANEL_SUBTITLE: Partial<Record<Panel['kind'], string>> = {
    thinking: '생각하는 중',
    confirm: '옮기기 전에 확인해 주세요',
    history: '초불이가 한 일',
};

/** 답한 결과 문장을 보여주고 다음 질문으로 넘어가기까지 */
const QUESTION_RESULT_HOLD_MS = 2500;
const MAX_QUESTIONS_PER_VISIT = 3;

/** 서버 에러를 초불이 말로 바꾼다. */
function toErrorMessage(error: unknown) {
    if (error instanceof ApiError) {
        switch (error.code) {
            case COACH_ERROR_CODE.PROPOSAL_STALE:
                return '그 사이에 블록이 바뀌었어요. 다시 말해 주세요.';
            case COACH_ERROR_CODE.PROPOSAL_EXPIRED:
                return '제안 시간이 지났어요. 다시 말해 주세요.';
            case COACH_ERROR_CODE.UNDO_INSUFFICIENT_BALANCE:
                return '받은 블록에 돈이 모자라서 되돌릴 수 없어요.';
        }
    }
    return '지금은 하기 어려워요. 잠시 후 다시 해 주세요.';
}

function AgentRoomContent({ room }: { room: AgentRoom }) {
    const insets = useSafeAreaInsets();
    const [spot, setSpot] = useState<RoomSpot>('center');
    const { width: screenWidth } = useWindowDimensions();
    const [areaHeight, setAreaHeight] = useState(0);
    const [mainPanelHeight, setMainPanelHeight] = useState(0);
    // 방 크기 기준 영역. 키보드로 영역이 줄어도 방은 그대로 둔다. (QA 34행: 방 크기가 바뀜)
    const [roomAreaHeight, setRoomAreaHeight] = useState(0);
    const isAtShelf = spot === 'shelf';
    // 개발용: 기분·그림 방식을 바꿔 보기 (null이면 서버 값)
    const [devMood, setDevMood] = useState<DevMood | null>(null);

    // 홈 배너(4-1)에서 들어오면 그 이동의 결과(4)부터 보여준다.
    const { proposalId: openProposalId } = useLocalSearchParams<{ proposalId?: string }>();
    const moves = useCoachActivityStore((state) => state.moves);
    const addMove = useCoachActivityStore((state) => state.addMove);
    const markUndone = useCoachActivityStore((state) => state.markUndone);
    const [panel, setPanel] = useState<Panel>(() =>
        openProposalId ? { kind: 'result', proposalId: Number(openProposalId) } : { kind: 'home' },
    );
    /** 초불이 말풍선 (null이면 물건 이름표) */
    const [bubble, setBubble] = useState<string | null>(null);
    const [undoTarget, setUndoTarget] = useState<CoachMove | null>(null);
    /** 한 번이라도 말을 보냈으면 추천 질문 칩을 숨긴다. */
    const [hasSent, setHasSent] = useState(false);
    /** 초불이가 되물은 답 (다음 말을 보내면 지운다) */
    const [choices, setChoices] = useState<{ items: string[]; allowFreeText: boolean } | null>(
        null,
    );
    /** 말할 때마다 서버가 다시 정해 주는 기분 (없으면 방 입장 기분) */
    const [replyMood, setReplyMood] = useState<AgentMoodCode | null>(null);
    const { t } = useTranslation('suggestion');

    // 들어오면 답하지 않은 맥락 질문부터 묻는다. (12/12 회의) 이동 결과를 보러 들어왔으면 묻지 않는다.
    const { t: tTransaction } = useTranslation('transaction');
    const { data: pendingQuestions = [] } = usePendingQuestionsQuery();
    const [isAskingQuestions, setIsAskingQuestions] = useState(!openProposalId);
    const questionFlow = useContextQuestionAnswer();
    const { result: questionResult, reset: resetQuestion } = questionFlow;
    // 답하는 동안 · 결과를 보여주는 동안은 다시 받은 목록과 관계없이 답한 질문을 그린다.
    const [answeringQuestion, setAnsweringQuestion] = useState<ContextQuestion | null>(null);
    // 한 번 들어올 때 최대 3개만 묻는다. 서버가 최근 거래 순으로 줘서 앞에서 자른다.
    // shortcut: 순서는 명세에 없고 지금 응답을 보고 정했다. 질문에 거래 시각이 생기면 날짜로 거른다.
    const openQuestions = pendingQuestions
        .filter(({ questionId }) => !questionFlow.answeredIds.includes(questionId))
        .slice(0, Math.max(0, MAX_QUESTIONS_PER_VISIT - questionFlow.answeredIds.length));
    const question =
        questionFlow.isAnswering || questionResult ? answeringQuestion : (openQuestions[0] ?? null);
    // 시트가 내려가는 동안에도 내용을 그리도록 닫아도 비우지 않는다.
    const [dutchPayTarget, setDutchPayTarget] = useState<DutchPayTarget | null>(null);
    const [isDutchPayOpen, setIsDutchPayOpen] = useState(false);

    // 규칙 제안이 없으면 결과 문장을 잠깐 보여준 뒤 다음 질문으로 넘어간다.
    useEffect(() => {
        // 선반을 보는 동안은 결과가 안 보이니 돌아올 때까지 기다린다.
        if (!questionResult || questionResult.suggestRule || isAtShelf) return;
        // shortcut: 말풍선이 다 나온 때를 RoomScene이 알려주지 않아 정해진 시간 뒤 넘긴다. RoomScene이 onTyped를 내보내면 그때 넘긴다.
        const timer = setTimeout(resetQuestion, QUESTION_RESULT_HOLD_MS);
        return () => clearTimeout(timer);
    }, [questionResult, resetQuestion, isAtShelf]);

    const handleAnswer = (target: ContextQuestion, tag: string) => {
        setAnsweringQuestion(target);
        questionFlow.answer(target.questionId, tag, (payment) => {
            // 더치페이로 답하면 그 결제로 더치페이 만들기를 열고, 닫으면 다음 질문을 묻는다.
            setDutchPayTarget({ mode: 'CREATE', payment });
            setIsDutchPayOpen(true);
        });
    };

    const handleLater = () => {
        resetQuestion();
        setIsAskingQuestions(false);
    };

    const { data: coachRoom } = useCoachRoomQuery();
    const sendMessage = useSendCoachMessageMutation();
    const accept = useAcceptProposalMutation();
    const undo = useUndoProposalMutation();
    const abortRef = useRef<AbortController | null>(null);
    // 방을 나가면 진행 상태 조회를 멈춘다.
    useEffect(() => () => abortRef.current?.abort(), []);

    const resultMove =
        panel.kind === 'result'
            ? (moves.find((move) => move.proposalId === panel.proposalId) ?? null)
            : null;
    const mood =
        devMood && devMood !== 'OFFLINE'
            ? devMood
            : resultMove
              ? 'HAPPY'
              : (replyMood ?? coachRoom?.mood ?? room.mood.code);
    const offline = devMood ? devMood === 'OFFLINE' : !room.aiAvailable;
    const isQuestionPanel =
        isAskingQuestions && !isAtShelf && panel.kind === 'home' && question !== null;
    // 결과를 찾지 못하면(앱을 다시 켜 기록이 사라짐) 기본 패널을 보여준다.
    const isHomePanel =
        !isAtShelf &&
        !isQuestionPanel &&
        (panel.kind === 'home' || (panel.kind === 'result' && !resultMove));

    const goHome = () => {
        setPanel({ kind: 'home' });
        setBubble(null);
    };

    const handleCancel = () => {
        abortRef.current?.abort();
        goHome();
    };

    // 기본 화면이 아닐 때 Android 뒤로 가기를 누르면 방을 닫지 않고 기본 화면으로 돌아온다.
    const isNested =
        isAtShelf ||
        panel.kind === 'thinking' ||
        panel.kind === 'confirm' ||
        panel.kind === 'history';
    useEffect(() => {
        if (!isNested) return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            if (isAtShelf) {
                setSpot('center');
            } else {
                abortRef.current?.abort();
                setPanel({ kind: 'home' });
                setBubble(null);
            }
            return true;
        });
        return () => subscription.remove();
    }, [isNested, isAtShelf]);

    const handlePressObject = (object: RoomObject) => {
        switch (object) {
            case 'shelf':
                setSpot('shelf');
                return;
            case 'frame':
                if (room.goal) {
                    router.dismissTo({
                        pathname: '/block/[blockId]',
                        params: { blockId: String(room.goal.blockId) },
                    });
                }
                return;
            case 'plant':
                router.dismissTo('/saving');
                return;
            case 'desk':
                router.dismissTo('/report');
                return;
            case 'receipt':
                router.dismissTo('/transactions');
        }
    };

    const handleCommand = (text: string) => {
        Keyboard.dismiss();
        if (!coachRoom) {
            setBubble('초불이를 부르는 중이에요. 잠시 후 다시 말해 주세요.');
            return;
        }
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setHasSent(true);
        setChoices(null);
        setPanel({ kind: 'thinking', text, progress: null });
        // 말풍선 없이 초불이 고민 동작(thinking)으로만 기다리는 중임을 보여준다.
        setBubble(null);
        sendMessage.mutate(
            {
                body: { sessionId: coachRoom.sessionId, text },
                signal: controller.signal,
                onProgress: (progress) => {
                    if (controller.signal.aborted) return;
                    setPanel({ kind: 'thinking', text, progress });
                },
            },
            {
                onSuccess: (response) => {
                    if (controller.signal.aborted) return;
                    setBubble(response.text);
                    if (response.mood) setReplyMood(response.mood);
                    // 배포 서버가 되묻기 필드를 아직 안 보내도 멈추지 않게 기본값을 둔다.
                    const replyChoices = response.choices ?? [];
                    setChoices(
                        replyChoices.length > 0
                            ? {
                                  items: replyChoices,
                                  allowFreeText: response.allowFreeText ?? true,
                              }
                            : null,
                    );
                    // 카드 없이 문장만 오면(일반 질문 · AI가 답하지 못함) 말풍선으로만 답한다.
                    setPanel(
                        response.card?.type === 'TRANSFER_PROPOSAL'
                            ? { kind: 'confirm', text, card: response.card }
                            : { kind: 'home' },
                    );
                },
                onError: (error) => {
                    if (controller.signal.aborted) return;
                    setBubble(toErrorMessage(error));
                    setPanel({ kind: 'home' });
                },
            },
        );
    };

    const handleAccept = (card: TransferProposalCard) => {
        accept.mutate(
            // 카드를 보고 [옮기기]를 누른 것을 한 번 더 확인한 것으로 본다.
            { proposalId: card.proposalId, confirmed: card.requiresConfirm },
            {
                onSuccess: (response) => {
                    setBubble(response.text);
                    if (!response.card) {
                        setPanel({ kind: 'home' });
                        return;
                    }
                    addMove({
                        proposalId: card.proposalId,
                        result: response.card,
                        dailyBudget: card.dailyBudget,
                    });
                    setPanel({ kind: 'result', proposalId: card.proposalId });
                },
                onError: (error) => {
                    setBubble(toErrorMessage(error));
                    setPanel({ kind: 'home' });
                },
            },
        );
    };

    const handleUndo = (move: CoachMove) => {
        undo.mutate(move.proposalId, {
            onSuccess: (response) => {
                if (response.card) markUndone(move.proposalId, response.card);
                setUndoTarget(null);
                setBubble(response.text);
                setPanel({ kind: 'result', proposalId: move.proposalId });
            },
            onError: (error) => {
                setUndoTarget(null);
                setBubble(toErrorMessage(error));
            },
        });
    };

    const openHistory = () => {
        setPanel({ kind: 'history' });
        setBubble(null);
    };

    // 화면이 낮으면 이름표가 하단 패널에 가려지지 않도록 방을 줄인다. (선반 목록은 더 길어도 기준은 기본 패널)
    const roomAreaTop = 8;
    const visibleHeight = roomAreaHeight - roomAreaTop - mainPanelHeight;
    const roomWidth =
        roomAreaHeight > 0 && mainPanelHeight > 0
            ? Math.min(screenWidth, (visibleHeight * ROOM_SIZE.width) / ROOM_LABEL_SAFE_HEIGHT)
            : screenWidth;

    const hasAttention = room.attentionBlockCount > 0;
    const panelSubtitle = isAtShelf
        ? '블록 선반'
        : isQuestionPanel
          ? tTransaction('contextQuestion.agent.subtitle')
          : PANEL_SUBTITLE[panel.kind];
    const subtitle =
        panelSubtitle ??
        (hasAttention
            ? `블록 ${room.blockCount}개 중 ${room.attentionBlockCount}개가 주의예요`
            : `블록 ${room.blockCount}개 모두 안전해요`);
    const shelfMessage = hasAttention
        ? `블록 선반이에요. 주의 블록이 ${room.attentionBlockCount}개 있어요.`
        : '블록 선반이에요. 모두 안전해요.';

    const renderPanel = () => {
        if (isAtShelf) {
            return (
                <ShelfPanel
                    blocks={room.shelfBlocks}
                    onPressBlock={(blockId) =>
                        router.dismissTo({
                            pathname: '/block/[blockId]',
                            params: { blockId: String(blockId) },
                        })
                    }
                    onPressBlockTab={() => router.dismissTo('/')}
                />
            );
        }
        if (isQuestionPanel && question) {
            return (
                <ContextQuestionPanel
                    question={question}
                    remainingCount={
                        openQuestions.filter(({ questionId }) => questionId !== question.questionId)
                            .length
                    }
                    result={questionResult}
                    isAnswering={questionFlow.isAnswering}
                    isSavingRule={questionFlow.isSavingRule}
                    errorMessage={questionFlow.errorMessage}
                    onAnswer={(tag) => handleAnswer(question, tag)}
                    onSaveRule={() => questionFlow.saveRule(resetQuestion)}
                    onSkipRule={resetQuestion}
                    onLater={handleLater}
                />
            );
        }
        switch (panel.kind) {
            case 'thinking':
                return (
                    <CoachThinkingPanel
                        text={panel.text}
                        progress={panel.progress}
                        onCancel={handleCancel}
                    />
                );
            case 'confirm':
                return (
                    <ProposalPanel
                        text={panel.text}
                        card={panel.card}
                        isAccepting={accept.isPending}
                        onAccept={() => handleAccept(panel.card)}
                    />
                );
            case 'history':
                return <ActivityLogPanel moves={moves} onPressUndo={setUndoTarget} />;
            case 'result':
                if (resultMove) {
                    return (
                        <TransferResultPanel
                            move={resultMove}
                            onUndo={() => setUndoTarget(resultMove)}
                            onOpenHome={() => router.dismissTo('/')}
                            onOpenHistory={openHistory}
                            onCommand={handleCommand}
                        />
                    );
                }
                break;
        }
        return (
            <AgentHomePanel
                room={room}
                suggestions={
                    choices?.items ??
                    (hasSent ? [] : (coachRoom?.suggestions ?? FALLBACK_SUGGESTIONS))
                }
                suggestionsTitle={choices ? t('home.choicesTitle') : undefined}
                chatDisabledPlaceholder={
                    choices && !choices.allowFreeText ? t('chatInput.choiceOnly') : undefined
                }
                onCommand={handleCommand}
            />
        );
    };

    return (
        // Android도 edge-to-edge라 창이 줄지 않아서, 두 플랫폼 모두 키보드 높이만큼 아래 여백을 준다.
        <KeyboardAvoidingView className="flex-1" behavior="padding">
            <AgentRoomHeader
                subtitle={subtitle}
                isAttention={!panelSubtitle && hasAttention}
                leading={isNested ? 'back' : 'close'}
                onPressLeading={
                    isAtShelf
                        ? () => setSpot('center')
                        : isNested
                          ? handleCancel
                          : () => router.back()
                }
                onPressHistory={isNested ? undefined : openHistory}
            />

            {/* 방은 화면 너비로 그리고 아래 패널이 방 바닥을 덮는다. (시안과 같은 겹침) */}
            <View
                className="flex-1 items-center pt-2"
                onLayout={(event) => {
                    const { height } = event.nativeEvent.layout;
                    setAreaHeight(height);
                    setRoomAreaHeight((prev) => Math.max(prev, height));
                }}
            >
                <RoomScene
                    width={roomWidth}
                    spot={spot}
                    mood={mood}
                    offline={offline}
                    isThinking={panel.kind === 'thinking'}
                    halo="healthy"
                    labels={getObjectLabels(room)}
                    shelfMessage={shelfMessage}
                    // 질문 중에는 질문 문장, 답한 뒤에는 서버 결과 문장을 말풍선에 그대로 띄운다.
                    message={
                        isQuestionPanel && question
                            ? (questionResult?.resultText ?? question.text)
                            : (bubble ?? undefined)
                    }
                    onPressObject={handlePressObject}
                />

                {__DEV__ && isHomePanel && !bubble && (
                    <MoodDevChips mood={offline ? 'OFFLINE' : mood} onChangeMood={setDevMood} />
                )}

                <View
                    className="absolute bottom-0 left-0 right-0 rounded-t-24 bg-surface-app px-5 pt-5"
                    style={{ paddingBottom: insets.bottom + 16 }}
                    onLayout={(event) => {
                        // 방 크기는 기본 패널 기준으로 정한다. (다른 패널은 방을 덮는다)
                        // 보낸 뒤 추천 칩이 빠져 패널이 낮아져도 방이 커지지 않게 가장 높았던 값을 쓴다.
                        const { height } = event.nativeEvent.layout;
                        if (isHomePanel) setMainPanelHeight((prev) => Math.max(prev, height));
                    }}
                >
                    {/* 확인 카드처럼 긴 패널도 헤더 아래에서 스크롤된다. */}
                    <ScrollView
                        bounces={false}
                        keyboardShouldPersistTaps="handled"
                        style={{ maxHeight: areaHeight > 0 ? areaHeight - 24 : undefined }}
                    >
                        {renderPanel()}
                    </ScrollView>
                </View>
            </View>

            <DutchPaySheet
                target={dutchPayTarget}
                isOpen={isDutchPayOpen}
                onClose={() => setIsDutchPayOpen(false)}
            />
            <UndoProposalSheet
                move={undoTarget}
                isUndoing={undo.isPending}
                onClose={() => setUndoTarget(null)}
                onConfirm={handleUndo}
            />
        </KeyboardAvoidingView>
    );
}

/** 방 안 물건 이름표 (선반 = 블록 · 책상 = 리포트 · 화분 = 절약 · 영수증 상자 = 내역 · 액자 = 목표) */
function getObjectLabels(room: AgentRoom): RoomObjectLabel[] {
    const labels: RoomObjectLabel[] = [
        {
            object: 'shelf',
            label: `내 블록 ${room.blockCount}`,
            accessibilityHint: '블록 요약을 보여줘요',
        },
        {
            object: 'plant',
            label: `절약 ${formatAmount(room.confirmedSaving, { showUnit: false })}`,
            accessibilityHint: '절약 탭으로 가요',
        },
        { object: 'desk', label: '리포트', accessibilityHint: '리포트 탭으로 가요' },
        {
            object: 'receipt',
            label:
                room.uncheckedTransactionCount > 0
                    ? `확인할 거래 ${room.uncheckedTransactionCount}`
                    : '내역',
            hasDot: room.uncheckedTransactionCount > 0,
            accessibilityHint: '내역 탭으로 가요',
        },
    ];

    if (room.goal) {
        labels.push({
            object: 'frame',
            label: `${room.goal.name} 목표 ${room.goal.achievementRate}%`,
            accessibilityHint: '목표 블록 상세로 가요',
        });
    }

    return labels;
}

type DevMood = AgentMoodCode | 'OFFLINE';
/** 배포 서버 /coach/room에 suggestions가 아직 없을 때 보여 줄 예전 고정 명령 */
const FALLBACK_SUGGESTIONS = [
    '생활비에서 멜론으로 1만 원 옮겨줘',
    '나눌 돈 나눠줘',
    '이번 달 어땠어?',
];

const DEV_MOODS: DevMood[] = ['HAPPY', 'NEUTRAL', 'WORRIED', 'SAD', 'ANGRY', 'OFFLINE'];

/** 개발 빌드에서만: 초불이 기분 6가지를 눌러 바꿔 본다. */
function MoodDevChips({
    mood,
    onChangeMood,
}: {
    mood: DevMood;
    onChangeMood: (mood: DevMood) => void;
}) {
    const chip = (label: string, isActive: boolean, onPress: () => void) => (
        <Pressable
            key={label}
            onPress={onPress}
            className={`rounded-full px-2 py-1 ${isActive ? 'bg-white' : 'bg-white/20'}`}
        >
            <AppText className={`text-12 ${isActive ? 'text-ink' : 'text-white'}`}>{label}</AppText>
        </Pressable>
    );
    return (
        <View className="absolute left-2 right-2 top-2 flex-row flex-wrap gap-1">
            {DEV_MOODS.map((item) => chip(item, item === mood, () => onChangeMood(item)))}
        </View>
    );
}
