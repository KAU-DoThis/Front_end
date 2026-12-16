import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';

import type {
    CoachJobResponse,
    CoachMessageRequest,
    CoachMessageResponse,
    CoachRoomResponse,
    ProposalActionResponse,
} from '@/features/suggestion/types/coach';

import {
    COACH_ROOM_MOCK,
    coachAcceptMock,
    coachJobFramesMock,
    coachUndoMock,
} from './coachMock';

const POLL_INTERVAL_MS = 1_000;
/** 서버는 진행 상태 조회형에서 끊지 않아서 앱이 끊는다. (예전 /messages 타임아웃과 같은 60초) */
const MAX_WAIT_MS = 60_000;
/** 조회는 읽기만 해서 다시 해도 안전하다. 연달아 이만큼 실패하면 그만둔다. */
const MAX_POLL_FAILURES = 3;
const MOCK_DELAY_MS = 800;

const mockResponse = <T>(value: T, signal?: AbortSignal) =>
    new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => resolve(value), MOCK_DELAY_MS);
        signal?.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(signal.reason);
        });
    });

/** 방에 들어올 때 대화 세션을 받는다. */
export const getCoachRoom = (): Promise<CoachRoomResponse> =>
    USE_MOCK
        ? mockResponse(COACH_ROOM_MOCK)
        : request<CoachRoomResponse>({ method: 'GET', url: '/coach/room' });

/** 기다리는 동안 보여 줄 진행 안내 문구·플랜 단계 */
export type CoachProgress = Pick<CoachJobResponse, 'message' | 'plan'>;

let mockFrames: CoachJobResponse[] = [];

const submitCoachJob = (body: CoachMessageRequest, signal: AbortSignal) => {
    if (USE_MOCK) {
        mockFrames = coachJobFramesMock(body.text);
        return mockResponse<CoachJobResponse>(
            { jobId: 'mock-job', messageSeq: 1, status: 'THINKING', message: null, plan: null, reply: null },
            signal,
        );
    }
    return request<CoachJobResponse>({ method: 'POST', url: '/coach/room/jobs', data: body, signal });
};

const getCoachJob = (
    sessionId: string,
    { jobId, messageSeq }: CoachJobResponse,
    signal: AbortSignal,
): Promise<CoachJobResponse> => {
    if (USE_MOCK) {
        const [next, ...rest] = mockFrames;
        mockFrames = rest;
        return Promise.resolve(next);
    }
    return request<CoachJobResponse>({
        method: 'GET',
        url: `/coach/room/jobs/${jobId}`,
        params: { sessionId, messageSeq: messageSeq ?? undefined },
        signal,
    });
};

const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (signal.aborted) {
            reject(signal.reason);
            return;
        }
        const timer = setTimeout(resolve, ms);
        signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(signal.reason);
        });
    });

/**
 * 초불이에게 말을 보낸다. 접수한 뒤 1초마다 진행 상태를 조회해 onProgress로 알리고, 답이 나오면 돌려준다.
 * 이동을 시키면 이동 제안 카드가 같이 온다. signal로 [그만두기]하면 조회를 멈춘다.
 * TODO: 서버에 작업 취소 API가 없어 그만둬도 AI 작업은 계속 돈다. 생기면 abort 때 취소를 보낸다.
 */
export const sendCoachMessage = async (
    body: CoachMessageRequest,
    signal: AbortSignal,
    onProgress?: (progress: CoachProgress) => void,
): Promise<CoachMessageResponse> => {
    const deadline = Date.now() + MAX_WAIT_MS;
    let job = await submitCoachJob(body, signal);
    let failures = 0;
    while (job.status !== 'DONE') {
        onProgress?.({ message: job.message, plan: job.plan });
        if (Date.now() >= deadline) throw new Error('초불이 답을 기다리다 시간이 지났습니다.');
        await wait(POLL_INTERVAL_MS, signal);
        try {
            job = await getCoachJob(body.sessionId, job, signal);
            failures = 0;
        } catch (error) {
            failures += 1;
            if (signal.aborted || failures >= MAX_POLL_FAILURES) throw error;
        }
    }
    if (!job.reply) throw new Error('초불이 답이 비었습니다.');
    return job.reply;
};

/** 제안 수락 (옮기기). requiresConfirm 카드는 confirmed: true로 보낸다. */
export const acceptProposal = ({
    proposalId,
    confirmed,
}: {
    proposalId: number;
    confirmed: boolean;
}): Promise<ProposalActionResponse> =>
    USE_MOCK
        ? mockResponse(coachAcceptMock(proposalId))
        : request<ProposalActionResponse>({
              method: 'POST',
              url: `/coach/proposals/${proposalId}/accept`,
              data: { confirmed },
          });

/** 옮긴 것 되돌리기 (한 번만, 전액만) */
export const undoProposal = (proposalId: number): Promise<ProposalActionResponse> =>
    USE_MOCK
        ? mockResponse(coachUndoMock(proposalId))
        : request<ProposalActionResponse>({
              method: 'POST',
              url: `/coach/proposals/${proposalId}/undo`,
          });
