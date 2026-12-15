import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';

import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

import { QuickInputSheet } from '@/features/transaction/components/QuickInputSheet';
import { SpendingAnalysisContent } from '@/features/transaction/components/SpendingAnalysisContent';
import { TransactionListContent } from '@/features/transaction/components/TransactionListContent';
import { TransactionTabs } from '@/features/transaction/components/TransactionTabs';
import { useTransactionFilterStore } from '@/features/transaction/stores/transactionFilterStore';

/** 주소 값(문자열)을 숫자 id로 바꾼다. 없거나(빈 값 포함) 숫자가 아니면 null */
const toId = (value: string | undefined) => {
    const id = Number(value);
    return value && Number.isInteger(id) ? id : null;
};

/** 숫자 id를 주소 값으로 바꾼다. 필터를 풀면 빈 값으로 둔다. */
const toParam = (id: number | null) => (id === null ? '' : String(id));

interface TransactionsHeaderProps {
    onPressQuickInput: () => void;
}

/** 내역 탭 머리: 제목 + 검색 + 빠른 입력 */
function TransactionsHeader({ onPressQuickInput }: TransactionsHeaderProps) {
    return (
        <View className="flex-row items-center px-5 pt-[21px]">
            <AppText className="flex-1 font-bold text-24">내역</AppText>
            {/* TODO: 거래 검색 화면이 생기면 연결한다. */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="거래 검색"
                disabled
                hitSlop={11}
            >
                <Icon name="search" size={22} />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                onPress={onPressQuickInput}
                className="ml-[15px] h-[34px] flex-row items-center gap-1 rounded-16 border border-primary-100 bg-surface-neutral px-3 active:bg-surface-chip"
            >
                <Icon name="plus" size={14} color={colors.primary[700]} strokeWidth={1.4} />
                <AppText className="font-semibold text-13 text-primary-700">빠른 입력</AppText>
            </Pressable>
        </View>
    );
}

/**
 * 09 내역 · 11 소비 분석 (하단 탭 '내역')
 * 주소 값으로 필터를 받는다. 홈 계좌 카드 → accountId(09-2), 블록 상세 → blockId
 * 절약 탭 '소비 분석' → tab=ANALYSIS, 알림함 맥락 질문 알림 → questionId(09-1 시트)
 */
export function TransactionsScreen() {
    const {
        accountId,
        blockId,
        tab: tabParam,
        questionId: questionParam,
        returnBlockId,
    } = useLocalSearchParams<{
        accountId?: string;
        blockId?: string;
        tab?: string;
        questionId?: string;
        /** 블록 상세 [거래 전체 보기]로 왔을 때 그 블록. 뒤로 가기로 돌아갈 곳이다. */
        returnBlockId?: string;
    }>();
    const requestedQuestionId = toId(questionParam);
    const [isQuickInputOpen, setIsQuickInputOpen] = useState(false);
    const tab = useTransactionFilterStore((state) => state.tab);
    const params = useTransactionFilterStore((state) => state.params);
    const setTab = useTransactionFilterStore((state) => state.setTab);
    const setMonth = useTransactionFilterStore((state) => state.setMonth);
    const setStatus = useTransactionFilterStore((state) => state.setStatus);
    const setBlockId = useTransactionFilterStore((state) => state.setBlockId);
    const setAccountId = useTransactionFilterStore((state) => state.setAccountId);
    const applyRouteFilter = useTransactionFilterStore((state) => state.applyRouteFilter);
    const resetFilter = useTransactionFilterStore((state) => state.reset);

    // 탭으로 오면 블록 상세가 스택에서 빠져서, Android 뒤로 가기가 홈으로 간다.
    // [거래 전체 보기]로 왔으면 뒤로 가기로 그 블록 상세를 다시 연다. (한 번 쓰면 비운다)
    const returnBlock = toId(returnBlockId);
    useFocusEffect(
        useCallback(() => {
            if (returnBlock === null) return;
            const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
                router.setParams({ returnBlockId: '' });
                router.push({
                    pathname: '/block/[blockId]',
                    params: { blockId: String(returnBlock) },
                });
                return true;
            });
            return () => subscription.remove();
        }, [returnBlock]),
    );

    // 화면이 사라지면(로그아웃 등) 고른 조건을 비운다.
    useEffect(() => resetFilter, [resetFilter]);

    // 다른 화면에서 블록·계좌를 들고 들어오면 그 조건으로 거래 목록을 보여준다.
    // 화면 안에서 고른 조건도 주소 값에 맞춰 두므로, 지금 조건과 같으면 화면 안에서 바꾼 것이라 건너뛴다.
    // (예: 계좌를 '전체'로 풀었다가 홈에서 같은 계좌로 다시 들어와도 다시 걸린다)
    useEffect(() => {
        const route = { accountId: toId(accountId), blockId: toId(blockId) };
        const current = useTransactionFilterStore.getState().params;
        if (route.accountId === current.accountId && route.blockId === current.blockId) return;
        applyRouteFilter(route);
    }, [accountId, blockId, applyRouteFilter]);

    // 다른 화면에서 소비 분석으로 바로 열 때. 한 번 반영하면 비워서, 다음에 같은 값으로 와도 다시 열린다.
    useEffect(() => {
        if (tabParam !== 'ANALYSIS') return;
        setTab('ANALYSIS');
        router.setParams({ tab: '' });
    }, [tabParam, setTab]);

    // 알림함에서 질문을 열러 오면 목록 탭 · 이번 달(month null)로 바꾸고 계좌·블록·상태 필터도 푼다.
    // 들어올 때 한 번만 바꾼다. (질문을 못 열어 주소 값이 남아도 사용자가 고른 달을 되돌리지 않게)
    // 시트는 이번 달로 바꾼 뒤 연다.
    const isQuestionMonth = params.month === null;
    useEffect(() => {
        if (requestedQuestionId === null) return;
        setTab('LIST');
        applyRouteFilter({ blockId: null, accountId: null });
        setMonth(null);
        router.setParams({ blockId: '', accountId: '' });
    }, [requestedQuestionId, setTab, applyRouteFilter, setMonth]);

    const handleChangeBlock = (id: number | null) => {
        setBlockId(id);
        router.setParams({ blockId: toParam(id) });
    };

    const handleChangeAccount = (id: number | null) => {
        setAccountId(id);
        router.setParams({ accountId: toParam(id) });
    };

    return (
        <Screen edges={['top']}>
            <TransactionsHeader onPressQuickInput={() => setIsQuickInputOpen(true)} />
            <View className="mt-[17px] px-5">
                <TransactionTabs value={tab} onChange={setTab} />
            </View>
            {tab === 'LIST' ? (
                <TransactionListContent
                    params={params}
                    onChangeMonth={setMonth}
                    onChangeStatus={setStatus}
                    onChangeBlock={handleChangeBlock}
                    onChangeAccount={handleChangeAccount}
                    // 이번 달로 바꾸기 전에 지난달 목록으로 판단해 요청을 지우지 않게 한다.
                    requestedQuestionId={isQuestionMonth ? requestedQuestionId : null}
                    onQuestionHandled={() => router.setParams({ questionId: '' })}
                />
            ) : (
                <SpendingAnalysisContent month={params.month} onChangeMonth={setMonth} />
            )}
            <QuickInputSheet isOpen={isQuickInputOpen} onClose={() => setIsQuickInputOpen(false)} />
        </Screen>
    );
}
