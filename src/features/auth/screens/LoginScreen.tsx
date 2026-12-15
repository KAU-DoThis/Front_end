import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { useKakaoLoginMutation } from '@/features/auth/api/useKakaoLoginMutation';
import { useLoginMutation } from '@/features/auth/api/useLoginMutation';
import { KakaoLoginCanceledError } from '@/features/auth/lib/kakaoSdk';
import { useSignUpStore } from '@/features/auth/stores/signUpStore';
import { AUTH_ERROR_CODE } from '@/features/auth/types/auth';
import { cn } from '@/lib/cn';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { ApiError } from '@/shared/types/api';
import { showDialog } from '@/shared/components/ui/Dialog';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGO_IMAGE = require('@/assets/images/auth-logo.png');
const KAKAO_ICON = require('@/assets/icons/auth-kakao.png');

function getLoginErrorMessage(error: Error) {
    if (error instanceof ApiError) {
        if (error.code === AUTH_ERROR_CODE.INVALID_CREDENTIALS) {
            return '이메일 또는 비밀번호가 맞지 않아요';
        }
        if (error.code === AUTH_ERROR_CODE.ACCOUNT_LOCKED) {
            return '로그인에 5번 실패해서 10분 동안 잠겼어요. 잠시 후 다시 시도해 주세요';
        }
    }
    return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요';
}

/** 카카오 로그인 실패 안내. 서버가 거절한 이유가 있으면 그에 맞게 알린다. */
function getKakaoLoginErrorDialog(error: Error) {
    if (error instanceof ApiError) {
        if (error.code === AUTH_ERROR_CODE.KAKAO_EMAIL_REQUIRED) {
            return {
                title: '이메일 제공 동의가 필요해요',
                message: '다시 카카오로 시작하고, 동의 화면에서 이메일 제공에 동의해 주세요',
            };
        }
        if (error.code === AUTH_ERROR_CODE.EMAIL_ALREADY_EXISTS) {
            return {
                title: '이미 가입된 이메일이에요',
                message: '이 카카오 계정의 이메일로 가입한 계정이 있어요. 이메일로 로그인해 주세요',
            };
        }
        if (error.code === AUTH_ERROR_CODE.USER_NOT_FOUND) {
            return {
                title: '탈퇴한 계정이에요',
                message: '이 카카오 계정은 탈퇴 처리되어 로그인할 수 없어요',
            };
        }
    }
    return { title: '로그인하지 못했어요', message: '잠시 후 다시 시도해 주세요' };
}

interface SocialButtonProps {
    title: string;
    icon: number;
    iconClassName: string;
    className: string;
    textClassName: string;
    /** 로그인 요청 중에는 눌리지 않고 흐리게 보인다. */
    disabled?: boolean;
    onPress: () => void;
}

// 56 · 16 · 16 Bold, 아이콘은 왼쪽에 두고 글자는 가운데
function SocialButton({
    title,
    icon,
    iconClassName,
    className,
    textClassName,
    disabled = false,
    onPress,
}: SocialButtonProps) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            className={cn(
                'h-14 justify-center rounded-16 px-6 active:opacity-80',
                disabled && 'opacity-50',
                className,
            )}
            onPress={onPress}
        >
            <Image source={icon} className={cn('absolute left-6', iconClassName)} />
            <AppText className={cn('text-center font-bold text-16', textClassName)}>
                {title}
            </AppText>
        </Pressable>
    );
}

