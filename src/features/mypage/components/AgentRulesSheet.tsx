import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import type { AgentRule } from '@/features/mypage/types/mypage';
import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { colors } from '@/styles/tokens';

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
 * 시안이 없어 마이 화면 설정 줄처럼 구분선으로 나눈 문장 목록으로 그린다.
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
                <View
                    key={rule.ruleId}
                    className={cn(
                        'min-h-[52px] justify-center py-3',
                        index < rules.length - 1 && 'border-b border-line-soft',
                    )}
                >
                    <AppText>{rule.text}</AppText>
                </View>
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
