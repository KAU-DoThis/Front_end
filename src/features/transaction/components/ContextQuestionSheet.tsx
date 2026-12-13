import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';

import { useContextQuestionAnswer } from '@/features/transaction/hooks/useContextQuestionAnswer';
import type { ContextQuestion, TransactionItem } from '@/features/transaction/types/transaction';

interface ContextQuestionSheetProps {
    question: ContextQuestion | null;
    isOpen: boolean;
    onClose: () => void;
    /** 더치페이로 답하면 이 시트를 닫고 그 결제로 더치페이 시트를 연다. */
    onSplit?: (payment: TransactionItem) => void;
}

/** 선택지 두 개씩 한 줄로 묶는다. */
function toRows<T>(items: T[]) {
    const rows: T[][] = [];
    for (let index = 0; index < items.length; index += 2) {
        rows.push(items.slice(index, index + 2));
    }
    return rows;
}

/**
 * 09-1 에이전트 질문 답변 시트. 문장(text · meta)은 서버가 만든 그대로 보여준다.
 * 답하면 서버가 준 결과 문장을 보여주고, 같은 답이 두 번째면 규칙 저장을 묻는다.
 * TODO: 직접 적기는 답변 API가 tag만 받아 뺐다. allowFreeText가 true가 되면 서버와 보내는 값을 정해 다시 붙인다.
 */
export function ContextQuestionSheet({
    question: latestQuestion,
    isOpen,
    onClose,
    onSplit,
}: ContextQuestionSheetProps) {
    const { t } = useTranslation('transaction');
    // 답한 뒤 목록을 다시 받으면 질문이 사라진다. 시트가 내려가는 동안은 마지막 질문을 계속 그린다.
    const [lastQuestion, setLastQuestion] = useState(latestQuestion);
    if (latestQuestion && latestQuestion !== lastQuestion) {
        setLastQuestion(latestQuestion);
    }
    const question = latestQuestion ?? lastQuestion;
    const [selectedTag, setSelectedTag] = useState<string | null>(null);
    const flow = useContextQuestionAnswer();

    if (!question) {
        return null;
    }

    // 닫을 때 처음 상태로 되돌려, 다시 열면 새로 고르게 한다.
    const handleClose = () => {
        setSelectedTag(null);
        flow.reset();
        onClose();
    };

    // 처음에는 서버가 가장 그럴듯하다고 준 맨 앞 선택지를 골라 둔다.
    const effectiveTag = selectedTag ?? question.options[0]?.tag ?? null;
    const { result } = flow;

    return (
        <BottomSheet
            isOpen={isOpen}
            onClose={handleClose}
            // 답하는 중에 닫으면 reset으로 응답 처리(더치페이 시트 열기)가 빠지므로 끝날 때까지 막는다.
            isDismissible={!flow.isAnswering}
            title={t('contextQuestion.sheetTitle')}
            scrollable
        >
            <View className="flex-row items-start gap-2 pt-1">
                <Mascot className="h-12 w-12" />
                <View className="mt-1 flex-1 gap-1 rounded-16 rounded-tl-[4px] border border-line bg-surface-app px-4 py-3">
                    <AppText className="text-15 leading-[22.5px]">
                        {result ? result.resultText : question.text}
                    </AppText>
                    {!result && <AppText className="text-12 text-ink-sub">{question.meta}</AppText>}
                </View>
            </View>

            {result ? (
                <ResultActions
                    suggestRule={result.suggestRule}
                    isSaving={flow.isSavingRule}
                    errorMessage={flow.errorMessage}
                    onSaveRule={() => flow.saveRule(handleClose)}
                    onDone={handleClose}
                />
            ) : (
                <>
                    <View className="mt-4 gap-2">
                        {toRows(question.options).map((row) => (
                            <View key={row.map(({ tag }) => tag).join()} className="flex-row gap-2">
                                {row.map((option) => {
                                    const isSelected = option.tag === effectiveTag;
                                    return (
                                        <Pressable
                                            key={option.tag}
                                            accessibilityRole="radio"
                                            accessibilityState={{ selected: isSelected }}
                                            onPress={() => setSelectedTag(option.tag)}
                                            className={cn(
                                                'h-12 flex-1 items-center justify-center rounded-12 px-2',
                                                isSelected
                                                    ? 'border-2 border-primary-700 bg-primary-50'
                                                    : 'border border-line bg-white active:bg-surface-neutral',
                                            )}
                                        >
                                            <AppText
                                                className={cn(
                                                    'text-center text-15',
                                                    isSelected && 'text-primary-700',
                                                )}
                                            >
                                                {option.label}
                                            </AppText>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        ))}
                    </View>
                    {flow.errorMessage && (
                        <AppText
                            className="mt-4 text-center text-12 text-danger-text"
                            accessibilityLiveRegion="polite"
                        >
                            {flow.errorMessage}
                        </AppText>
                    )}
                    <Button
                        title={t('contextQuestion.answer')}
                        loadingTitle={t('contextQuestion.answering')}
                        disabled={effectiveTag === null}
                        isLoading={flow.isAnswering}
                        onPress={() =>
                            effectiveTag &&
                            flow.answer(question.questionId, effectiveTag, (payment) => {
                                handleClose();
                                onSplit?.(payment);
                            })
                        }
                        className={flow.errorMessage ? 'mt-3' : 'mt-8'}
                    />
                </>
            )}
        </BottomSheet>
    );
}

interface ResultActionsProps {
    suggestRule: { message: string } | null;
    isSaving: boolean;
    errorMessage: string | null;
    onSaveRule: () => void;
    onDone: () => void;
}

/** 답한 뒤: 규칙 저장 제안이 있으면 묻고, 없으면 확인만 받는다. */
function ResultActions({
    suggestRule,
    isSaving,
    errorMessage,
    onSaveRule,
    onDone,
}: ResultActionsProps) {
    const { t } = useTranslation('transaction');
    return (
        <>
            {suggestRule && (
                <View className="mt-4 rounded-12 bg-primary-50 p-4">
                    <AppText className="text-13 leading-[19.5px]">{suggestRule.message}</AppText>
                </View>
            )}
            {errorMessage && (
                <AppText
                    className="mt-4 text-center text-12 text-danger-text"
                    accessibilityLiveRegion="polite"
                >
                    {errorMessage}
                </AppText>
            )}
            {suggestRule ? (
                <View className="mt-6 flex-row gap-2">
                    <Button
                        title={t('contextQuestion.rule.decline')}
                        variant="secondary"
                        className="flex-1"
                        disabled={isSaving}
                        onPress={onDone}
                    />
                    <Button
                        title={t('contextQuestion.rule.accept')}
                        className="flex-1"
                        isLoading={isSaving}
                        onPress={onSaveRule}
                    />
                </View>
            ) : (
                <Button title={t('contextQuestion.done')} className="mt-6" onPress={onDone} />
            )}
        </>
    );
}
