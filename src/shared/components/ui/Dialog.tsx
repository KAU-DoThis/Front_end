import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, {
    Easing,
    interpolate,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { create } from 'zustand';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { colors, dimOpacity } from '@/styles/tokens';

/**
 * 공통 팝업 (시안 ⑨ 공통 · 팝업) — 앱 기본 Alert.alert 대신 쓴다.
 * - info: 안내 (버튼 1개) · confirm: 확인 (취소 / 주 행동) · danger: 위험 확인 (주 행동이 빨간 버튼)
 * - mascot: 위에 초불이 얼굴, 가운데 정렬 (권한 요청처럼 앱이 먼저 부탁할 때만)
 * - 오른쪽이 주 행동, 왼쪽이 취소. 버튼이 3개 이상이면 세로로 쌓는다.
 * - 바깥 누르기·안드로이드 뒤로가기 = cancel 버튼 (버튼이 1개면 그 버튼)
 * - 주 행동이 Promise를 돌려주면 끝날 때까지 버튼 로딩 + 닫기 막기
 * - 여러 개가 한꺼번에 오면 순서대로 하나씩 띄운다.
 */

export type DialogVariant = 'info' | 'confirm' | 'danger';

export interface DialogButton {
    text: string;
    /** cancel: 왼쪽 취소 버튼. 바깥 누르기·뒤로가기도 이 버튼을 누른 것으로 본다 */
    role?: 'cancel';
    onPress?: () => unknown;
}

export interface DialogOptions {
    title: string;
    message?: string;
    /** 없으면 버튼 1개는 info, 2개 이상은 confirm */
    variant?: DialogVariant;
    /** 없으면 '확인' 하나 */
    buttons?: DialogButton[];
    mascot?: boolean;
}

interface QueuedDialog {
    id: number;
    options: DialogOptions;
}

let nextId = 0;
const useDialogStore = create<{ queue: QueuedDialog[] }>(() => ({ queue: [] }));

/** 어디서든 팝업을 띄운다. (화면 밖 훅·mutation 콜백 포함) */
export function showDialog(options: DialogOptions) {
    nextId += 1;
    const id = nextId;
    useDialogStore.setState((state) => ({ queue: [...state.queue, { id, options }] }));
}

const closeCurrent = () => useDialogStore.setState((state) => ({ queue: state.queue.slice(1) }));

/** 루트 _layout에 하나만 둔다. */
export function DialogHost() {
    const current = useDialogStore((state) => state.queue[0]);
    if (!current) return null;
    // 팝업마다 로딩·애니메이션 상태를 새로 시작한다.
    return <Dialog key={current.id} options={current.options} onClosed={closeCurrent} />;
}

const OPEN_MS = 180;
const CLOSE_MS = 140;

interface DialogProps {
    options: DialogOptions;
    onClosed: () => void;
}

export function Dialog({ options, onClosed }: DialogProps) {
    const { t } = useTranslation('common');
    const { height: windowHeight } = useWindowDimensions();
    const { title, message, mascot = false } = options;
    // 취소를 왼쪽(세로면 아래)에 둔다.
    const buttons = [
        ...(options.buttons?.length ? options.buttons : [{ text: t('action.confirm') }]),
    ].sort((a, b) => Number(b.role === 'cancel') - Number(a.role === 'cancel'));
    const variant = options.variant ?? (buttons.length > 1 ? 'confirm' : 'info');
    const isStacked = buttons.length >= 3;
    const primaryIndex = buttons.length - 1;
    const cancelButton = buttons.find((button) => button.role === 'cancel');
    const dismissButton = cancelButton ?? (buttons.length === 1 ? buttons[0] : undefined);

    const [loadingIndex, setLoadingIndex] = useState<number | null>(null);
    const isClosing = useRef(false);
    const progress = useSharedValue(0);

    useEffect(() => {
        progress.set(withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.quad) }));
    }, [progress]);

    const press = async (button: DialogButton, index: number) => {
        if (isClosing.current) return;
        isClosing.current = true;
        try {
            const result = button.onPress?.();
            if (result instanceof Promise) {
                setLoadingIndex(index);
                await result;
            }
        } catch {
            // shortcut: 바로 던진 에러든 Promise 실패든 팝업은 닫는다. 실패 안내는 부른 쪽이 한다 (다시 묻는 팝업이 필요해지면 옵션 추가).
        } finally {
            progress.set(
                withTiming(0, { duration: CLOSE_MS }, (finished) => {
                    if (finished) runOnJS(onClosed)();
                }),
            );
        }
    };

    const dismiss = () => {
        if (dismissButton) void press(dismissButton, buttons.indexOf(dismissButton));
    };

    const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() * dimOpacity }));
    const cardStyle = useAnimatedStyle(() => ({
        opacity: progress.get(),
        transform: [{ scale: interpolate(progress.get(), [0, 1], [0.95, 1]) }],
    }));

    return (
        <Modal
            transparent
            visible
            animationType="none"
            statusBarTranslucent
            onRequestClose={dismiss}
        >
            <View className="flex-1 items-center justify-center px-[35px]">
                <Animated.View
                    className="absolute inset-0"
                    style={[{ backgroundColor: colors.primary[900] }, backdropStyle]}
                >
                    <Pressable
                        className="flex-1"
                        onPress={dismiss}
                        accessible={false}
                        importantForAccessibility="no"
                    />
                </Animated.View>
                <Animated.View
                    className="w-full max-w-[320px] items-center"
                    style={cardStyle}
                    accessibilityViewIsModal
                    role="alertdialog"
                >
                    {mascot && (
                        <View className="z-10 -mb-12 h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-primary-50">
                            <Mascot pose="head-happy" className="h-20 w-20" />
                        </View>
                    )}
                    <View
                        className={cn(
                            'w-full gap-2 rounded-24 bg-white px-6 pb-5',
                            mascot ? 'items-center pt-14' : 'pt-7',
                        )}
                        style={{
                            shadowColor: colors.primary[900],
                            shadowOffset: { width: 0, height: 16 },
                            shadowOpacity: 0.18,
                            shadowRadius: 20,
                            elevation: 12,
                        }}
                    >
                        <AppText
                            role="heading"
                            className={cn(
                                'font-bold text-[18px] leading-[25px]',
                                mascot && 'text-center',
                            )}
                        >
                            {title}
                        </AppText>
                        {!!message && (
                            // 본문이 길어도 버튼이 화면 밖으로 밀리지 않게 본문만 스크롤한다.
                            <ScrollView
                                className="w-full grow-0"
                                style={{ maxHeight: windowHeight * 0.5 }}
                            >
                                <AppText
                                    className={cn(
                                        'text-15 leading-[22px] text-ink-sub',
                                        mascot && 'text-center',
                                    )}
                                >
                                    {message}
                                </AppText>
                            </ScrollView>
                        )}
                        <View
                            className={cn(
                                'w-full gap-2 pt-4',
                                isStacked ? 'flex-col-reverse' : 'flex-row',
                            )}
                        >
                            {buttons.map((button, index) => (
                                <Button
                                    key={`${index}-${button.text}`}
                                    title={button.text}
                                    variant={
                                        index !== primaryIndex || button.role === 'cancel'
                                            ? 'neutral'
                                            : variant === 'danger'
                                              ? 'danger'
                                              : 'primary'
                                    }
                                    isLoading={loadingIndex === index}
                                    disabled={loadingIndex !== null && loadingIndex !== index}
                                    className={isStacked ? undefined : 'flex-1'}
                                    onPress={() => void press(button, index)}
                                />
                            ))}
                        </View>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}
