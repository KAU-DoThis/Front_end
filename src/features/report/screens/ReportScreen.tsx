import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Screen } from '@/shared/components/layout/Screen';
import { ScreenState } from '@/shared/components/ui/ScreenState';

import { useMonthlyReportQuery } from '@/features/report/api/useMonthlyReportQuery';
import { AgentSummaryCard } from '@/features/report/components/AgentSummaryCard';
import { CategoryChangeCard } from '@/features/report/components/CategoryChangeCard';
import { ReportHeader } from '@/features/report/components/ReportHeader';
import { ReportSummaryRow } from '@/features/report/components/ReportSummaryRow';
import { ScoreCard, ScoreNoteCard } from '@/features/report/components/ScoreCard';
import { SpendingTrendCard } from '@/features/report/components/SpendingTrendCard';
import type { MonthlyReport } from '@/features/report/types/monthlyReport';

/** 리포트 본문 */
function ReportContent({ report }: { report: MonthlyReport }) {
    const { spent } = report;

    return (
        <ScrollView contentContainerClassName="gap-3 px-5 pb-8 pt-4">
            {report.score ? (
                <ScoreCard score={report.score} />
            ) : (
                report.scoreNote && <ScoreNoteCard note={report.scoreNote} />
            )}
            <ReportSummaryRow spent={spent} saving={report.saving} allocation={report.allocation} />
            <SpendingTrendCard
                month={report.month}
                previousMonth={report.previousMonth}
                spent={spent}
                dailySpending={report.dailySpending}
            />
            {report.topChanges.length > 0 && (
                <CategoryChangeCard
                    month={report.month}
                    previousMonth={report.previousMonth}
                    changes={report.topChanges}
                />
            )}
            {/* 문장 생성에 실패하면 숫자 요약만 보여준다. (F-12) */}
            {report.agentComment && (
                <AgentSummaryCard month={report.month} comment={report.agentComment} />
            )}
        </ScrollView>
    );
}

/** 08 월간 리포트 (지난달까지만 있고, 이번 달 리포트는 없다) */
export function ReportScreen() {
    const { t } = useTranslation('report');
    const { t: tCommon } = useTranslation();
    // null이면 가장 최근 리포트
    const [month, setMonth] = useState<string | null>(null);
    const { data: page, isPending, isError, refetch } = useMonthlyReportQuery(month);

    if (isPending) {
        return (
            <Screen edges={['top']}>
                <ScreenState variant="loading" title={t('state.loading')} />
            </Screen>
        );
    }

    if (isError) {
        return (
            <Screen edges={['top']}>
                <ScreenState
                    variant="error"
                    title={t('state.error')}
                    description={tCommon('error.tryAgainLater')}
                    actionTitle={tCommon('action.retry')}
                    onPressAction={() => refetch()}
                />
            </Screen>
        );
    }

    const headerMonth = month ?? page.month;

    return (
        <Screen edges={['top']}>
            {/* 응답을 기다리는 동안에도 헤더는 고른 달을 바로 보여준다. */}
            <ReportHeader
                month={headerMonth}
                canGoNext={headerMonth < page.latestMonth}
                onChangeMonth={setMonth}
            />
            {/* 다른 달을 받는 동안 이전 달 본문이 새 헤더 아래 보이지 않게 한다. */}
            {headerMonth !== page.month ? (
                <ScreenState variant="loading" title={t('state.loading')} />
            ) : page.report ? (
                <ReportContent report={page.report} />
            ) : (
                // 이번 달(집계 중)과 리포트가 없는 달은 같은 빈 화면에 문구만 바꿔 보여준다.
                <View className="flex-1">
                    <ScreenState
                        variant="empty"
                        title={t(page.inProgress ? 'state.inProgress' : 'state.empty')}
                        description={t(
                            page.inProgress
                                ? 'state.inProgressDescription'
                                : 'state.emptyDescription',
                        )}
                    />
                </View>
            )}
        </Screen>
    );
}
