import type { BlockColor } from '@/shared/components/ui/BlockBeaker';

import type { HomeBlock } from '@/features/block/types/block';
import type { PendingMoney } from '@/features/block/types/blockHome';
import type {
    ActiveSavingGoals,
    ConfirmedSaving,
    SavingGoalDraft,
    SavingGoalDraftResponse,
    SavingGoalResponse,
    SavingSuggestion,
} from '@/features/goal/types/saving';

/** 절약 목표 설정 시트 초기값 응답 → 화면 모양. 서버 블록 색(대문자)을 비커 색(소문자)으로 바꾼다. */
export function toSavingGoalDraft(response: SavingGoalDraftResponse): SavingGoalDraft {
    return {
        ...response,
        targetBlocks: response.targetBlocks.map((block) => ({
            ...block,
            color: block.color.toLowerCase() as BlockColor,
        })),
    };
}

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtcDate = (date: string) => {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
};
const toDateString = (date: Date) => date.toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) =>
    Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / DAY_MS);

export const nextDay = (date: string) => toDateString(new Date(toUtcDate(date).getTime() + DAY_MS));

/** 서버 기본 기간(SavingGoalCalculator.defaultEndDate): 시작일부터 1개월 전날. 10/15 → 11/14, 1/31 → 2/27 */
export function defaultEndDate(startDate: string) {
    const start = toUtcDate(startDate);
    const year = start.getUTCFullYear();
    const month = start.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return toDateString(new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay) - 1)));
}

/**
 * 진행 중인 절약 목표(GET /saving-goals의 ACTIVE) → 절약 탭 목표 카드.
 * 서버는 쓴 돈까지만 주고 속도는 주지 않아서, 기간 중 지난 날 비율로 앱에서 계산한다.
 */
export function toActiveSavingGoals(
    goals: SavingGoalResponse[],
    today: string,
): ActiveSavingGoals | null {
    const active = goals.filter(({ status }) => status === 'ACTIVE');
    if (active.length === 0) {
        return null;
    }
    const progress = active.map((goal) => {
        const totalDays = daysBetween(goal.startDate, goal.endDate) + 1;
        const elapsedDays = Math.min(
            totalDays,
            Math.max(1, daysBetween(goal.startDate, today) + 1),
        );
        // 지금 속도로 기간 끝까지 쓴다고 본 지출
        const projectedSpent = Math.round((goal.spent * totalDays) / elapsedDays);
        const spentUntilTodayPlan = Math.floor((goal.targetAmount * elapsedDays) / totalDays);
        return {
            savingGoalId: goal.savingGoalId,
            category: goal.category.name,
            paceSaving: goal.baseAmount - projectedSpent,
            spent: goal.spent,
            limit: goal.targetAmount,
            spentUntilTodayPlan,
            baseAmount: goal.baseAmount,
            endDate: goal.endDate,
            onPlan: goal.spent <= spentUntilTodayPlan,
        };
    });
    const firstEndDate = active.map(({ endDate }) => endDate).sort()[0];
    return {
        // 서버는 기간이 끝난 다음 날 아침에 확정한다 (SavingGoalScheduler).
        confirmDate: nextDay(firstEndDate),
        expectedSaving: progress.reduce((sum, goal) => sum + goal.paceSaving, 0),
        limitSaving: active.reduce((sum, goal) => sum + goal.expectedSaving, 0),
        goals: progress,
    };
}

/**
 * 확정 절약분 배너. 남은 금액이 있는 절약분 나눌 돈(SAVING) 중 가장 최근 것.
 * 달은 그 나눌 돈을 만든 목표의 끝난 달이다. (서버 설명 'N월 절약 확정'과 같은 기준)
 */
export function toConfirmedSaving(
    funds: PendingMoney[],
    goals: SavingGoalResponse[],
    text: string,
): ConfirmedSaving | null {
    const fund = funds
        .filter(({ source }) => source === 'SAVING')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!fund) {
        return null;
    }
    const goal = goals.find(({ waitingFundId }) => waitingFundId === fund.waitingFundId);
    return {
        waitingFundId: fund.waitingFundId,
        month: (goal?.endDate ?? fund.createdAt).slice(0, 7),
        amount: fund.amount,
        text,
    };
}

/** 지난달 카테고리 지출 (GET /analysis/spending?month=지난달의 categories 한 줄) */
interface LastMonthSpent {
    amount: number;
    count: number;
}

/** 횟수로 줄이자고 하려면 지난달에 이만큼은 써야 한다. (SavingGoalProposalService와 같은 값) */
const MIN_COUNT_FOR_COUNT_TARGET = 2;

/**
 * 절약 목표 설정 시트 초기값. 서버에 GET /saving-goals/draft가 없어 앱에서 만든다.
 * 기준·제안은 서버 초불이 제안(SavingGoalProposalService)과 같다: 기준은 지난달 지출,
 * 지난달 2회 이상이면 횟수를 2/3(내림)로 줄인 금액, 아니면 기준 - 후보 예상 절약액.
 */
export function toSavingGoalDraftFromSuggestion({
    suggestion,
    lastMonth,
    goalBlocks,
    today,
    countLabel,
}: {
    suggestion: SavingSuggestion;
    lastMonth: LastMonthSpent;
    goalBlocks: HomeBlock[];
    today: string;
    countLabel: (count: number) => string;
}): SavingGoalDraft {
    const { amount: baseAmount, count: baseCount } = lastMonth;
    const targetCount =
        baseCount >= MIN_COUNT_FOR_COUNT_TARGET ? Math.floor((baseCount * 2) / 3) : null;
    const recommendedLimit =
        targetCount !== null
            ? Math.floor((baseAmount * targetCount) / baseCount)
            : Math.max(0, baseAmount - suggestion.expectedSaving);
    return {
        suggestionId: suggestion.suggestionId,
        categoryId: suggestion.category.categoryId,
        category: suggestion.category.name,
        action: suggestion.action,
        baseAmount,
        recommendedLimit,
        recommendedLabel: targetCount !== null ? countLabel(targetCount) : null,
        startDate: today,
        endDate: defaultEndDate(today),
        periodMonths: 1,
        recommendedBlockId: null,
        targetBlocks: goalBlocks
            .filter(({ type }) => type === 'GOAL')
            .map((block) => ({
                blockId: block.blockId,
                name: block.name,
                color: block.color,
                status: block.status,
                fillRate: block.fillRate,
                statusLabel: null,
            })),
    };
}
