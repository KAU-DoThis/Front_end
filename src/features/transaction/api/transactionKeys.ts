import type { TransactionListParams } from '@/features/transaction/types/transaction';

export const transactionKeys = {
    all: ['transactions'] as const,
    list: (params: TransactionListParams) => [...transactionKeys.all, 'list', params] as const,
    quickInputPreview: (text: string) => [...transactionKeys.all, 'quick-input', text] as const,
    dutchPay: (dutchPayId: number) => [...transactionKeys.all, 'dutch-pay', dutchPayId] as const,
    /** 답하지 않은 맥락 질문 (배지 · 09-1 · 초불이의 방). all 아래라 거래를 다시 받을 때 같이 받는다. */
    pendingQuestions: () => [...transactionKeys.all, 'pending-questions'] as const,
};
