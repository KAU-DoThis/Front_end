import '@/styles/global.css';

import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { OnboardingCheckErrorScreen } from '@/features/auth/screens/OnboardingCheckErrorScreen';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useRegisterPushToken } from '@/features/notification/hooks/useRegisterPushToken';
import { queryClient } from '@/lib/queryClient';
import { DialogHost } from '@/shared/components/ui/Dialog';
import { useAppFonts } from '@/shared/hooks/useAppFonts';
import { useRestoreLanguage } from '@/shared/hooks/useRestoreLanguage';

// 폰트를 불러오기 전까지 스플래시를 유지한다.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    const restore = useAuthStore((state) => state.restore);
    const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
    const needsOnboarding = useAuthStore((state) => state.needsOnboarding);
    const onboardingCheckFailed = useAuthStore((state) => state.onboardingCheckFailed);
    const isRestored = useAuthStore((state) => state.isRestored);
    const [isFontLoaded, fontError] = useAppFonts();
    const isLanguageRestored = useRestoreLanguage();
    // 로그인 상태를 복원하기 전에 화면을 띄우면 홈이 잠깐 보였다가 로그인으로 튈 수 있다.
    // 저장한 언어도 되살린 뒤에 띄워야 첫 화면이 기본 언어로 잠깐 보이지 않는다.
    const isReady = (isFontLoaded || fontError !== null) && isRestored && isLanguageRestored;
    useRegisterPushToken();

    useEffect(() => {
        restore();
    }, [restore]);

    useEffect(() => {
        if (isReady) {
            SplashScreen.hide();
        }
    }, [isReady]);

    // 폰트 로딩에 실패하면 시스템 폰트로라도 화면을 띄운다.
    if (!isReady) {
        return null;
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <QueryClientProvider client={queryClient}>
                <BottomSheetModalProvider>
                    <StatusBar style="dark" />
                    {/* 온보딩 상태를 받지 못하면 홈·온보딩 어느 쪽도 열지 않고 다시 시도하게 한다. */}
                    {isLoggedIn && onboardingCheckFailed ? (
                        <OnboardingCheckErrorScreen />
                    ) : (
                        <Stack screenOptions={{ headerShown: false }}>
                            {/* 로그인한 사용자만 접근. 비로그인 상태면 로그인 화면으로 보낸다. */}
                            <Stack.Protected guard={isLoggedIn && !needsOnboarding}>
                                <Stack.Screen name="(tabs)" />
                                {/* 가운데 에이전트 버튼: 아래에서 올라오는 전체 화면, 뒤로 가기로 닫힘 */}
                                <Stack.Screen
                                    name="agent"
                                    options={{
                                        presentation: 'fullScreenModal',
                                        animation: 'slide_from_bottom',
                                    }}
                                />
                                <Stack.Screen name="block/[blockId]" />
                                {/* 목표 지키기: 블록 상세에 들어올 때 늦어지는 목표형이면 상세 위에 뜬다. */}
                                <Stack.Screen name="goal-guard/[blockId]" />
                                {/* 금융상품 비교: 목표 달성 시트의 '이 금액에 맞는 예·적금 보기'에서 연다. */}
                                <Stack.Screen name="product-compare/[blockId]" />
                                <Stack.Screen name="allocation/[waitingFundId]" />
                                {/* 마이 · 설정: 홈 상단의 마이 아이콘에서 연다. */}
                                <Stack.Screen name="mypage" />
                                <Stack.Screen name="notification-settings" />
                                {/* 마이 '블록 구성 다시 하기' */}
                                <Stack.Screen name="block-setup" />
                                {/* 알림함: 홈 종 아이콘에서 연다. 13-1 이상 징후 상세는 소진 속도 알림에서 연다. */}
                                <Stack.Screen name="notifications/index" />
                                <Stack.Screen name="notifications/[notificationId]" />
                            </Stack.Protected>
                            {/* 가입 직후: 온보딩을 마치기 전까지는 홈 대신 온보딩만 연다. */}
                            <Stack.Protected guard={isLoggedIn && needsOnboarding}>
                                <Stack.Screen name="onboarding/connect" />
                                <Stack.Screen name="onboarding/tutorial" />
                                <Stack.Screen name="onboarding/blocks" />
                            </Stack.Protected>
                            {/* 로그인한 상태면 로그인 화면 대신 홈으로 보낸다. */}
                            <Stack.Protected guard={!isLoggedIn}>
                                <Stack.Screen name="(auth)/login" />
                                <Stack.Screen name="(auth)/sign-up" />
                                <Stack.Screen name="(auth)/agreement" />
                            </Stack.Protected>
                            <Stack.Screen name="dev/components" />
                        </Stack>
                    )}
                    {/* 공통 팝업: showDialog로 부른 팝업을 순서대로 하나씩 띄운다. */}
                    <DialogHost />
                </BottomSheetModalProvider>
            </QueryClientProvider>
        </GestureHandlerRootView>
    );
}
