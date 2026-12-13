import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import type { LinkedAccountResponse } from '@/features/connection/types/connection';
import { cn } from '@/lib/cn';
import { formatWon } from '@/lib/format';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { InstitutionLogo } from '@/shared/components/ui/InstitutionLogo';
import { colors } from '@/styles/tokens';

interface LinkedAccountsSheetProps {
    isOpen: boolean;
    onClose: () => void;
    /** 제목 아래 설명 (마이 화면 줄과 같은 "3곳  오늘 09:00에 새로 가져옴") */
    description: string;
    /** 아직 받지 못했으면 undefined */
    accounts: LinkedAccountResponse[] | undefined;
    isError: boolean;
    onRetry: () => void;
}

/**
 * 지금 연결된 계좌·카드 목록 (마이 화면 '연결된 계좌·카드' 줄을 누르면 열린다).
 * 시안이 없어 거래 목록 줄 모양(로고 · 이름 · 둘째 줄 회색 · 오른쪽 금액)을 따른다.
 */
export function LinkedAccountsSheet({
    isOpen,
    onClose,
    description,
    accounts,
    isError,
    onRetry,
}: LinkedAccountsSheetProps) {
    const { t } = useTranslation('mypage');
    const { t: tCommon } = useTranslation('common');

    const banks = accounts?.filter(({ type }) => type === 'BANK') ?? [];
    const cards = accounts?.filter(({ type }) => type === 'CARD') ?? [];

    const content = (() => {
        if (accounts) {
            if (accounts.length === 0) {
                return (
                    <AppText className="py-8 text-center text-13 text-ink-sub">
                        {t('linkedAccountsSheet.empty')}
                    </AppText>
                );
            }
            return (
                <>
                    <AccountGroup title={t('linkedAccountsSheet.banks')} accounts={banks} />
                    <AccountGroup title={t('linkedAccountsSheet.cards')} accounts={cards} />
                </>
            );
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
            title={t('linkedAccounts.title')}
            description={description}
            hasCloseButton
            scrollable
        >
            <View className="pb-6">{content}</View>
        </BottomSheet>
    );
}

interface AccountGroupProps {
    title: string;
    accounts: LinkedAccountResponse[];
}

/** 계좌 · 카드 묶음. 비어 있으면 그리지 않는다. */
function AccountGroup({ title, accounts }: AccountGroupProps) {
    if (accounts.length === 0) {
        return null;
    }
    return (
        <View className="mb-2">
            <AppText
                accessibilityRole="header"
                className="mb-1 mt-2 font-semibold text-13 text-ink-sub"
            >
                {`${title} ${accounts.length}`}
            </AppText>
            {accounts.map((account, index) => (
                <AccountRow
                    key={account.linkedAccountId}
                    account={account}
                    isLast={index === accounts.length - 1}
                />
            ))}
        </View>
    );
}

interface AccountRowProps {
    account: LinkedAccountResponse;
    isLast: boolean;
}

/** 로고 · 기관 이름 · 계좌(카드) 이름과 끝 4자리 · 잔액(계좌만) */
function AccountRow({ account, isLast }: AccountRowProps) {
    const { institutionCode, institutionName, accountName, accountNumberLast4, balance } = account;
    const detail = [accountName, accountNumberLast4 && `····${accountNumberLast4}`]
        .filter(Boolean)
        .join('  ');

    return (
        <View
            className={cn(
                'min-h-[64px] flex-row items-center gap-3 py-3',
                !isLast && 'border-b border-line-soft',
            )}
        >
            <InstitutionLogo code={institutionCode} />
            <View className="flex-1 gap-0.5">
                <AppText numberOfLines={1} className="font-semibold text-15">
                    {institutionName}
                </AppText>
                {detail !== '' && (
                    <AppText numberOfLines={1} className="text-12 text-ink-sub">
                        {detail}
                    </AppText>
                )}
            </View>
            {balance !== null && (
                <AppText className="font-semibold text-15">{formatWon(balance)}</AppText>
            )}
        </View>
    );
}
