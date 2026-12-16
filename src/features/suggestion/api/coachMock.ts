import type {
    CoachJobResponse,
    CoachMessageResponse,
    CoachPlanStep,
    CoachRoomResponse,
    ProposalActionResponse,
    TransferProposalCard,
} from '@/features/suggestion/types/coach';

/** 목업 모드 전용 (시안 '초불이의 방' 2·4·8-2 값: 여행 → 생활비 50,000원) */

export const COACH_ROOM_MOCK: CoachRoomResponse = {
    sessionId: 'mock-session',
    greeting: '어서 오세요. 블록 옮기기든 궁금한 거든 말해 주세요.',
    suggestions: ['여행에서 5만 원 생활비로 옮겨줘', '나눌 돈 나눠줘', '이번 달 어땠어?'],
    // 방 목업(AGENT_ROOM_MOCK)과 같은 걱정
    mood: 'WORRIED',
    moodScore: 70,
};

const PROPOSAL_MOCK: TransferProposalCard = {
    type: 'TRANSFER_PROPOSAL',
    proposalId: 1,
    status: 'PENDING',
    amount: 50_000,
    from: {
        blockId: 3,
        name: '여행',
        type: 'GOAL',
        balanceBefore: 320_000,
        balanceAfter: 270_000,
        version: 1,
    },
    to: {
        blockId: 1,
        name: '생활비',
        type: 'SPENDING',
        balanceBefore: 950_000,
        balanceAfter: 1_000_000,
        version: 1,
    },
    goalDelay: {
        blockId: 3,
        name: '여행',
        before: '2027-03-02',
        after: '2027-03-16',
        delayDays: 14,
    },
    dailyBudget: { before: 52_700, after: 55_500, diff: 2_800 },
    fixedImpact: { affected: false, items: [] },
    requiresConfirm: false,
    blocked: false,
    blockedReason: null,
    expiresAt: '2099-01-01T00:00:00',
};

export const COACH_MESSAGE_MOCK: CoachMessageResponse = {
    text: '맞는지 봐 주세요.',
    card: PROPOSAL_MOCK,
    aiAvailable: true,
    choices: [],
    allowFreeText: true,
    mood: 'NEUTRAL',
    moodScore: 85,
};

export const coachTextMock: CoachMessageResponse = {
    text: '목업 모드에서는 "옮겨줘"가 들어간 말에만 카드를, "나눠"가 들어간 말에만 되묻기를 보여줘요.',
    card: null,
    aiAvailable: true,
    choices: [],
    allowFreeText: true,
};

/** 되묻기: 고를 답만 받는다. (입력창이 막힌다) */
export const coachChoicesMock: CoachMessageResponse = {
    text: '나눌 돈을 어느 블록부터 채울까요?',
    card: null,
    aiAvailable: true,
    choices: ['생활비부터', '여행부터'],
    allowFreeText: false,
};

export const coachAcceptMock = (proposalId: number): ProposalActionResponse => ({
    proposalId,
    status: 'ACCEPTED',
    text: '다 옮겼어요!',
    card: {
        type: 'TRANSFER_RESULT',
        proposalId,
        transferId: 1,
        amount: 50_000,
        from: { blockId: 3, name: '여행', balanceAfter: 270_000, diff: -50_000 },
        to: { blockId: 1, name: '생활비', balanceAfter: 1_000_000, diff: 50_000 },
        undo: false,
        undoable: true,
        actions: ['UNDO', 'OPEN_HOME'],
    },
});

export const coachUndoMock = (proposalId: number): ProposalActionResponse => ({
    proposalId,
    status: 'UNDONE',
    text: '되돌렸어요.',
    card: {
        type: 'TRANSFER_RESULT',
        proposalId,
        transferId: 2,
        amount: 50_000,
        from: { blockId: 1, name: '생활비', balanceAfter: 950_000, diff: -50_000 },
        to: { blockId: 3, name: '여행', balanceAfter: 320_000, diff: 50_000 },
        undo: true,
        undoable: false,
        actions: ['OPEN_HOME'],
    },
});

const thinkingMock = (
    message: string | null,
    planTitle: string | null,
    steps: CoachPlanStep[],
): CoachJobResponse => ({
    jobId: 'mock-job',
    messageSeq: 1,
    status: 'THINKING',
    message,
    plan: planTitle ? { title: planTitle, steps } : null,
    reply: null,
});

const doneMock = (reply: CoachMessageResponse): CoachJobResponse => ({
    jobId: 'mock-job',
    messageSeq: 1,
    status: 'DONE',
    message: null,
    plan: null,
    reply,
});

const MOVE_PLAN_TITLE = '여행 자금 이동 준비';
const MOVE_STEP_TITLES = ['현재 블록 확인', '옮길 금액 계산', '이동 제안 만들기'];
const moveSteps = (running: number): CoachPlanStep[] =>
    MOVE_STEP_TITLES.map((title, index) => ({
        title,
        status: index < running ? 'COMPLETED' : index === running ? 'RUNNING' : 'PENDING',
    }));

/**
 * 1초마다 하나씩 돌려줄 진행 상태 조회 응답. 마지막이 DONE이다.
 * "옮겨"는 플랜 단계가 넘어가고, "나눠"는 안내 문구만, 나머지는 플랜 없이 바로 답한다.
 */
export const coachJobFramesMock = (text: string): CoachJobResponse[] => {
    if (text.includes('옮겨')) {
        const message = '블록을 확인하고 이동 제안을 준비할게요.';
        return [
            thinkingMock(message, MOVE_PLAN_TITLE, moveSteps(0)),
            thinkingMock(message, MOVE_PLAN_TITLE, moveSteps(1)),
            thinkingMock(message, MOVE_PLAN_TITLE, moveSteps(2)),
            doneMock(COACH_MESSAGE_MOCK),
        ];
    }
    if (text.includes('나눠')) {
        return [thinkingMock('나눌 돈과 블록을 살펴보고 있어요.', null, []), doneMock(coachChoicesMock)];
    }
    return [doneMock(coachTextMock)];
};
