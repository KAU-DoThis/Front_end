// 월간 리포트 (08) 화면 모양. 서버 응답(MonthlyReportResponse)을 monthlyReportMapper로 바꿔 쓴다.
// 모든 숫자는 서버가 계산한다. (F-12 · F-14)

import type { ReportScoreKey } from './monthlyReportResponse';

export interface MonthlyReport {
    /** 리포트 달 (yyyy-MM) */
    month: string;
    /** 비교하는 달 (yyyy-MM) */
    previousMonth: string;
    /** 총 지출과 지난달 같은 기간 대비 */
    spent: {
        amount: number;
        /** 지난달과 비교할 수 없으면 null */
        previousAmount: number | null;
        diffAmount: number;
        /** 지난달이 0원이면 없음 */
        diffPercent?: number;
    };
    /** 금융관리 점수 (이용 기간이 짧거나 블록을 정하기 전이면 null) */
    score: {
        /** 0~100 */
        value: number;
        /** 지난달 대비 (지난달 점수가 없으면 null) */
        diff: number | null;
        /** 해당 없는 항목은 뺀다. */
        items: { code: ReportScoreKey; percent: number }[];
    } | null;
    /** 점수가 없을 때 서버가 주는 이유 (예: 이용한 지 15일이 안 돼서 …). 없으면 null */
    scoreNote: string | null;
    saving: {
        /** 이 달 확정된 절약액 */
        amount: number;
        /** 절약 탭에서 정한 절약 목표 금액 합 (목표가 없으면 null) */
        targetAmount: number | null;
    };
    /** 절약분을 블록에 나눈 결과 */
    allocation: {
        amount: number;
        /** 받은 블록 이름 (많이 받은 순) */
        blockNames: string[];
    };
    /** 날짜별 누적 지출 (1일부터 말일까지, 원) */
    dailySpending: {
        current: number[];
        /** 비교할 지난달 기록이 없으면 null */
        previous: number[] | null;
    };
    /** 주요 소비 변화 (서버가 고른 순서 그대로) */
    topChanges: {
        categoryName: string;
        previousAmount: number;
        currentAmount: number;
        diffAmount: number;
    }[];
    /** 에이전트의 한 달 정리 (문장 생성에 실패하면 null — 숫자만 보여준다) */
    agentComment: string | null;
}

export interface MonthlyReportPage {
    /** 보여주는 달 (yyyy-MM) */
    month: string;
    /** 넘길 수 있는 가장 최근 달 (이번 달) */
    latestMonth: string;
    /** 이번 달처럼 아직 집계 중인 달이면 true (리포트 대신 진행 중 화면을 보여준다) */
    inProgress: boolean;
    /** 진행 중이거나 리포트가 없는 달(가입 이전)이면 null */
    report: MonthlyReport | null;
}
