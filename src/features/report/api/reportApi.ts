import { todayInKorea } from '@/lib/date';
import { USE_MOCK } from '@/lib/mock';
import type { MonthlyReportPage } from '@/features/report/types/monthlyReport';

import { getMonthlyReportMock } from './monthlyReportMock';

/** 목업 응답 지연 (로딩 상태 확인용) */
const MOCK_DELAY_MS = 300;

/** 지난달 (yyyy-MM, 한국 날짜 기준) — 이번 달 리포트는 아직 없다. */
const lastMonthInKorea = () => {
    const [year, month] = todayInKorea().split('-').map(Number);
    return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
};

/**
 * 월간 리포트 (08). month(yyyy-MM)가 null이면 가장 최근 리포트. 목업 모드에서는 목업을 쓴다.
 * TODO: 월간 집계 API가 나오면 서버 모드의 빈 응답 대신 아래 요청으로 바꾼다. (응답이 화면 모양과 다르면 매퍼를 추가)
 * request<MonthlyReportPage>({ method: 'GET', url: '/reports/monthly', params: month ? { month } : undefined })
 */
export const getMonthlyReport = async (month: string | null): Promise<MonthlyReportPage> => {
    if (!USE_MOCK) {
        // API가 없는 동안은 시안 숫자가 실제 값과 섞이지 않도록 빈 상태로 둔다.
        const latestMonth = lastMonthInKorea();
        return { month: month ?? latestMonth, latestMonth, report: null };
    }
    return new Promise((resolve) => {
        // 목업 값이 바뀌어도 TanStack Query가 알아채도록 매번 복사해서 준다.
        setTimeout(
            () =>
                resolve(
                    JSON.parse(JSON.stringify(getMonthlyReportMock(month))) as MonthlyReportPage,
                ),
            MOCK_DELAY_MS,
        );
    });
};
