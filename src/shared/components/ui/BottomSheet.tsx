import {
    BottomSheetTextInput,
    BottomSheetBackdrop,
    BottomSheetModal,
    BottomSheetScrollView,
    BottomSheetView,
    type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { cssInterop } from 'nativewind';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import {
    BackHandler,
    Platform,
    Pressable,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { colors, dimOpacity } from '@/styles/tokens';

/**
 * 시트 안에서 입력칸을 쓸 때는 RN TextInput 대신 이것을 써야 키보드에 맞춰 시트가 올라간다.
 * (@gorhom/bottom-sheet 의존을 이 파일에만 두기 위해 다시 내보낸다.)
 */
export { BottomSheetTextInput };

// 서드파티 컴포넌트는 cssInterop으로 등록해야 className이 적용된다. (공통 입력칸을 시트 안에서도 같은 모양으로 쓰기 위해)
cssInterop(BottomSheetTextInput, { className: 'style' });

interface BottomSheetProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    /** 제목 아래 한 줄 설명 (예: 현금처럼 자동으로 안 잡히는 지출을 적어요) */
    description?: string;
    /** 오른쪽 위 닫기(X). 기본은 없음 — 배경 누르기·아래로 끌기·뒤로 가기로 닫는다. */
    hasCloseButton?: boolean;
    /** 있으면 제목 왼쪽에 뒤로 가기(<)를 보여준다. 시트 안에서 한 단계 들어간 화면용 (예: 블록 고르기) */
    onBack?: () => void;
    /**
     * 내용이 길어질 수 있으면 true. 시트가 화면 높이를 넘지 않고 안쪽이 스크롤된다.
     * (작은 화면 · 큰 글씨 · 키보드가 열렸을 때도 아래 버튼까지 닿게 한다)
     */
    scrollable?: boolean;
    /**
     * 다른 시트 위에 띄우는 시트(날짜 고르기 등)면 true. 아래 시트를 그대로 둔 채 위에 쌓는다.
     * gorhom 기본값(switch)은 아래 시트를 내렸다 올리는데, 5.2에서 그 사이 아래 시트가 닫혀 버린다.
     */
    isStacked?: boolean;
    /**
     * false면 배경 누르기·아래로 끌기·뒤로 가기·닫기(X)로 닫히지 않는다.
     * 저장 요청이 진행 중일 때처럼, 결과가 오기 전에 시트가 닫히면 안 될 때 쓴다. (예: 12 절약 목표 설정)
     */
    isDismissible?: boolean;
    /**
     * 시트가 다 내려가 사라진 뒤 (닫은 방법과 상관없이). 닫히는 동안 화면을 바꾸면 안 될 때 쓴다.
     * (예: 튜토리얼 성공 시트: 닫히는 중에 다음 화면의 등장 애니메이션이 겹치면 배경이 남아 화면이 멈춘다)
     */
    onClosed?: () => void;
    children: ReactNode;
}

/**
 * 공통 바텀시트 (@gorhom/bottom-sheet 모달 래퍼)
 * - 높이는 내용에 맞춰 정해지고, 상태 표시줄 아래까지만 올라온다. 넘치는 내용은 scrollable로 스크롤한다.
 * - 배경 누르기, 아래로 끌기, 안드로이드 뒤로 가기로 닫힌다. (isDismissible이 false면 막는다)
 */
export function BottomSheet({
    isOpen,
    onClose,
    title,
    description,
    hasCloseButton = false,
    onBack,
    scrollable = false,
    isStacked = false,
    isDismissible = true,
    onClosed,
    children,
}: BottomSheetProps) {
    const sheetRef = useRef<BottomSheetModal>(null);
    // 시트가 실제로 올라오기 시작했는지. present()는 다음 프레임에 마운트하므로 그 전에 dismiss()를 부르면
    // gorhom이 '닫히는 중' 상태에 멈춰 다시 열리지 않는다. 그래서 열림 애니메이션이 시작된 뒤에만 true로 둔다.
    const isPresentedRef = useRef(false);
    // onDismiss·onAnimate는 비동기로 불리므로 최신 isOpen을 ref로 본다.
    const isOpenRef = useRef(isOpen);
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();

    useEffect(() => {
        isOpenRef.current = isOpen;
        if (isOpen) {
            sheetRef.current?.present();
        } else if (isPresentedRef.current) {
            sheetRef.current?.dismiss();
        }
    }, [isOpen]);

    const handleAnimate = useCallback((_fromIndex: number, toIndex: number) => {
        if (toIndex < 0 || isPresentedRef.current) {
            return;
        }
        isPresentedRef.current = true;
        // 올라오기 전에 닫기 요청이 들어왔다면 이제 닫는다.
        if (!isOpenRef.current) {
            sheetRef.current?.dismiss();
        }
    }, []);

    const handleDismiss = useCallback(() => {
        isPresentedRef.current = false;
        // 닫기 버튼·뒤로 가기로 닫힌 경우엔 이미 onClose가 불려 isOpen이 false다. 배경·끌어내리기로 닫힌 경우만 알린다.
        if (isOpenRef.current) {
            onClose();
        }
        onClosed?.();
    }, [onClose, onClosed]);

    // 모달 시트는 안드로이드 뒤로 가기를 직접 처리해야 화면 대신 시트가 닫힌다.
    // 뒤로 가기 리스너는 열릴 때 한 번만 단다. 콜백이 바뀔 때마다 다시 달면 리스너 순서가 바뀌어
    // 겹친 시트에서 뒤로 가기가 위 시트가 아니라 아래 시트를 닫을 수 있다. (콜백은 ref로 최신 값을 읽는다)
    const backHandlersRef = useRef({ onBack, onClose, isDismissible });
    useEffect(() => {
        backHandlersRef.current = { onBack, onClose, isDismissible };
    });

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        // 시트 안에서 한 단계 들어간 화면(onBack)이면 화면의 < 버튼과 똑같이 이전 화면으로 돌아간다.
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            const handlers = backHandlersRef.current;
            // 닫을 수 없는 동안에도 true를 돌려줘서 뒤로 가기가 아래 화면으로 넘어가지 않게 한다.
            if (!handlers.isDismissible) {
                return true;
            }
            if (handlers.onBack) {
                handlers.onBack();
            } else {
                handlers.onClose();
            }
            return true;
        });
        return () => subscription.remove();
    }, [isOpen]);

    const renderBackdrop = useCallback(
        (props: BottomSheetBackdropProps) => (
            <BottomSheetBackdrop
                {...props}
                appearsOnIndex={0}
                disappearsOnIndex={-1}
                opacity={dimOpacity}
                pressBehavior={isDismissible ? 'close' : 'none'}
                style={[props.style, styles.backdrop]}
            />
        ),
        [isDismissible],
    );

    const hasHeader = !!title || hasCloseButton;
    const Container = scrollable ? BottomSheetScrollView : BottomSheetView;
    const containerProps = scrollable
        ? {
              contentContainerStyle: { paddingBottom: insets.bottom + 16 },
              // Android는 'interactive'가 없어 내용이 늘어 스크롤되기만 해도 키보드가 닫힌다.
              keyboardDismissMode: Platform.OS === 'android' ? ('none' as const) : undefined,
          }
        : { style: { paddingBottom: insets.bottom + 16 } };

    return (
        <BottomSheetModal
            ref={sheetRef}
            onAnimate={handleAnimate}
            onDismiss={handleDismiss}
            stackBehavior={isStacked ? 'push' : 'switch'}
            backdropComponent={renderBackdrop}
            enablePanDownToClose={isDismissible}
            keyboardBehavior="interactive"
            keyboardBlurBehavior="restore"
            // Android는 edge-to-edge라 키보드가 떠도 창이 줄지 않는다. 시트가 직접 키보드만큼 올라가게 한다.
            android_keyboardInputMode="adjustPan"
            handleStyle={styles.handle}
            handleIndicatorStyle={styles.handleIndicator}
            backgroundStyle={styles.background}
            maxDynamicContentSize={windowHeight - insets.top}
            topInset={insets.top}
        >
            <Container {...containerProps} keyboardShouldPersistTaps="handled">
                <View className="px-5">
                    {hasHeader && (
                        <View className="flex-row items-center justify-between pb-4 pt-5">
                            <View className="flex-1 flex-row items-center gap-2">
                                {onBack && (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="뒤로 가기"
                                        className="active:opacity-60"
                                        hitSlop={12}
                                        onPress={onBack}
                                    >
                                        <Icon name="chevron-left" size={20} />
                                    </Pressable>
                                )}
                                <View className="flex-1 gap-0.5">
                                    <AppText className="font-bold text-17">{title}</AppText>
                                    {description && (
                                        <AppText className="text-12 text-ink-sub">
                                            {description}
                                        </AppText>
                                    )}
                                </View>
                            </View>
                            {hasCloseButton && (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="닫기"
                                    accessibilityState={{ disabled: !isDismissible }}
                                    disabled={!isDismissible}
                                    className={cn(
                                        'h-5 w-5 items-center justify-center active:opacity-60',
                                        !isDismissible && 'opacity-30',
                                    )}
                                    hitSlop={12}
                                    onPress={onClose}
                                >
                                    <View className="absolute h-0.5 w-5 rotate-45 rounded-full bg-ink" />
                                    <View className="absolute h-0.5 w-5 -rotate-45 rounded-full bg-ink" />
                                </Pressable>
                            )}
                        </View>
                    )}
                    {children}
                </View>
            </Container>
        </BottomSheetModal>
    );
}

// gorhom 내부 요소는 className을 받지 않아 style로 지정한다.
const styles = StyleSheet.create({
    backdrop: {
        backgroundColor: colors.primary[900],
    },
    background: {
        backgroundColor: colors.white,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    handle: {
        paddingTop: 12,
        paddingBottom: 0,
    },
    handleIndicator: {
        width: 40,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: colors.line.handle,
    },
});
