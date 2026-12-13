import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { colors } from '@/styles/tokens';

import { TutorialMascot } from '@/features/block/components/TutorialMascot';
import { ArcSpinner } from '@/features/block/components/TutorialTopBar';

/** 진행 링 (시안 188 · 두께 10) */
const RING_SIZE = 188;
const RING_STROKE = 10;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** 분석 단계와, 끝났다고 보여줄 진행률 */
const ANALYSIS_STEPS = [
    { label: '계좌·카드 거래 가져오기', doneAt: 34 },
    { label: '월급·고정지출 찾기', doneAt: 67 },
    { label: '블록 나누는 기준 만드는 중…', doneAt: 100 },
];

interface TutorialWaitingProps {
    /** 계좌 분석 진행률 0~100 */
    progress: number;
    onReplay: () => void;
}

/**
 * 00-5-11 튜토리얼 끝 · 분석 대기
 * 분석이 끝나면 따로 누르지 않아도 다음 단계(블록 구성)로 넘어간다. (화면 쪽에서 처리)
 */
export function TutorialWaiting({ progress, onReplay }: TutorialWaitingProps) {
    const currentIndex = ANALYSIS_STEPS.findIndex((step) => progress < step.doneAt);

    return (
        <ScrollView
            className="flex-1 bg-surface-app"
            contentContainerClassName="flex-grow px-5 pb-4 pt-7"
        >
            <AppText className="text-center font-bold text-20 leading-[30px]">
                {'튜토리얼 끝!\n분석이 거의 다 됐어요'}
            </AppText>
            <AppText className="mt-1.5 text-center text-15 text-ink-sub">
                3개월 거래를 살펴보고 있어요
            </AppText>

            <View
                className="mt-6 items-center"
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="계좌 분석 진행률"
                accessibilityValue={{ min: 0, max: 100, now: progress }}
            >
                <View style={{ width: RING_SIZE, height: RING_SIZE }}>
                    <Svg width={RING_SIZE} height={RING_SIZE}>
                        <Circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RING_RADIUS}
                            stroke={colors.line.DEFAULT}
                            strokeWidth={RING_STROKE}
                            fill="none"
                        />
                        {/* 12시 방향에서 시계 방향으로 채운다. */}
                        <Circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RING_RADIUS}
                            stroke={colors.primary[600]}
                            strokeWidth={RING_STROKE}
                            strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
                            strokeDashoffset={RING_LENGTH * (1 - progress / 100)}
                            transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                            fill="none"
                        />
                    </Svg>
                    <View className="absolute inset-0 items-center justify-center">
                        <TutorialMascot pose="look" width={119} height={160} />
                    </View>
                </View>
                <AppText className="mt-2 font-bold text-20 text-primary-700">{progress}%</AppText>
            </View>

            <View className="mt-4 rounded-16 border border-line bg-white px-4 py-1">
                {ANALYSIS_STEPS.map((step, index) => {
                    const isDone = progress >= step.doneAt;
                    const isCurrent = index === currentIndex;
                    return (
                        <View
                            key={step.label}
                            className={cn(
                                'h-10 flex-row items-center gap-2.5',
                                index < ANALYSIS_STEPS.length - 1 && 'border-b border-line-soft',
                            )}
                        >
                            {isDone ? (
                                <Svg width={20} height={20} viewBox="0 0 20 20">
                                    <Circle cx={10} cy={10} r={9} fill={colors.primary[700]} />
                                    <Path
                                        d="M6 10.2L8.6 12.7L14 7.4"
                                        stroke={colors.white}
                                        strokeWidth={1.8}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        fill="none"
                                    />
                                </Svg>
                            ) : isCurrent ? (
                                <ArcSpinner size={20} />
                            ) : (
                                <View className="h-5 w-5 rounded-full border-2 border-primary-100" />
                            )}
                            <AppText
                                className={cn(
                                    'text-15',
                                    isCurrent && 'font-bold',
                                    !isDone && !isCurrent && 'text-ink-sub',
                                )}
                            >
                                {step.label}
                            </AppText>
                        </View>
                    );
                })}
            </View>

            <View className="mt-1.5 flex-row gap-2">
                <Svg width={16} height={16} viewBox="0 0 16 16">
                    <Circle
                        cx={8}
                        cy={8}
                        r={7}
                        stroke={colors.ink.sub}
                        strokeWidth={1.4}
                        fill="none"
                    />
                    <Path
                        d="M8 7V11M8 4.8V5"
                        stroke={colors.ink.sub}
                        strokeWidth={1.6}
                        strokeLinecap="round"
                    />
                </Svg>
                <AppText className="flex-1 text-12 leading-[18px] text-ink-sub">
                    분석이 끝나면 따로 누르지 않아도{' '}
                    <AppText className="font-bold text-12 leading-[18px]">
                        다음 단계(블록 구성)로 바로 넘어가요.
                    </AppText>
                </AppText>
            </View>

            <View className="mt-auto gap-3 pt-6">
                <Button title="분석이 끝나면 바로 시작해요" disabled />
                <Pressable
                    accessibilityRole="button"
                    hitSlop={12}
                    onPress={onReplay}
                    className="items-center active:opacity-60"
                >
                    <AppText className="text-13 text-ink-sub">
                        기다리는 동안 튜토리얼 다시 보기
                    </AppText>
                </Pressable>
            </View>
        </ScrollView>
    );
}
