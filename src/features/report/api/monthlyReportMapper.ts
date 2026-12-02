import type { MonthlyReport, MonthlyReportPage } from '@/features/report/types/monthlyReport';
import type { MonthlyReportResponse } from '@/features/report/types/monthlyReportResponse';

/** yyyy-MM에서 달을 더하거나 뺀다. */
function shiftMonth(month: string, diff: number) {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(Date.UTC(year, monthNumber - 1 + diff, 1)).toISOString().slice(0, 7);
}

const notNull = (value: number | null): value is number => value !== null;

function toReport(response: MonthlyReportResponse): MonthlyReport {
    const { score, spending, saving } = response;
    const previous = spending.daily.map((point) => point.previousCumulative).filter(notNull);

    return {
        month: response.month,
        previousMonth: shiftMonth(response.month, -1),
        spent: {
            amount: spending.total,
            // 지난달이 0원이면 서버가 변화율을 주지 않는다. 그때는 비교 선·증감 배지를 띄우지 않는다.
            previousAmount: spending.changeRate === null ? null : spending.previousTotal,
            diffAmount: spending.changeAmount,
            diffPercent: spending.changeRate ?? undefined,
        },
        score:
            score.total === null
                ? null
                : {
                      value: score.total,
                      diff: score.change,
                      items: score.items.flatMap((item) =>
                          item.rate === null ? [] : [{ code: item.key, percent: item.rate }],
                      ),
                  },
        saving: {
            amount: saving.confirmed,
            targetAmount: saving.expected > 0 ? saving.expected : null,
        },
        allocation: {
            amount: saving.allocated,
            blockNames: [...saving.allocatedBlocks]
                .sort((a, b) => b.amount - a.amount)
                .map((block) => block.name),
        },
        dailySpending: {
            current: spending.daily.map((point) => point.cumulative).filter(notNull),
            previous: previous.length > 0 ? previous : null,
        },
        topChanges: response.categoryChanges.map((change) => ({
            categoryName: change.name,
            previousAmount: change.previous,
            currentAmount: change.current,
            diffAmount: change.change,
        })),
        agentComment: response.comment?.text ?? null,
    };
}

/**
 * 서버 리포트를 화면 모양으로 바꾼다. 이번 달(inProgress)은 리포트 대신 진행 중 화면을 보여준다.
 * currentMonth: 오늘이 속한 달 (yyyy-MM, 한국 날짜 기준) — 여기까지 넘길 수 있다.
 * shortcut: 가입 이전 달도 지금은 서버가 0원 리포트를 준다. 백엔드가 '리포트 없음'을 알려 주면 report를 null로 둔다.
 */
export function toMonthlyReportPage(
    response: MonthlyReportResponse,
    currentMonth: string,
): MonthlyReportPage {
    return {
        month: response.month,
        latestMonth: currentMonth,
        inProgress: response.inProgress,
        report: response.inProgress ? null : toReport(response),
    };
}
