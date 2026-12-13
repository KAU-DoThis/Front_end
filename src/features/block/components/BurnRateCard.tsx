import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { useBlockHomeQuery } from '@/features/block/api/useBlockHomeQuery';
import {
    findPayDay,
    projectBurn,
    toPeriodDate,
    toPeriodDay,
} from '@/features/block/utils/burnProjection';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { Card } from '@/shared/components/ui/Card';
import { LineChart, type ChartMarker } from '@/shared/components/ui/LineChart';
import { colors } from '@/styles/tokens';

import type { SpendingBlockDetail } from '@/features/block/types/blockDetail';

interface BurnRateCardProps {
    burnRate: NonNullable<SpendingBlockDetail['burnRate']>;
    periodStartDate: string;
}

interface UpcomingSpend {
    day: number;
    kind: 'big' | 'fixed';
    title: string;
    caption: string;
    amount: string;
}

const won = (amount: number) => formatAmount(amount, { showUnit: false });

// 예상선은 실제 선 색을 55%로 옅게 (시안)
const PROJECTED_ALPHA = '8C';

/**
 * 소진 속도 (시안 02 '소진 속도' — 예상선·큰 지출일)
 * 이번 달 실제 누적(실선) + 남은 기간 예상(점선, 지난달 같은 날 하루 사용액을 이어 붙임) + 예산선
 * 바닥나는 날은 서버 값(expectedDepletionDate)을 먼저 쓰고, 없을 때만 예상선으로 계산한다.
 */
