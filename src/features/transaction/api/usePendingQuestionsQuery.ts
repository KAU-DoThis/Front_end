import { useQuery } from '@tanstack/react-query';

import { getPendingQuestions } from './transactionApi';
import { transactionKeys } from './transactionKeys';

/** 답하지 않은 맥락 질문. 하단 탭 에이전트 배지 · 09-1 시트 · 초불이의 방이 같은 캐시를 쓴다. */
export function usePendingQuestionsQuery() {
    return useQuery({ queryKey: transactionKeys.pendingQuestions(), queryFn: getPendingQuestions });
}
