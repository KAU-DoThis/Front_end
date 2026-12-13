import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';

import type {
    ContextAnswerResult,
    ContextQuestion,
} from '@/features/transaction/types/transaction';

import { PressableScale } from './PressableScale';

interface ContextQuestionPanelProps {
    question: ContextQuestion;
    /** 이 질문 말고 남은 질문 수 */
    remainingCount: number;
    /** 방금 한 답의 결과 (결과 문장은 말풍선에 나온다) */
    result: ContextAnswerResult | null;
    isAnswering: boolean;
    isSavingRule: boolean;
    errorMessage: string | null;
    onAnswer: (tag: string) => void;
    onSaveRule: () => void;
    onSkipRule: () => void;
    onLater: () => void;
}

/**
 * 초불이의 방에 들어오면 먼저 묻는 미응답 맥락 질문 (12/12 회의)
 * 질문 문장은 말풍선에, 여기는 결제 정보(meta) · 선택지 칩 · 남은 수. 칩을 누르면 바로 답한다.
 */
export function ContextQuestionPanel({
    question,
    remainingCount,
    result,
    isAnswering,
    isSavingRule,
    errorMessage,
    onAnswer,
    onSaveRule,
    onSkipRule,
    onLater,
}: ContextQuestionPanelProps) {
    const { t } = useTranslation('transaction');

    return (
        <View className="gap-4">
            <AppText className="text-13 text-ink-sub">{question.meta}</AppText>

            {result?.suggestRule ? (
                <View className="gap-3 rounded-16 border border-line bg-white p-4">
                    <AppText className="text-15 leading-[22px]">
                        {result.suggestRule.message}
                    </AppText>
                    <View className="flex-row gap-2">
                        <Button
                            title={t('contextQuestion.rule.decline')}
                            variant="secondary"
                            size="md"
                            className="flex-1"
                            disabled={isSavingRule}
                            onPress={onSkipRule}
                        />
                        <Button
                            title={t('contextQuestion.rule.accept')}
                            size="md"
                            className="flex-1"
                            isLoading={isSavingRule}
                            onPress={onSaveRule}
                        />
                    </View>
                </View>
            ) : (
                !result && (
                    <View className="flex-row flex-wrap gap-2">
                        {question.options.map((option) => (
                            <PressableScale
                                key={option.tag}
                                disabled={isAnswering}
                                accessibilityHint={t('contextQuestion.agent.optionHint')}
                                onPress={() => onAnswer(option.tag)}
                            >
                                <View
                                    className={cn(
                                        'h-11 justify-center rounded-full border border-line-control bg-white px-4',
                                        isAnswering && 'opacity-50',
                                    )}
                                >
                                    <AppText className="text-15">{option.label}</AppText>
                                </View>
                            </PressableScale>
                        ))}
                    </View>
                )
            )}

            {errorMessage && (
                <AppText
                    className="text-center text-12 text-danger-text"
                    accessibilityLiveRegion="polite"
                >
                    {errorMessage}
                </AppText>
            )}

            <View className="min-h-11 flex-row items-center justify-between">
                <AppText className="text-13 text-ink-sub">
                    {remainingCount > 0
                        ? t('contextQuestion.agent.remaining', { count: remainingCount })
                        : ''}
                </AppText>
                <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    disabled={isAnswering || isSavingRule}
                    onPress={onLater}
                    className="h-11 justify-center px-2 active:opacity-60"
                >
                    <AppText className="font-semibold text-15 text-ink-sub">
                        {t('contextQuestion.agent.later')}
                    </AppText>
                </Pressable>
            </View>
        </View>
    );
}
