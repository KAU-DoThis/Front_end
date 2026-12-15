import { request } from '@/lib/apiClient';
import { todayInKorea } from '@/lib/date';
import i18n from '@/lib/i18n';
import { USE_MOCK } from '@/lib/mock';
import { queryClient } from '@/lib/queryClient';
import { ApiError } from '@/shared/types/api';
import type { SpendingAnalysisResponse } from '@/shared/types/spendingAnalysisResponse';

import { getBlockHome, getWaitingFunds } from '@/features/block/api/blockApi';
import { blockKeys } from '@/features/block/api/blockKeys';
import type {
    ExcludedSpending,
    SavingGoalCreateBody,
    SavingGoalCreateRequest,
    SavingGoalDraft,
    SavingGoalListResponse,
    SavingOverview,
    SavingSuggestion,
    SavingSuggestionList,
    SavingSuggestionListResponse,
} from '@/features/goal/types/saving';

import {
    changeSuggestionStatusMock,
    createSavingGoalMock,
    getSavingGoalDraftMock,
    getSavingOverviewMock,
    getSavingSuggestionsMock,
    includeExcludedSpendingMock,
} from './savingMock';
import {
    toActiveSavingGoals,
    toConfirmedSaving,
    toSavingGoalDraft,
    toSavingGoalDraftFromSuggestion,
} from './savingMapper';
import { savingKeys } from './savingKeys';

const MOCK_DELAY_MS = 300;

/** 로딩 상태도 확인할 수 있게 약간 지연한다. */
function mockResponse<T>(create: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                resolve(create());
            } catch (error) {
                reject(error);
            }
        }, MOCK_DELAY_MS);
    });
}

/**
 * [관심 없음]으로 뺀 후보. 서버 목록은 PENDING 후보만 줘서 앱이 들고 있다가 '후보에서 뺀 지출'에 보여준다.
 * shortcut: 앱을 다시 켜면 사라진다. 서버가 DISMISSED 후보를 목록에 주면 그 값으로 바꾼다.
 */
const dismissedSuggestions = new Map<number, SavingSuggestion>();

const toDismissedRow = (suggestion: SavingSuggestion): ExcludedSpending => ({
    label: suggestion.category.name,
    amount: suggestion.baseAmount,
    reason: i18n.t('common:saving.dismissedReason'),
    transactionIds: [],
    suggestionId: suggestion.suggestionId,
});

/** 줄일 수 있는 지출(절약 후보)과 후보에서 뺀 지출 (거래로 뺀 것 + 관심 없음으로 뺀 후보) */
export const getSavingSuggestions = async (): Promise<SavingSuggestionList> => {
    const response: SavingSuggestionListResponse = USE_MOCK
        ? await mockResponse(getSavingSuggestionsMock)
        : await request<SavingSuggestionListResponse>({
              method: 'GET',
              url: '/savings/suggestions',
          });
    const dismissed = [...dismissedSuggestions.values()].filter(
        ({ suggestionId }) =>
            !response.suggestions.some((item) => item.suggestionId === suggestionId),
    );
    return {
        suggestions: response.suggestions,
        excluded: [
            ...dismissed.map(toDismissedRow),
            ...response.excluded.map((item) => ({ ...item, suggestionId: null })),
        ],
    };
};

const fetchSavingSuggestions = () =>
    queryClient.fetchQuery({ queryKey: savingKeys.suggestions(), queryFn: getSavingSuggestions });

/**
 * 절약 화면 요약. 서버에 GET /savings/overview가 없어 묶어서 만든다.
 * 진행 중인 목표: GET /saving-goals · 확정 절약분: GET /waiting-funds의 SAVING · 후보 개수·합계: 후보 목록
 */
export const getSavingOverview = async (): Promise<SavingOverview> => {
    if (USE_MOCK) {
        return mockResponse(getSavingOverviewMock);
    }
    const [{ savingGoals }, { waitingFunds }, { suggestions }] = await Promise.all([
        request<SavingGoalListResponse>({ method: 'GET', url: '/saving-goals' }),
        getWaitingFunds(),
        fetchSavingSuggestions(),
    ]);
    return {
        confirmed: toConfirmedSaving(
            waitingFunds,
            savingGoals,
            i18n.t('common:saving.confirmedText'),
        ),
        activeGoals: toActiveSavingGoals(savingGoals, todayInKorea()),
        suggestionCount: suggestions.length,
        suggestionTotal: suggestions.reduce((sum, { expectedSaving }) => sum + expectedSaving, 0),
    };
};

