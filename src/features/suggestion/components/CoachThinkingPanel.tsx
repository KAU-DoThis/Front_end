import { ActivityIndicator, Pressable, View } from 'react-native';

import type { CoachProgress } from '@/features/suggestion/api/coachApi';
import type { CoachPlanStep } from '@/features/suggestion/types/coach';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

import { CoachUserMessage } from './CoachUserMessage';

interface CoachThinkingPanelProps {
    text: string;
    /** 서버가 아직 진행 상태를 주지 않았으면 null */
    progress: CoachProgress | null;
    onCancel: () => void;
}

/** 2-0 생각하는 중: 보낸 말 · 진행 안내(플랜이 있으면 단계) · 그만두기 */
export function CoachThinkingPanel({ text, progress, onCancel }: CoachThinkingPanelProps) {
    const plan = progress?.plan ?? null;
    return (
        <View className="gap-4">
            <CoachUserMessage text={text} />
            <View className="gap-3 rounded-16 bg-surface-neutral p-4">
                {plan && plan.steps.length > 0 ? (
                    <>
                        <AppText className="font-semibold text-15">
                            {progress?.message ?? plan.title}
                        </AppText>
                        {plan.steps.map((step, index) => (
                            <PlanStepRow key={`${index}-${step.title}`} step={step} />
                        ))}
                    </>
                ) : (
                    <View className="flex-row items-center gap-3">
                        <ActivityIndicator color={colors.primary[700]} />
                        <AppText className="flex-1 font-semibold text-15">
                            {progress?.message ?? plan?.title ?? '초불이가 생각하고 있어요'}
                        </AppText>
                    </View>
                )}
            </View>
            <Pressable
                accessibilityRole="button"
                onPress={onCancel}
                hitSlop={8}
                className="items-center py-2 active:opacity-60"
            >
                <AppText className="font-semibold text-15 text-ink-sub">그만두기</AppText>
            </Pressable>
        </View>
    );
}

// 시안 2-0: 끝난 단계는 흰 네모 안 체크, 하고 있는 단계는 스피너.
// TODO: 대기·실패·중단은 시안에 없어 가정한 모양. 대기는 흐린 글씨, 실패·중단은 X.
function PlanStepRow({ step }: { step: CoachPlanStep }) {
    return (
        <View
            className="flex-row items-center gap-2.5"
            accessibilityLabel={`${step.title}, ${STEP_STATUS_LABEL[step.status]}`}
        >
            <View className="h-5.5 w-5.5 items-center justify-center">
                {step.status === 'COMPLETED' ? (
                    <View className="h-5.5 w-5.5 items-center justify-center rounded-8 bg-white">
                        <Icon name="check" size={12} color={colors.primary[700]} />
                    </View>
                ) : step.status === 'RUNNING' ? (
                    <ActivityIndicator size="small" color={colors.primary[700]} />
                ) : step.status === 'FAILED' || step.status === 'INTERRUPTED' ? (
                    <Icon name="close" size={12} color={colors.ink.sub} />
                ) : null}
            </View>
            <AppText
                className={
                    step.status === 'COMPLETED'
                        ? 'text-14 flex-1'
                        : step.status === 'PENDING'
                          ? 'text-14 flex-1 text-ink-disabled'
                          : 'text-14 flex-1 text-ink-sub'
                }
            >
                {step.title}
            </AppText>
        </View>
    );
}

const STEP_STATUS_LABEL: Record<CoachPlanStep['status'], string> = {
    PENDING: '대기',
    RUNNING: '진행 중',
    COMPLETED: '완료',
    FAILED: '실패',
    INTERRUPTED: '중단',
};
