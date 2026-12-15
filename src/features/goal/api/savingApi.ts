import { request } from '@/lib/apiClient';
import { todayInKorea } from '@/lib/date';
import i18n from '@/lib/i18n';
import { USE_MOCK } from '@/lib/mock';
import { queryClient } from '@/lib/queryClient';

import { getWaitingFunds } from '@/features/block/api/blockApi';
import type {
    ExcludedSpending,
    SavingGoalCreateBody,
    SavingGoalBlockSourceResponse,
    SavingGoalCreateRequest,
    SavingGoalDraft,
    SavingGoalDraftResponse,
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
    toSavingGoalDraftFromResponse,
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

const toDismissedRow = (suggestion: SavingSuggestion): ExcludedSpending => ({
    label: suggestion.category.name,
    amount: suggestion.baseAmount,
    reason: i18n.t('common:saving.dismissedReason'),
    transactionIds: [],
    suggestionId: suggestion.suggestionId,
});

/**
 * 줄일 수 있는 지출(절약 후보)과 후보에서 뺀 지출.
 * 서버는 PENDING 뒤에 관심 없음(DISMISSED) 후보를 붙여 준다. 관심 없음 후보는 '후보에서 뺀 지출'로 옮긴다.
 */
export const getSavingSuggestions = async (): Promise<SavingSuggestionList> => {
    const response: SavingSuggestionListResponse = USE_MOCK
        ? await mockResponse(getSavingSuggestionsMock)
        : await request<SavingSuggestionListResponse>({
              method: 'GET',
              url: '/savings/suggestions',
          });
    return {
        suggestions: response.suggestions.filter(({ status }) => status === 'PENDING'),
        excluded: [
            ...response.suggestions
                .filter(({ status }) => status === 'DISMISSED')
                .map(toDismissedRow),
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

/** 절약 후보 관심 없음. 다시 받으면 서버가 DISMISSED로 내려 줘서 '후보에서 뺀 지출'로 옮겨진다. */
export const dismissSavingSuggestion = async (suggestionId: number): Promise<null> => {
    if (USE_MOCK) {
        await mockResponse(() => changeSuggestionStatusMock(suggestionId, 'DISMISSED'));
    } else {
        await request<unknown>({
            method: 'PATCH',
            url: `/savings/suggestions/${suggestionId}`,
            data: { status: 'DISMISSED' },
        });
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

/**
 * 절약 목표 설정 시트(12) 초기값. GET /saving-goals/draft + 연결할 목표형 블록(GET /blocks)
 * 진행 중인 목표가 있는 카테고리면 409 SAVING_GOAL_DUPLICATE_CATEGORY
 */
export const getSavingGoalDraft = async (suggestionId: number): Promise<SavingGoalDraft> => {
    if (USE_MOCK) {
        return toSavingGoalDraft(await mockResponse(() => getSavingGoalDraftMock(suggestionId)));
    }
    const [response, { blocks }] = await Promise.all([
        request<SavingGoalDraftResponse>({
            method: 'GET',
            url: '/saving-goals/draft',
            params: { suggestionId },
        }),
        request<{ blocks: SavingGoalBlockSourceResponse[] }>({ method: 'GET', url: '/blocks' }),
    ]);
    // 줄이기 문구는 draft에 없어서, 받아 둔 후보 목록에 있으면 쓴다.
    const action =
        queryClient
            .getQueryData<SavingSuggestionList>(savingKeys.suggestions())
            ?.suggestions.find((item) => item.suggestionId === suggestionId)?.action ?? null;
    return toSavingGoalDraftFromResponse({
        response,
        suggestionId,
        action,
        blocks,
        countLabel: (count) => i18n.t('common:saving.countLabel', { count }),
    });
};

/** 절약 목표 시작하기 (POST /saving-goals). 목표는 제안 횟수나 정한 금액으로 보낸다. */
export const createSavingGoal = async (body: SavingGoalCreateRequest): Promise<null> => {
    if (USE_MOCK) {
        return mockResponse(() => {
            createSavingGoalMock(body);
            return null;
        });
    }
    // 제안 횟수 그대로면 횟수로 보내 서버가 금액을 계산하게 한다. (초불이 제안과 같은 금액)
    const data: SavingGoalCreateBody = {
        categoryId: body.categoryId,
        ...(body.targetCount !== null
            ? { targetCount: body.targetCount }
            : { targetAmount: body.limit }),
        startDate: body.startDate,
        endDate: body.endDate,
        linkedBlockId: body.targetBlockId,
        suggestionId: body.suggestionId,
    };
    await request<unknown>({ method: 'POST', url: '/saving-goals', data });
    return null;
};