export function BurnRateCard({ burnRate, periodStartDate }: BurnRateCardProps) {
    const {
        spentAmount,
        plannedAmount: budget,
        totalDays,
        actual,
        previous,
        depletionDate,
        cashRatio,
    } = burnRate;
    const { data: home } = useBlockHomeQuery();
    const { todayDay, projected, depletionDay, bigSpendDays } = useMemo(
        () => projectBurn({ actual, previous, totalDays, budget }),
        [actual, previous, totalDays, budget],
    );
    const runOutDay = depletionDate ? toPeriodDay(periodStartDate, depletionDate) : depletionDay;
    const isRunningOut = runOutDay !== null && runOutDay <= totalDays;
    const dayOfMonth = (day: number) => Number(toPeriodDate(periodStartDate, day).slice(8, 10));

    // 그래프는 청록, 바닥날 것 같을 때만 주의 색 (색 규칙)
    const lineColor = isRunningOut ? colors.caution.dot : colors.primary[600];
    const today = projected[0];
    const yMax = Math.max(
        budget,
        ...actual.map((p) => p.amount),
        ...projected.map((p) => p.amount),
    );

    const upcoming: UpcomingSpend[] = [
        ...bigSpendDays.map((spend) => ({
            day: spend.day,
            kind: 'big' as const,
            // TODO: 지난달 그날 가장 큰 거래의 가맹점·카테고리가 응답에 없어 '큰 지출'로 둔다. (백엔드 확인 필요)
            title: '큰 지출',
            caption: '지난달 이날 크게 썼어요',
            amount: `약 ${formatAmount(Math.round(spend.amount / 1000) * 1000)}`,
        })),
        // 고정지출은 고정지출 블록에서 나가서 생활비 선에는 넣지 않는다.
        ...(home?.blocks ?? []).flatMap((block) => {
            const payDay = block.type === 'FIXED' ? block.rule?.pay_day : null;
            const payAmount = block.rule?.pay_amount;
            if (!payDay || payAmount == null) return [];
            const day = findPayDay({ periodStartDate, todayDay, totalDays, payDay });
            return day === null
                ? []
                : [
                      {
                          day,
                          kind: 'fixed' as const,
                          title: `${block.name} 블록 납부`,
                          caption: '고정지출 블록에서 나가요',
                          amount: formatAmount(payAmount),
                      },
                  ];
        }),
    ].sort((a, b) => a.day - b.day);

    const labelTone = isRunningOut ? 'text-caution-soft-text' : 'text-primary-700';
    const markers: ChartMarker[] = [
        {
            x: 0,
            y: budget,
            label: `예산 ${won(budget)}`,
            labelOffset: { x: 0, y: -17 },
            labelClassName: 'text-11 font-medium text-ink-sub',
        },
        {
            x: today.day,
            y: today.amount,
            label: '오늘',
            labelOffset: { x: 0, y: -22 },
            labelAnchor: 'center',
            labelClassName: cn('text-11 font-semibold', labelTone),
        },
        ...bigSpendDays.map((spend) => {
            // 오른쪽 끝 가까이면 이름표를 점 왼쪽에 둔다.
            const isNearEnd = spend.day > totalDays * 0.7;
            return {
                x: spend.day,
                y: spend.cumulative,
                dot: 'hollow' as const,
                color: lineColor,
                label: `${dayOfMonth(spend.day)}일 큰 지출`,
                labelOffset: { x: isNearEnd ? -9 : 9, y: 7 },
                labelAnchor: isNearEnd ? ('end' as const) : ('start' as const),
                labelClassName: cn(
                    'overflow-hidden rounded-[6px] px-1.5 py-0.5 text-11 font-semibold',
                    isRunningOut ? 'bg-caution-soft-bg' : 'bg-primary-50',
                    labelTone,
                ),
            };
        }),
        ...(isRunningOut
            ? [
                  {
                      x: runOutDay,
                      y: budget,
                      dot: 'filled' as const,
                      color: colors.danger.DEFAULT,
                      label: `${dayOfMonth(runOutDay)}일쯤 바닥`,
                      labelOffset: { x: -9, y: -17 },
                      labelAnchor: 'end' as const,
                      labelClassName: 'text-11 font-semibold text-danger-text',
                  },
              ]
            : []),
    ];

    return (
        <Card>
            <View className="flex-row items-center justify-between">
                <AppText className="font-bold text-15">소진 속도</AppText>
                <AppText
                    className={cn(
                        'font-semibold text-12',
                        isRunningOut ? 'text-danger-text' : 'text-primary-700',
                    )}
                >
                    {isRunningOut
                        ? `이대로면 ${dayOfMonth(runOutDay)}일쯤 바닥나요`
                        : '이대로면 기간 끝까지 괜찮아요'}
                </AppText>
            </View>
            <View className="mt-3">
                <LineChart
                    height={132}
                    padding={{ top: 24, bottom: 14, left: 0, right: 0 }}
                    xDomain={[0, totalDays]}
                    yMax={yMax}
                    gridLines={[{ y: budget, color: colors.ink.disabled, dash: [2, 2] }]}
                    series={[
                        ...(projected.length > 1
                            ? [
                                  {
                                      points: projected.map((p) => ({ x: p.day, y: p.amount })),
                                      color: `${lineColor}${PROJECTED_ALPHA}`,
                                      width: 2,
                                      dash: [3, 3] as [number, number],
                                  },
                              ]
                            : []),
                        {
                            points: actual.map((p) => ({ x: p.day, y: p.amount })),
                            color: lineColor,
                            width: 2.5,
                            endDot: 'filled' as const,
                            dropLine: true,
                        },
                    ]}
                    markers={markers}
                />
            </View>
            <View className="flex-row justify-between">
                <AppText className="text-11 text-ink-disabled">{dayOfMonth(1)}일</AppText>
                <AppText className="text-11 text-ink-disabled">{dayOfMonth(totalDays)}일</AppText>
            </View>
            <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1">
                <LegendItem color={lineColor} label={`이번 달 ${formatAmount(spentAmount)}`} />
                <LegendItem
                    color={`${lineColor}${PROJECTED_ALPHA}`}
                    dash={[1.5, 3]}
                    width={2}
                    label={previous ? '지난달 패턴으로 예상' : '지금 속도로 예상'}
                />
                <LegendItem color={colors.ink.disabled} dash={[1, 2]} width={1} label="예산" />
            </View>
            {upcoming.length > 0 && (
                <View className="mt-3 gap-2 rounded-12 bg-surface-neutral px-3.5 py-3">
                    <AppText className="font-semibold text-12 text-ink-sub">
                        다가오는 큰 지출
                    </AppText>
                    {upcoming.map((spend) => (
                        <View
                            key={`${spend.kind}-${spend.day}-${spend.title}`}
                            className="flex-row items-center gap-2"
                        >
                            <View
                                className={cn(
                                    'h-1.5 w-1.5',
                                    spend.kind === 'big'
                                        ? 'rounded-full bg-caution-dot'
                                        : 'rounded-[1.5px] bg-line-control',
                                )}
                            />
                            <AppText className="font-semibold text-13">
                                {dayOfMonth(spend.day)}일
                            </AppText>
                            <View className="flex-1 gap-px">
                                <AppText className="font-medium text-13">{spend.title}</AppText>
                                <AppText className="text-11 text-ink-sub">{spend.caption}</AppText>
                            </View>
                            <AppText className="font-semibold text-13">{spend.amount}</AppText>
                        </View>
                    ))}
                </View>
            )}
            {cashRatio != null && (
                <AppText className="mt-3 text-11 text-ink-sub">
                    현금 지출 {cashRatio}% · 직접 적은 현금 기록도 예상에 넣었어요
                </AppText>
            )}
        </Card>
    );
}

interface LegendItemProps {
    color: string;
    label: string;
    dash?: [number, number];
    width?: number;
}

/** 범례 선 (실선 · 점선) 14×4 */
function LegendItem({ color, label, dash, width = 2.5 }: LegendItemProps) {
    return (
        <View className="flex-row items-center gap-[5px]">
            <Svg width={14} height={4}>
                <Line
                    x1={1}
                    x2={13}
                    y1={2}
                    y2={2}
                    stroke={color}
                    strokeWidth={width}
                    strokeDasharray={dash}
                    strokeLinecap="round"
                />
            </Svg>
            <AppText className="text-12 text-ink-sub">{label}</AppText>
        </View>
    );
}
