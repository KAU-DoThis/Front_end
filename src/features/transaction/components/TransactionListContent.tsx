import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { AppText } from '@/shared/components/ui/AppText';
import { getWaterColor } from '@/shared/components/ui/BlockBeaker';
import { Button } from '@/shared/components/ui/Button';
import { MonthNavigator } from '@/shared/components/ui/MonthNavigator';
import { colors } from '@/styles/tokens';

import { mergeTransactionDays } from '@/features/transaction/api/transactionMapper';
import { usePendingQuestionsQuery } from '@/features/transaction/api/usePendingQuestionsQuery';
import { useReviewTransactionMutation } from '@/features/transaction/api/useReviewTransactionMutation';
import { useTransactionListQuery } from '@/features/transaction/api/useTransactionListQuery';
import { AgentQuestionBanner } from '@/features/transaction/components/AgentQuestionBanner';
import { ContextQuestionSheet } from '@/features/transaction/components/ContextQuestionSheet';
import {
    DutchPaySheet,
    type DutchPayTarget,
} from '@/features/transaction/components/DutchPaySheet';
import { FilterPickerSheet } from '@/features/transaction/components/FilterPickerSheet';
import { TransactionDaySection } from '@/features/transaction/components/TransactionDaySection';
import { TransactionFilterBar } from '@/features/transaction/components/TransactionFilterBar';
import type { SwipeControl } from '@/features/transaction/components/TransactionRow';
import { TransactionSummaryCard } from '@/features/transaction/components/TransactionSummaryCard';
import type {
    ContextQuestion,
    TransactionItem,
    TransactionListParams,
    TransactionStatusFilter,
} from '@/features/transaction/types/transaction';
import { showDialog } from '@/shared/components/ui/Dialog';

type OpenSheet = 'QUESTION' | 'BLOCK' | 'ACCOUNT' | 'DUTCH_PAY' | null;

interface TransactionListContentProps {
    params: TransactionListParams;
    onChangeMonth: (month: string) => void;
    onChangeStatus: (status: TransactionStatusFilter) => void;
    onChangeBlock: (blockId: number | null) => void;
    onChangeAccount: (accountId: number | null) => void;
    /** 알림함에서 열어 달라고 한 질문 (없으면 null) */
    requestedQuestionId?: number | null;
    /** requestedQuestionId를 한 번 처리했을 때 (주소 값을 비워 다음에 같은 질문으로 와도 다시 열리게) */
    onQuestionHandled?: () => void;
}

