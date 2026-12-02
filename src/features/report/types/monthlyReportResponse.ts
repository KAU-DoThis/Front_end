// GET /reports/monthly?month=yyyy-MM 응답 (백엔드 MonthlyReportResponse). 화면에서는 monthlyReportMapper로 바꿔 쓴다.

/** FIXED 고정지출 확보 · PACE 생활비 페이스 · SAVING 절약 실천 · GOAL 목표 달성률 */
export type ReportScoreKey = 'FIXED' | 'PACE' | 'SAVING' | 'GOAL';

export interface MonthlyReportResponse {
    /** yyyy-MM */
    month: string;
    /** 집계한 기간 (yyyy-MM-dd). 이번 달이면 오늘까지 */
    period: { from: string; to: string };
    /** 이번 달 리포트(아직 진행 중)인지 */
    inProgress: boolean;
    score: {
        /** 0~100. 점수를 낼 수 없으면 null (note에 이유) */
        total: number | null;
        previousTotal: number | null;
        /** 지난달 대비. 둘 중 하나라도 없으면 null */
        change: number | null;
        note: string | null;
        items: {
            key: ReportScoreKey;
            label: string;
            weight: number;
            /** 달성률(%). 해당 없으면 null */
            rate: number | null;
        }[];
    };
    spending: {
        total: number;
        /** 지난달 같은 기간 */
        previousTotal: number;
        changeAmount: number;
        /** 지난달 대비 %. 지난달이 0원이면 null */
        changeRate: number | null;
        /** 그 달에 없는 날이나 아직 안 온 날은 null */
        daily: { day: number; cumulative: number | null; previousCumulative: number | null }[];
    };
    saving: {
        /** 확정 절약액 합 */
        confirmed: number;
        /** 예상 절약액 합 (화면의 '목표') */
        expected: number;
        allocated: number;
        allocatedBlocks: { blockId: number; name: string; amount: number }[];
    };
    /** 지난달 대비 차이가 큰 순서로 최대 3개 */
    categoryChanges: {
        categoryId: number | null;
        name: string;
        previous: number;
        current: number;
        change: number;
    }[];
    comment: { text: string; source: 'TEMPLATE' | 'AI' } | null;
}
