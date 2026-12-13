import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '@/shared/types/api';

import { useAnswerQuestionMutation } from '@/features/transaction/api/useAnswerQuestionMutation';
import { useCreateContextRuleMutation } from '@/features/transaction/api/useCreateContextRuleMutation';
import {
    DUTCH_PAY_TAG,
    type ContextAnswerResult,
    type TransactionItem,
} from '@/features/transaction/types/transaction';

/**
 * 맥락 질문 하나에 답하는 흐름 (09-1 시트 · 초불이의 방 공통)
 * 답하기 → 더치페이 답이면 더치페이 만들기로 넘기고, 아니면 결과 문장 → 규칙 저장 제안
 */
export function useContextQuestionAnswer() {
    const { t } = useTranslation('transaction');
    const answerMutation = useAnswerQuestionMutation();
    const ruleMutation = useCreateContextRuleMutation();
    const [result, setResult] = useState<ContextAnswerResult | null>(null);
    /** 답한 질문. 목록을 다시 받기 전에도 답한 질문을 다시 묻지 않게 거른다. */
    const [answeredIds, setAnsweredIds] = useState<number[]>([]);

    /** 더치페이 답이면 onSplit으로 결제를 넘기고 결과는 보여주지 않는다. */
    const answer = (
        questionId: number,
        tag: string,
        onSplit: (payment: TransactionItem) => void,
    ) => {
        if (answerMutation.isPending) return;
        answerMutation.mutate(
            { questionId, tag },
            {
                onSuccess: (response) => {
                    setAnsweredIds((ids) => [...ids, questionId]);
                    if (response.tag === DUTCH_PAY_TAG) {
                        onSplit(response.transaction);
                        return;
                    }
                    setResult(response);
                },
            },
        );
    };

    /** 규칙을 저장한다. 같은 규칙이 이미 있으면(409) 저장된 것으로 본다. */
    const saveRule = (onSaved: () => void) => {
        if (!result || ruleMutation.isPending) return;
        ruleMutation.mutate(result.questionId, {
            onSuccess: onSaved,
            onError: (error) => {
                if (error instanceof ApiError && error.code === 'CONTEXT_RULE_DUPLICATE') onSaved();
            },
        });
    };

    const { reset: resetAnswer } = answerMutation;
    const { reset: resetRule } = ruleMutation;
    const reset = useCallback(() => {
        setResult(null);
        resetAnswer();
        resetRule();
    }, [resetAnswer, resetRule]);

    const answerError = answerMutation.error;
    const ruleError =
        ruleMutation.error instanceof ApiError &&
        ruleMutation.error.code === 'CONTEXT_RULE_DUPLICATE'
            ? null
            : ruleMutation.error;
    const errorMessage = answerError
        ? answerError instanceof ApiError && answerError.code === 'CONTEXT_QUESTION_CLOSED'
            ? t('contextQuestion.closed')
            : t('contextQuestion.answerError')
        : ruleError
          ? t('contextQuestion.rule.error')
          : null;

    return {
        result,
        answeredIds,
        answer,
        saveRule,
        reset,
        isAnswering: answerMutation.isPending,
        isSavingRule: ruleMutation.isPending,
        errorMessage,
    };
}