/** 09 거래 목록 (계좌를 고르면 09-2 계좌별 내역) */
export function TransactionListContent({
    params,
    onChangeMonth,
    onChangeStatus,
    onChangeBlock,
    onChangeAccount,
    requestedQuestionId = null,
    onQuestionHandled,
}: TransactionListContentProps) {
    const query = useTransactionListQuery(params);
    const review = useReviewTransactionMutation();
    const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
    // 시트가 내려가는 동안에도 내용을 그리도록 닫아도 비우지 않는다.
    const [dutchPayTarget, setDutchPayTarget] = useState<DutchPayTarget | null>(null);

    // 더치페이 버튼을 밀어 연 행은 하나만 둔다. 다른 행을 만지거나 밀거나 목록을 스크롤하면 닫는다.
    const openSwipeRef = useRef<{ transactionId: number; close: () => void } | null>(null);
    const swipeControl = useMemo<SwipeControl & { closeAll: () => void }>(
        () => ({
            willOpen: (transactionId, close) => {
                const opened = openSwipeRef.current;
                if (opened && opened.transactionId !== transactionId) {
                    opened.close();
                }
                openSwipeRef.current = { transactionId, close };
            },
            didClose: (transactionId) => {
                if (openSwipeRef.current?.transactionId === transactionId) {
                    openSwipeRef.current = null;
                }
            },
            closeOthers: (transactionId) => {
                const opened = openSwipeRef.current;
                if (opened && opened.transactionId !== transactionId) {
                    opened.close();
                    openSwipeRef.current = null;
                }
            },
            closeAll: () => {
                openSwipeRef.current?.close();
                openSwipeRef.current = null;
            },
        }),
        [],
    );

    // 질문 시트는 답하지 않은 질문 목록에서 찾아 연다. 알림의 질문이 이미 답했거나 7일이 지났으면 목록만 보여준다.
    // 연 질문은 객체째 붙잡아 둔다. 답하면 목록을 다시 받아 그 질문이 빠져도 시트가 결과·규칙 제안을 보여줘야 한다.
    const pendingQuestions = usePendingQuestionsQuery();
    const [pickedQuestion, setPickedQuestion] = useState<ContextQuestion | null>(null);
    const findPendingQuestion = (questionId: number) =>
        pendingQuestions.data?.find((question) => question.questionId === questionId) ?? null;

    // 알림으로 온 질문은 찾으면 손으로 연 질문처럼 붙잡아 연다. (렌더 중에 상태를 맞춘다)
    const requestedQuestion =
        requestedQuestionId === null ? null : findPendingQuestion(requestedQuestionId);
    if (requestedQuestion && (openSheet !== 'QUESTION' || requestedQuestion !== pickedQuestion)) {
        setPickedQuestion(requestedQuestion);
        setOpenSheet('QUESTION');
    }
    // 목록을 받았으면 (열었든, 이미 답했거나 7일이 지나 못 열었든) 주소 값을 비운다.
    const isRequestHandled = requestedQuestionId !== null && pendingQuestions.isSuccess;
    useEffect(() => {
        if (isRequestHandled) onQuestionHandled?.();
    }, [isRequestHandled, onQuestionHandled]);

    const { t } = useTranslation('transaction');
    // 질문 목록을 못 받았으면 아무 반응 없이 넘어가지 않고 다시 받게 한다.
    const showQuestionLoadError = (onDismiss?: () => void) =>
        showDialog({
            title: t('contextQuestion.loadError'),
            message: t('error.tryAgainLater', { ns: 'common' }),
            buttons: [
                { text: t('action.close', { ns: 'common' }), role: 'cancel', onPress: onDismiss },
                {
                    text: t('action.retry', { ns: 'common' }),
                    onPress: () => pendingQuestions.refetch(),
                },
            ],
        });
    // 알림으로 왔는데 질문 목록을 못 받았으면 안내한다. 다시 받아 찾으면 위에서 시트를 연다.
    // 실패할 때마다(errorUpdatedAt) 한 번씩 띄우고, 닫으면 주소 값을 비운다.
    const requestFailedAt =
        requestedQuestionId !== null && pendingQuestions.isError
            ? pendingQuestions.errorUpdatedAt
            : 0;
    useEffect(() => {
        if (requestFailedAt) showQuestionLoadError(onQuestionHandled);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- 실패 시각이 바뀔 때만 띄운다.
    }, [requestFailedAt]);

    if (query.isPending) {
        return (
            <View className="flex-1 items-center justify-center">
                <ActivityIndicator color={colors.primary[700]} />
            </View>
        );
    }

    if (query.isError) {
        return (
            <View className="flex-1 items-center justify-center gap-4 px-5">
                <AppText className="text-ink-sub">거래 내역을 불러오지 못했어요</AppText>
                <Button
                    title="다시 시도"
                    variant="secondary"
                    size="md"
                    onPress={() => query.refetch()}
                />
            </View>
        );
    }

    // 합계·칩 숫자·질문·필터 목록은 첫 쪽 값을 쓴다.
    const [firstPage] = query.data.pages;
    const { period, summary, counts, agentQuestion, filterOptions } = firstPage;
    const days = mergeTransactionDays(query.data.pages);

    const selectedBlock = filterOptions.blocks.find(({ blockId }) => blockId === params.blockId);
    const selectedAccount = filterOptions.accounts.find(
        ({ linkedAccountId }) => linkedAccountId === params.accountId,
    );

    const spentCaption = selectedAccount
        ? selectedAccount.label
        : summary.pendingCount > 0
          ? `임시 ${summary.pendingCount}건 포함`
          : null;
    const incomeCaption = summary.nextExpectedIncome
        ? `${summary.nextExpectedIncome.label} ${Number(summary.nextExpectedIncome.expectedDate.slice(8, 10))}일 예정`
        : null;

    const openQuestion = (questionId: number) => {
        const question = findPendingQuestion(questionId);
        if (question) {
            setPickedQuestion(question);
            setOpenSheet('QUESTION');
            return;
        }
        // 답했거나 만료된 질문은 그대로 무시한다.
        if (pendingQuestions.isError) showQuestionLoadError();
    };

    // 누른 거래의 질문이 아직 답하지 않은 질문이면 시트를 연다.
    const handlePressTransaction = (transaction: TransactionItem) => {
        if (transaction.review?.type === 'CATEGORY_QUESTION') {
            openQuestion(transaction.review.questionId);
        }
    };

    const openDutchPay = (target: DutchPayTarget) => {
        setDutchPayTarget(target);
        setOpenSheet('DUTCH_PAY');
    };

    const handleReview = (transactionId: number, action: 'KEEP' | 'DELETE') => {
        const submit = () =>
            review.mutate(
                { transactionId, action },
                {
                    onError: () =>
                        showDialog({
                            title: action === 'KEEP' ? '유지하지 못했어요' : '지우지 못했어요',
                            message: '잠시 후 다시 시도해 주세요.',
                        }),
                },
            );

        if (action === 'KEEP') {
            submit();
            return;
        }
        showDialog({
            title: '이 거래를 지울까요?',
            message: '쓴 돈과 블록 잔액에서도 빠져요.',
            variant: 'danger',
            buttons: [
                { text: '취소', role: 'cancel' },
                { text: '삭제', onPress: submit },
            ],
        });
    };

    const header = (
        <View className="pb-4">
            <View className="-mx-5">
                <MonthNavigator
                    month={period.month}
                    canGoNext={!period.isCurrentMonth}
                    onChange={onChangeMonth}
                    caption={`${Number(period.startDate.slice(8, 10))}일 ~ ${Number(period.endDate.slice(8, 10))}일`}
                />
            </View>
            <View className="mt-3.5">
                <TransactionSummaryCard
                    spentAmount={summary.spentAmount}
                    spentCaption={spentCaption}
                    incomeAmount={summary.incomeAmount}
                    incomeCaption={incomeCaption}
                />
            </View>
            {agentQuestion && (
                <View className="mt-3">
                    <AgentQuestionBanner
                        question={agentQuestion}
                        onPress={() => openQuestion(agentQuestion.questionId)}
                    />
                </View>
            )}
            <View className="mt-4">
                <TransactionFilterBar
                    status={params.status}
                    counts={counts}
                    blockName={selectedBlock?.name ?? null}
                    accountName={selectedAccount?.institutionName ?? null}
                    onChangeStatus={onChangeStatus}
                    onPressBlock={() => setOpenSheet('BLOCK')}
                    onPressAccount={() => setOpenSheet('ACCOUNT')}
                />
            </View>
        </View>
    );

    return (
        <>
            <FlatList
                data={days}
                keyExtractor={(day) => day.date}
                renderItem={({ item }) => (
                    <TransactionDaySection
                        day={item}
                        today={period.today}
                        onPressTransaction={handlePressTransaction}
                        onReview={handleReview}
                        reviewingId={
                            review.isPending ? (review.variables?.transactionId ?? null) : null
                        }
                        onSplit={(payment) => openDutchPay({ mode: 'CREATE', payment })}
                        onPressDutchPay={(dutchPayId) => openDutchPay({ mode: 'EDIT', dutchPayId })}
                        swipeControl={swipeControl}
                    />
                )}
                ItemSeparatorComponent={() => <View className="h-4" />}
                onScrollBeginDrag={swipeControl.closeAll}
                ListHeaderComponent={header}
                ListEmptyComponent={
                    <AppText className="py-16 text-center text-13 text-ink-sub">
                        {params.status === 'ALL'
                            ? '이 달에는 거래가 없어요'
                            : '조건에 맞는 거래가 없어요'}
                    </AppText>
                }
                ListFooterComponent={
                    query.hasNextPage ? (
                        <View className="mt-4 items-center">
                            {query.isFetchingNextPage ? (
                                <ActivityIndicator color={colors.primary[700]} />
                            ) : (
                                <Pressable
                                    accessibilityRole="button"
                                    hitSlop={14}
                                    onPress={() => query.fetchNextPage()}
                                    className="active:opacity-60"
                                >
                                    <AppText className="text-12 text-ink-sub">
                                        이전 거래 더 보기
                                    </AppText>
                                </Pressable>
                            )}
                        </View>
                    ) : null
                }
                contentContainerClassName="px-5 pb-8 pt-[22px]"
            />

            <ContextQuestionSheet
                question={pickedQuestion}
                isOpen={openSheet === 'QUESTION'}
                onClose={() => setOpenSheet(null)}
                // 09-1에서 더치페이로 답하면 그 결제로 더치페이 시트를 연다.
                onSplit={(payment) => openDutchPay({ mode: 'CREATE', payment })}
            />
            <DutchPaySheet
                target={dutchPayTarget}
                isOpen={openSheet === 'DUTCH_PAY'}
                onClose={() => setOpenSheet(null)}
            />
            <FilterPickerSheet
                isOpen={openSheet === 'BLOCK'}
                onClose={() => setOpenSheet(null)}
                title="블록 고르기"
                allLabel="전체 블록"
                options={filterOptions.blocks.map((block) => ({
                    id: block.blockId,
                    label: block.name,
                    dotColor: getWaterColor(block.color, block.status),
                }))}
                selectedId={params.blockId}
                onSelect={onChangeBlock}
            />
            <FilterPickerSheet
                isOpen={openSheet === 'ACCOUNT'}
                onClose={() => setOpenSheet(null)}
                title="계좌 고르기"
                allLabel="전체 계좌"
                options={filterOptions.accounts.map((account) => ({
                    id: account.linkedAccountId,
                    label: account.label,
                }))}
                selectedId={params.accountId}
                onSelect={onChangeAccount}
            />
        </>
    );
}