/** 절약 후보 관심 없음. 뺀 후보는 '후보에서 뺀 지출'로 옮겨 보여준다. */
export const dismissSavingSuggestion = async (suggestionId: number): Promise<null> => {
    const suggestion = queryClient
        .getQueryData<SavingSuggestionList>(savingKeys.suggestions())
        ?.suggestions.find((item) => item.suggestionId === suggestionId);
    if (USE_MOCK) {
        await mockResponse(() => changeSuggestionStatusMock(suggestionId, 'DISMISSED'));
    } else {
        await request<unknown>({
            method: 'PATCH',
            url: `/savings/suggestions/${suggestionId}`,
            data: { status: 'DISMISSED' },
        });
    }
    if (suggestion) {
        dismissedSuggestions.set(suggestionId, suggestion);
    }
    return null;
};

/**
 * 후보에서 뺀 지출 다시 포함.
 * - 관심 없음으로 뺀 후보: 후보를 PENDING으로 되돌린다.
 * - 야근·업무로 답해 뺀 거래: 묶인 거래마다 절약 제외를 푼다. (body 없음)
 */
export const includeExcludedSpending = async (item: ExcludedSpending): Promise<null> => {
    const { suggestionId } = item;
    if (suggestionId !== null) {
        if (USE_MOCK) {
            await mockResponse(() => changeSuggestionStatusMock(suggestionId, 'PENDING'));
        } else {
            await request<unknown>({
                method: 'PATCH',
                url: `/savings/suggestions/${suggestionId}`,
                data: { status: 'PENDING' },
            });
        }
        dismissedSuggestions.delete(suggestionId);
        return null;
    }
    if (USE_MOCK) {
        await mockResponse(() => includeExcludedSpendingMock(item.transactionIds));
        return null;
    }
    await Promise.all(
        item.transactionIds.map((transactionId) =>
            request<unknown>({
                method: 'PATCH',
                url: `/transactions/${transactionId}/saving-exclusion`,
            }),
        ),
    );
    return null;
};

/** yyyy-MM-dd → 지난달 yyyy-MM */
const previousMonth = (date: string) => {
    const [year, month] = date.split('-').map(Number);
    return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
};

/**
 * 절약 목표 설정 시트(12) 초기값. 서버에 GET /saving-goals/draft가 없어 묶어서 만든다.
 * 후보(GET /savings/suggestions) + 지난달 카테고리 지출(GET /analysis/spending) + 목표형 블록(GET /home)
 */
export const getSavingGoalDraft = async (suggestionId: number): Promise<SavingGoalDraft> => {
    if (USE_MOCK) {
        return toSavingGoalDraft(await mockResponse(() => getSavingGoalDraftMock(suggestionId)));
    }
    const today = todayInKorea();
    const [{ suggestions }, analysis, home] = await Promise.all([
        fetchSavingSuggestions(),
        request<SpendingAnalysisResponse>({
            method: 'GET',
            url: '/analysis/spending',
            params: { month: previousMonth(today) },
        }),
        queryClient.fetchQuery({ queryKey: blockKeys.home(), queryFn: getBlockHome }),
    ]);
    const suggestion = suggestions.find((item) => item.suggestionId === suggestionId);
    if (!suggestion) {
        throw new ApiError('SAVING_SUGGESTION_NOT_FOUND', '절약 후보를 찾지 못했어요', 404);
    }
    const lastMonth = analysis.categories.find(
        ({ categoryId }) => categoryId === suggestion.category.categoryId,
    );
    return toSavingGoalDraftFromSuggestion({
        suggestion,
        lastMonth: { amount: lastMonth?.amount ?? 0, count: lastMonth?.count ?? 0 },
        goalBlocks: home.blocks,
        today,
        countLabel: (count) => i18n.t('common:saving.countLabel', { count }),
    });
};

/** 절약 목표 시작하기 (POST /saving-goals). 목표는 금액으로 보낸다. */
export const createSavingGoal = async (body: SavingGoalCreateRequest): Promise<null> => {
    if (USE_MOCK) {
        return mockResponse(() => {
            createSavingGoalMock(body);
            return null;
        });
    }
    const data: SavingGoalCreateBody = {
        categoryId: body.categoryId,
        targetAmount: body.limit,
        startDate: body.startDate,
        endDate: body.endDate,
        linkedBlockId: body.targetBlockId,
        suggestionId: body.suggestionId,
    };
    await request<unknown>({ method: 'POST', url: '/saving-goals', data });
    return null;
};