export function LoginScreen() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isEmailTouched, setIsEmailTouched] = useState(false);

    const { mutate: login, isPending, error, reset } = useLoginMutation();
    // 카카오 오류는 비밀번호 칸이 아니라 다이얼로그로 알린다.
    const { mutate: kakaoLogin, isPending: isKakaoPending } = useKakaoLoginMutation();

    const setSignUpTokens = useSignUpStore((state) => state.setSignedUpTokens);
    const setSignUpCredentials = useSignUpStore((state) => state.setCredentials);
    const resetSignUp = useSignUpStore((state) => state.reset);

    // 카카오 버튼으로 약관 화면에 갔다가 로그인하면 이 화면이 사라진다. 넘겨 둔 토큰을 지운다.
    useEffect(() => resetSignUp, [resetSignUp]);

    const trimmedEmail = email.trim();
    const isEmailValid = EMAIL_REGEX.test(trimmedEmail);
    const showEmailError = isEmailTouched && trimmedEmail.length > 0 && !isEmailValid;
    const canSubmit = isEmailValid && password.length > 0;
    // 이메일 로그인과 소셜 로그인 요청이 같이 나가지 않도록 하나라도 진행 중이면 둘 다 막는다.
    const isAnyLoginPending = isPending || isKakaoPending;

    const handleChangeEmail = (value: string) => {
        setEmail(value);
        if (error) reset();
    };

    const handleChangePassword = (value: string) => {
        setPassword(value);
        if (error) reset();
    };

    const handleLogin = () => {
        if (!canSubmit || isAnyLoginPending) return;

        login(
            { email: trimmedEmail, password },
            {
                onSuccess: ({ accessToken, refreshToken, needsConsent }) => {
                    if (!needsConsent) {
                        router.replace('/');
                        return;
                    }
                    // 인증까지 마치고 약관 화면에서 나간 계정. 동의만 저장하면 된다.
                    resetSignUp();
                    setSignUpTokens({ accessToken, refreshToken });
                    router.push('/agreement');
                },
                onError: (loginError) => {
                    if (
                        !(loginError instanceof ApiError) ||
                        loginError.code !== AUTH_ERROR_CODE.EMAIL_NOT_VERIFIED
                    ) {
                        return;
                    }
                    // 가입만 하고 인증하지 않은 계정. 서버가 새 인증번호를 보냈으니 가입 화면 인증번호 단계로 보낸다.
                    reset();
                    resetSignUp();
                    setSignUpCredentials(trimmedEmail, password);
                    router.push('/sign-up');
                },
            },
        );
    };

    const handleSignUp = () => {
        // 카카오 버튼으로 약관 화면에 갔다 돌아왔으면 그때 받은 토큰과 고른 동의가 남지 않게 비운다.
        resetSignUp();
        router.push('/sign-up');
    };

    // 카카오로 로그인한다. 서버는 처음이면 카카오 이메일로 바로 가입시킨다.
    // 약관 동의 전이면 약관 화면에서 동의를 저장한 뒤 로그인하고, 아니면 서버 온보딩 상태에 따라 온보딩이나 홈으로 간다.
    const handleKakaoLogin = () => {
        if (isAnyLoginPending) return;

        kakaoLogin(undefined, {
            onSuccess: ({ accessToken, refreshToken, needsConsent }) => {
                if (!needsConsent) {
                    router.replace('/');
                    return;
                }
                // 가입은 서버에서 끝났으니, 약관 화면은 가입 요청 없이 이 토큰으로 동의만 저장한다.
                resetSignUp();
                setSignUpTokens({ accessToken, refreshToken });
                router.push('/agreement');
            },
            onError: (kakaoError) => {
                if (kakaoError instanceof KakaoLoginCanceledError) return;
                showDialog(getKakaoLoginErrorDialog(kakaoError));
            },
        });
    };

    return (
        <Screen>
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerClassName="grow gap-6 px-6 pb-10 pt-16"
                    keyboardShouldPersistTaps="handled"
                >
                    <View className="items-center gap-3 px-6">
                        <Image source={LOGO_IMAGE} />
                        <AppText className="font-semibold text-30">핀트리스</AppText>
                        <AppText className="text-12 text-ink-sub">
                            목적별로 나눠 쌓는 내 돈, 블록으로 한눈에
                        </AppText>
                    </View>

                    <View className="gap-1.5 p-2.5">
                        <Input
                            className="py-2.5"
                            label="이메일"
                            placeholder="name@email.com"
                            value={email}
                            onChangeText={handleChangeEmail}
                            onBlur={() => setIsEmailTouched(true)}
                            errorMessage={
                                showEmailError ? '이메일 형식을 확인해 주세요' : undefined
                            }
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoComplete="email"
                            textContentType="emailAddress"
                            returnKeyType="next"
                        />
                        <Input
                            className="py-2.5"
                            label="비밀번호"
                            placeholder="비밀번호"
                            value={password}
                            onChangeText={handleChangePassword}
                            errorMessage={error ? getLoginErrorMessage(error) : undefined}
                            secureTextEntry
                            autoComplete="current-password"
                            textContentType="password"
                            returnKeyType="done"
                            onSubmitEditing={handleLogin}
                        />
                        <Button
                            title="로그인"
                            loadingTitle="로그인 중"
                            isLoading={isPending}
                            disabled={!canSubmit || isKakaoPending}
                            onPress={handleLogin}
                        />
                    </View>

                    <View className="gap-2.5">
                        <Pressable
                            accessibilityRole="link"
                            className="h-10 flex-row items-center justify-center"
                            onPress={handleSignUp}
                        >
                            <AppText className="text-13 text-ink-sub">아직 계정이 없나요? </AppText>
                            <AppText className="font-bold text-13 text-ink-sub">
                                이메일로 회원가입
                            </AppText>
                        </Pressable>
                        <View className="h-10 flex-row items-center gap-3">
                            <View className="h-px flex-1 bg-line" />
                            <AppText className="text-12 text-ink-disabled">또는</AppText>
                            <View className="h-px flex-1 bg-line" />
                        </View>
                    </View>

                    <View className="gap-3 p-2.5">
                        <SocialButton
                            title="카카오로 시작하기"
                            icon={KAKAO_ICON}
                            iconClassName="h-6 w-6.5"
                            className="bg-kakao"
                            textClassName="text-kakao-label"
                            disabled={isAnyLoginPending}
                            onPress={handleKakaoLogin}
                        />
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}
