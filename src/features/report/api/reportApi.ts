import { request } from '@/lib/apiClient';
import { todayInKorea } from '@/lib/date';
import { USE_MOCK } from '@/lib/mock';
import type { MonthlyReportPage } from '@/features/report/types/monthlyReport';
import type { MonthlyReportResponse } from '@/features/report/types/monthlyReportResponse';

import { toMonthlyReportPage } from './monthlyReportMapper';
import { getMonthlyReportMock, MOCK_CURRENT_MONTH } from './monthlyReportMock';

/** 목업 응답 지연 (로딩 상태 확인용) */
const MOCK_DELAY_MS = 300;

/** 월간 리포트 (08). month(yyyy-MM)가 null이면 지난달. 목업 모드에서는 목업을 쓴다. */
export const getMonthlyReport = async (month: string | null): Promise<MonthlyReportPage> => {
    if (USE_MOCK) {
        return new Promise((resolve) => {
            // 목업 값이 바뀌어도 TanStack Query가 알아채도록 매번 복사해서 준다.
            setTimeout(() => {
                const response = JSON.parse(
                    JSON.stringify(getMonthlyReportMock(month)),
                ) as MonthlyReportResponse;
                resolve(toMonthlyReportPage(response, MOCK_CURRENT_MONTH, month));
            }, MOCK_DELAY_MS);
        });
    }
    // 가입 전 달이고 지출이 없으면 result가 null이다.
    const response = await request<MonthlyReportResponse | null>({
        method: 'GET',
        url: '/reports/monthly',
        params: month ? { month } : undefined,
    });
    return toMonthlyReportPage(response, todayInKorea().slice(0, 7), month);
};
