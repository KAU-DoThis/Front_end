import type { BlockColor } from '@/shared/components/ui/BlockBeaker';

import type { PendingMoney } from '@/features/block/types/blockHome';
import type {
    ActiveSavingGoals,
    ConfirmedSaving,
    SavingGoalBlockSourceResponse,
    SavingGoalDraft,
    SavingGoalDraftMock,
    SavingGoalDraftResponse,
    SavingGoalResponse,
} from '@/features/goal/types/saving';

/** 목업 초기값 → 화면 모양. 블록 색(대문자)을 비커 색(소문자)으로 바꾼다. */
export function toSavingGoalDraft(response: SavingGoalDraftMock): SavingGoalDraft {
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

/**
 * GET /saving-goals/draft 응답 + 목표형 블록(GET /blocks) → 절약 목표 설정 시트 초기값.
 * 제안(targetCount·targetAmount)이 없으면 금액을 직접 정하게 비워 둔다.
 */
export function toSavingGoalDraftFromResponse({
    response,
    suggestionId,
    action,
    blocks,
    countLabel,
}: {
    response: SavingGoalDraftResponse;
    /** 시트를 연 후보 */
    suggestionId: number;
    /** 후보의 줄이기 문구. 후보 목록에 없으면 null */
    action: string | null;
    blocks: SavingGoalBlockSourceResponse[];
    countLabel: (count: number) => string;
}): SavingGoalDraft {
    const hasRecommendation = response.targetCount !== null && response.targetAmount !== null;
    return {
        suggestionId: response.suggestionId ?? suggestionId,
        categoryId: response.categoryId,
        category: response.categoryName,
        action,
        baseAmount: response.lastMonthAmount,
        recommendedLimit: hasRecommendation ? response.targetAmount : null,
        recommendedCount: hasRecommendation ? response.targetCount : null,
        recommendedSaving: hasRecommendation ? response.expectedSaving : null,
        recommendedLabel:
            hasRecommendation && response.targetCount !== null
                ? countLabel(response.targetCount)
                : null,
        startDate: response.startDate,
        endDate: response.endDate,
        periodMonths: 1,
        recommendedBlockId: null,
        targetBlocks: blocks
            .filter(({ type }) => type === 'GOAL')
            .map((block) => ({
                blockId: block.blockId,
                name: block.name,
                color: block.color.toLowerCase() as BlockColor,
                status: block.status,
                fillRate: block.fillRate ?? 0,
                statusLabel: block.statusSubLabel,
            })),
    };
}
