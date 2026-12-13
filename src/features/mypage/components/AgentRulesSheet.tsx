import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useDeleteAgentRuleMutation } from '@/features/mypage/api/useDeleteAgentRuleMutation';
import type { AgentRule } from '@/features/mypage/types/mypage';
import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';
import { showDialog } from '@/shared/components/ui/Dialog';

interface AgentRulesSheetProps {
    isOpen: boolean;
    onClose: () => void;
    /** 아직 받지 못했으면 undefined */
    rules: AgentRule[] | undefined;
    isError: boolean;
    onRetry: () => void;
}

/**
 * 에이전트가 기억한 규칙 목록 (마이 화면 '에이전트가 기억한 규칙' 줄을 누르면 열린다).
 * 시안이 없어 마이 화면 설정 줄처럼 구분선으로 나눈 목록으로 그린다. (어떤 거래 → 적용할 답 · 지우기)
 */
export function AgentRulesSheet({
    isOpen,
    onClose,
    rules,
    isError,
    onRetry,
}: AgentRulesSheetProps) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');

    const content = (() => {
        if (rules) {
            if (rules.length === 0) {
                return (
                    <AppText className="py-8 text-center text-13 text-ink-sub">
                        {t('agentRulesSheet.empty')}
                    </AppText>
                );
            }
            return rules.map((rule, index) => (
                <RuleRow key={rule.ruleId} rule={rule} isLast={index === rules.length - 1} />
            ));
        }
        if (isError) {
            return (
                <View className="items-center gap-3 py-8">
                    <AppText className="text-13 text-ink-sub">{t('linkedAccounts.error')}</AppText>
                    <Button
                        title={tCommon('action.retry')}
                        variant="secondary"
                        size="sm"
                        onPress={onRetry}
                    />
                </View>
            );
        }
        return (
            <View className="items-center py-8">
                <ActivityIndicator color={colors.ink.sub} />
            </View>
        );
    })();

    return (
        <BottomSheet
            isOpen={isOpen}
            onClose={onClose}
            title={t('agentRules.title')}
            description={t('agentRulesSheet.description')}
            hasCloseButton
            scrollable
        >
            <View className="pb-6">{content}</View>
        </BottomSheet>
    );
}

interface RuleRowProps {
    rule: AgentRule;
    isLast: boolean;
}

/** 어떤 거래(target) + 적용할 답(answer) + 지우기. 지우기 전에 한 번 더 묻는다. */
function RuleRow({ rule, isLast }: RuleRowProps) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');
    const { mutate: deleteRule, isPending } = useDeleteAgentRuleMutation();

    const handleDelete = () => {
        showDialog({
            title: t('agentRulesSheet.deleteConfirm.title'),
            message: t('agentRulesSheet.deleteConfirm.message'),
            variant: 'danger',
            buttons: [
                { text: tCommon('action.cancel'), role: 'cancel' },
                {
                    text: t('agentRulesSheet.deleteConfirm.confirm'),
                    onPress: () =>
                        deleteRule(rule.ruleId, {
                            onError: () => showDialog({ title: t('agentRulesSheet.deleteError') }),
                        }),
                },
            ],
        });
    };

    return (
        <View
            className={cn(
                'min-h-[60px] flex-row items-center gap-3 py-3',
                !isLast && 'border-b border-line-soft',
                isPending && 'opacity-40',
            )}
        >
            <View className="flex-1 gap-0.5">
                <AppText>{rule.target}</AppText>
                <AppText className="text-13 text-primary-700">{`→ ${rule.answer}`}</AppText>
            </View>
            {isPending ? (
                <ActivityIndicator size="small" color={colors.ink.sub} />
            ) : (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('agentRulesSheet.delete')} ${rule.target}`}
                    hitSlop={12}
                    onPress={handleDelete}
                    className="active:opacity-60"
                >
                    <Icon name="trash" size={18} color={colors.ink.sub} />
                </Pressable>
            )}
        </View>
    );
}
