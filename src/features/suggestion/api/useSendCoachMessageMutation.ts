import { useMutation } from '@tanstack/react-query';

import type { CoachMessageRequest } from '@/features/suggestion/types/coach';

import { type CoachProgress, sendCoachMessage } from './coachApi';

/** 초불이에게 말 보내기. 기다리는 동안 onProgress로 진행 단계를 받고, signal로 그만둔다. */
export function useSendCoachMessageMutation() {
    return useMutation({
        mutationFn: ({
            body,
            signal,
            onProgress,
        }: {
            body: CoachMessageRequest;
            signal: AbortSignal;
            onProgress: (progress: CoachProgress) => void;
        }) => sendCoachMessage(body, signal, onProgress),
    });
}
