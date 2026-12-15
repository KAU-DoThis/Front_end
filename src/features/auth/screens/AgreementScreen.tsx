import { Redirect, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, View } from 'react-native';

import { useSaveSignUpConsentsMutation } from '@/features/auth/api/useSaveSignUpConsentsMutation';
import { AGREEMENT_ITEMS, AgreementList } from '@/features/auth/components/AgreementList';
import { BackButton } from '@/features/auth/components/BackButton';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useSignUpStore } from '@/features/auth/stores/signUpStore';
import type { LoginResponse } from '@/features/auth/types/auth';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';

const LOCK_ICON = require('@/assets/icons/auth-lock.png');

/** 가입 후 마무리 단계 중 실패한 곳 */
type FinishError = 'consent' | 'login';

/**
 * 00-2 약관 동의: 넘겨받은 토큰(signedUpTokens)으로 동의를 저장한 뒤 로그인한다.
 * 로그인 상태로 바뀌면 이 화면이 사라지므로, 동의 저장은 로그인보다 먼저 한다.
 * 이메일은 가입·인증 후 로그인으로, 카카오는 서버가 바로 가입시켜 토큰을 받아 온다.
 */
export function AgreementScreen() {
    // 화면을 나갔다 다시 들어와도 동의 선택이 남도록 store에 둔다.
    const agreements = useSignUpStore((state) => state.agreements);
    const setAgreements = useSignUpStore((state) => state.setAgreements);
    const signedUpTokens = useSignUpStore((state) => state.signedUpTokens);
    const login = useAuthStore((state) => state.login);
    const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

    const { mutateAsync: saveConsents } = useSaveSignUpConsentsMutation();
    // 동의 저장·로그인이 끝날 때까지는 다시 누르지 못하게 한다.
    const [isSubmitting, setIsSubmitting] = useState(false);
    // 동의 저장은 됐는데 로그인이 실패하면, 다시 누를 때 로그인만 다시 한다.
    const [isConsentSaved, setIsConsentSaved] = useState(false);
    const [finishError, setFinishError] = useState<FinishError | null>(null);

    // 저장 중에는 Android 뒤로 가기를 막는다. (도중에 나가도 요청이 끝나면 로그인되어 홈으로 튄다)
    useEffect(() => {
        if (!isSubmitting) return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
        return () => subscription.remove();
    }, [isSubmitting]);

    const hasRequiredAgreements = AGREEMENT_ITEMS.every(
        ({ type, isRequired }) => !isRequired || agreements[type],
    );
    const submitErrorMessage =
        finishError === 'consent'
            ? '가입은 완료됐지만 동의를 저장하지 못했어요. 다시 눌러 주세요'
            : finishError === 'login'
              ? '가입은 완료됐지만 로그인하지 못했어요. 다시 눌러 주세요'
              : undefined;

    if (isLoggedIn) {
        return null;
    }

    // 가입·인증(또는 카카오 로그인)을 마치지 않고 들어오면 처음부터 다시 입력받는다.
    if (!signedUpTokens) {
        return <Redirect href="/sign-up" />;
    }

    const finishSignUp = async (tokens: LoginResponse) => {
        setIsSubmitting(true);
        setFinishError(null);
        try {
            if (!isConsentSaved) {
                try {
                    await saveConsents({ agreements, accessToken: tokens.accessToken });
                    setIsConsentSaved(true);
                } catch {
                    setFinishError('consent');
                    return;
                }
            }
            try {
                // 서버 온보딩 상태(동의 저장 후 LINK)를 보고 온보딩(계좌 연동 → 블록 구성)으로 보낸다.
                await login(tokens.accessToken, tokens.refreshToken);
            } catch {
                setFinishError('login');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = () => {
        if (!hasRequiredAgreements || isSubmitting) return;
        // 로그인 상태가 바뀌면 루트 레이아웃이 온보딩으로 보내고, 가입 입력값은 SignUpScreen이 지운다.
        finishSignUp(signedUpTokens);
    };

    return (
        <Screen>
            {/* 저장 중에는 iOS 스와이프 뒤로 가기를 막는다. */}
            <Stack.Screen options={{ gestureEnabled: !isSubmitting }} />
            <View className="px-3">
                <BackButton disabled={isSubmitting} />
            </View>
            <ScrollView contentContainerClassName="grow px-5 pb-6 pt-5">
                <View className="gap-2">
                    <AppText className="font-bold text-24">
                        {'핀트리스를 쓰려면\n동의가 필요해요'}
                    </AppText>
                    <AppText className="text-15 text-ink-sub">
                        계좌·카드 거래를 가져와 블록에 반영하려면 아래 내용에 동의해야 해요.
                    </AppText>
                </View>

                <View className="mt-6">
                    {/* TODO: 약관 본문이 나오면 onPressDetail로 약관 보기 화면을 연결한다. (그전에는 화살표를 숨긴다) */}
                    <AgreementList
                        value={agreements}
                        onChange={setAgreements}
                        // 동의를 저장한 뒤에는 바꾸지 못하게 잠근다. (들어올 때부터 가입돼 있어 가입 여부로는 잠그지 않는다)
                        disabled={isSubmitting || isConsentSaved}
                    />
                </View>

                <View className="mt-6 flex-row gap-2 rounded-12 bg-surface-neutral px-4 py-3.5">
                    <Image source={LOCK_ICON} className="mt-px h-4 w-4" />
                    <AppText className="flex-1 text-13">
                        가져온 금융 정보는 블록 계산과 분석에만 써요. 다른 곳에 팔거나 넘기지
                        않아요.
                    </AppText>
                </View>

                <View className="mt-auto gap-3 pt-10">
                    {submitErrorMessage && (
                        <AppText
                            className="text-center text-12 text-danger-text"
                            accessibilityLiveRegion="polite"
                        >
                            {submitErrorMessage}
                        </AppText>
                    )}
                    <Button
                        title="동의하고 계속"
                        loadingTitle="저장 중"
                        isLoading={isSubmitting}
                        disabled={!hasRequiredAgreements}
                        onPress={handleSubmit}
                    />
                </View>
            </ScrollView>
        </Screen>
    );
}
