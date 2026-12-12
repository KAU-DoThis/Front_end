import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatAmount, formatWon } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { getWaterColor } from '@/shared/components/ui/BlockBeaker';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';

import { TutorialMascot } from '@/features/block/components/TutorialMascot';
import type { HomeBlock } from '@/features/block/types/block';

const STATUS_LABEL = { SAFE: '안전', CAUTION: '주의', DANGER: '위험' } as const;

export interface TutorialMoveResult {
    from: { before: HomeBlock; after: HomeBlock };
    to: { before: HomeBlock; after: HomeBlock };
    amount: number;
}

interface TutorialSuccessSheetProps {
    result: TutorialMoveResult | null;
    /** 다음 기능 보기 (시트를 내려도 같다) */
    onNext: () => void;
    onRetry: () => void;
}

/** 00-5-6 체험 성공 시트 */
export function TutorialSuccessSheet({ result, onNext, onRetry }: TutorialSuccessSheetProps) {
    // 닫히는 동안에도 내용이 사라지지 않게 마지막 결과를 들고 있는다.
    const [shownResult, setShownResult] = useState(result);
    if (result && result !== shownResult) {
        setShownResult(result);
    }

    return (
        // 배경을 눌러 닫지 않는다. 시트 배경이 위쪽 완료 칩을 덮어서, 칩을 누르면 '다음 기능 보기'로 넘어가 버린다.
        // 다음 기능 보기 · 한 번 더 해보기 중 하나를 골라야 닫힌다.
        <BottomSheet isOpen={result !== null} onClose={onNext} isDismissible={false}>
            {shownResult && (
                <View className="gap-3">
                    <View className="flex-row items-center gap-3">
                        <TutorialMascot pose="yay" width={53} height={72} isCropped />
                        <View className="flex-1 gap-0.5">
                            <AppText className="font-bold text-20 leading-[27px]">
                                잘했어요! 물방울이 옮겨졌어요
                            </AppText>
                            <AppText className="text-13 text-ink-sub">
                                {`${shownResult.from.before.name}에서 ${shownResult.to.before.name}로 ${formatWon(shownResult.amount)} 옮겼어요`}
                            </AppText>
                        </View>
                    </View>
                    <View className="gap-2 rounded-16 bg-surface-app px-3.5 py-3">
                        <ChangeRow {...shownResult.from} />
                        <ChangeRow {...shownResult.to} />
                    </View>
                    <AppText className="text-center text-12 leading-[18px] text-ink-sub">
                        {
                            '실제로 옮길 때는 금액을 고르고,\n다른 블록에 생기는 영향을 먼저 보여드려요.'
                        }
                    </AppText>
                    <Button title="다음 기능 보기" className="mt-12" onPress={onNext} />
                    <Pressable
                        accessibilityRole="button"
                        hitSlop={12}
                        onPress={onRetry}
                        className="items-center active:opacity-60"
                    >
                        <AppText className="text-13 text-ink-sub">한 번 더 해보기</AppText>
                    </Pressable>
                </View>
            )}
        </BottomSheet>
    );
}

function ChangeRow({ before, after }: { before: HomeBlock; after: HomeBlock }) {
    const isStatusChanged = before.status !== after.status;

    return (
        <View className="flex-row items-center gap-2">
            <View
                className="h-3 w-3 rounded-[4px]"
                style={{ backgroundColor: getWaterColor(after.color, after.status) }}
            />
            <AppText className="font-bold text-15">{after.name}</AppText>
            {isStatusChanged && (
                <View className="rounded-8 bg-primary-50 px-[7px] py-0.5">
                    <AppText className="font-bold text-11 text-ink-safe">
                        {`${STATUS_LABEL[before.status]} → ${STATUS_LABEL[after.status]}`}
                    </AppText>
                </View>
            )}
            <AppText className="ml-auto text-12 text-ink-sub line-through">
                {formatAmount(before.balance, { showUnit: false })}
            </AppText>
            <AppText className="font-bold text-15">
                {formatAmount(after.balance, { showUnit: false })}
            </AppText>
        </View>
    );
}
