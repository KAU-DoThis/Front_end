import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { useMutation } from '@tanstack/react-query';

import { login } from '@/features/auth/api/authApi';
import { useSignUpMutation } from '@/features/auth/api/useSignUpMutation';
import { useVerifyEmailMutation } from '@/features/auth/api/useVerifyEmailMutation';
import { BackButton } from '@/features/auth/components/BackButton';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { useSignUpStore } from '@/features/auth/stores/signUpStore';
import { AUTH_ERROR_CODE } from '@/features/auth/types/auth';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { ApiError } from '@/shared/types/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// TODO: 비밀번호 규칙이 명세에 나오면 맞춘다. (지금은 8~20자, 영문·숫자·특수문자 포함으로 가정)
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{8,20}$/;

const CODE_LENGTH = 6;

/** 인증번호 유효 시간 (서버 10분) */
const CODE_TTL_SECONDS = 10 * 60;

// 입력칸 옆 버튼은 입력칸 높이(56)·모서리(12)에 맞춘다.
const FIELD_BUTTON_CLASS = 'h-14 rounded-12';

function formatRemaining(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * 새 인증번호 받기. 서버는 인증 전 계정이 로그인하면 AUTH_EMAIL_NOT_VERIFIED로 막고 새 번호를 보낸다.
 * 번호를 보냈으면 null, 그사이 인증이 끝나 로그인됐으면 토큰을 준다.
 */
async function resendCode(body: { email: string; password: string }) {
    try {
        return await login(body);
    } catch (error) {
        if (hasErrorCode(error as Error, AUTH_ERROR_CODE.EMAIL_NOT_VERIFIED)) return null;
        throw error;
    }
}

function hasErrorCode(error: Error | null, code: string) {
    return error instanceof ApiError && error.code === code;
}

/**
 * 00-1 회원가입: 이메일·비밀번호 입력 → 가입(서버가 인증번호 메일 발송) → 인증번호 확인 → 로그인 → 약관 동의
 * 로그인 화면에서 인증 전 계정으로 들어오면 이메일·비밀번호가 채워진 채 인증번호 단계부터 시작한다.
 */
export function SignUpScreen() {
    // 로그인 화면에서 넘어온 인증 전 계정 (보통 가입은 빈 값)
    const pendingEmail = useSignUpStore((state) => state.email);
    const pendingPassword = useSignUpStore((state) => state.password);
    const setSignedUpTokens = useSignUpStore((state) => state.setSignedUpTokens);
    const resetSignUp = useSignUpStore((state) => state.reset);

    const [email, setEmail] = useState(pendingEmail);
    const [code, setCode] = useState('');
    const [password, setPassword] = useState(pendingPassword);
    const [passwordConfirm, setPasswordConfirm] = useState(pendingPassword);
    const [isEmailTouched, setIsEmailTouched] = useState(false);
    const [isPasswordTouched, setIsPasswordTouched] = useState(false);
    /** 가입해서 인증번호를 보낸 이메일. 있으면 인증번호 단계다. */
    const [codeSentEmail, setCodeSentEmail] = useState<string | null>(pendingEmail || null);

    const signUp = useSignUpMutation();
    const verify = useVerifyEmailMutation();
    const resend = useMutation({ mutationFn: resendCode });
    // 인증을 마친 뒤 토큰을 받는 로그인. 약관 동의를 저장한 뒤에 로그인 상태로 바꾸려고 토큰만 받는다.
    const enter = useMutation({ mutationFn: login });
    const countdown = useCountdown(CODE_TTL_SECONDS);
    const { restart: restartCountdown } = countdown;

    // 가입 흐름을 벗어나면(뒤로 가기, 가입 후 로그인) 입력값과 토큰을 지운다.
    useEffect(() => resetSignUp, [resetSignUp]);

    // 로그인 화면에서 넘어왔으면 서버가 방금 새 번호를 보냈다.
    useEffect(() => {
        if (pendingEmail) restartCountdown();
    }, [pendingEmail, restartCountdown]);

    const trimmedEmail = email.trim();
    const isEmailValid = EMAIL_REGEX.test(trimmedEmail);
    const isCodeSent = codeSentEmail !== null;
    const isEmailVerified = verify.isSuccess;
    // 서버가 만료라고 답한 경우도 타이머가 끝난 것과 똑같이 막는다.
    const isServerCodeExpired = hasErrorCode(
        verify.error,
        AUTH_ERROR_CODE.VERIFICATION_CODE_EXPIRED,
    );
    const isCodeExpired =
        isCodeSent && !isEmailVerified && (countdown.isFinished || isServerCodeExpired);
    const isPasswordValid = PASSWORD_REGEX.test(password);
    const isPasswordConfirmed = passwordConfirm.length > 0 && passwordConfirm === password;
    const canSignUp = !isCodeSent && isEmailValid && isPasswordValid && isPasswordConfirmed;
    const isVerifying = verify.isPending || enter.isPending;

    const emailErrorMessage = hasErrorCode(signUp.error, AUTH_ERROR_CODE.EMAIL_ALREADY_EXISTS)
        ? '이미 가입된 이메일이에요. 로그인해 주세요'
        : signUp.error
          ? '가입하지 못했어요. 잠시 후 다시 시도해 주세요'
          : resend.error
            ? '인증번호를 다시 보내지 못했어요. 잠시 후 다시 시도해 주세요'
            : isEmailTouched && trimmedEmail.length > 0 && !isEmailValid
              ? '이메일 형식을 확인해 주세요'
              : undefined;
    const emailHelperText = isEmailVerified
        ? '이메일 인증을 마쳤어요'
        : isCodeSent
          ? '인증번호를 보냈어요. 메일함을 확인해 주세요'
          : undefined;
    const codeErrorMessage = isCodeExpired
        ? '인증번호가 만료됐어요. 다시 받아 주세요'
        : hasErrorCode(verify.error, AUTH_ERROR_CODE.INVALID_VERIFICATION_CODE)
          ? '인증번호가 맞지 않아요. 다시 확인해 주세요'
          : verify.error
            ? '인증하지 못했어요. 잠시 후 다시 시도해 주세요'
            : enter.error
              ? '인증은 마쳤지만 로그인하지 못했어요. 다시 눌러 주세요'
              : undefined;
    const passwordErrorMessage =
        isPasswordTouched && password.length > 0 && !isPasswordValid
            ? '영문, 숫자, 특수문자를 포함해 8~20자로 입력해 주세요'
            : undefined;
    const passwordConfirmErrorMessage =
        passwordConfirm.length > 0 && !isPasswordConfirmed
            ? '비밀번호가 일치하지 않아요'
            : undefined;

    const handleChangeEmail = (value: string) => {
        setEmail(value);
        if (signUp.error) signUp.reset();
    };

    // 인증까지 마친 계정으로 토큰을 받아 약관 화면으로 간다.
    const goToAgreement = (tokens: { accessToken: string; refreshToken: string }) => {
        setSignedUpTokens(tokens);
        router.push('/agreement');
    };

    const handleSignUp = () => {
        if (!canSignUp || signUp.isPending) return;
        signUp.mutate(
            { email: trimmedEmail, password },
            {
                onSuccess: () => {
                    setCodeSentEmail(trimmedEmail);
                    setCode('');
                    countdown.restart();
                },
            },
        );
    };

    const handleResendCode = () => {
        if (!codeSentEmail || resend.isPending || isEmailVerified) return;
        verify.reset();
        resend.mutate(
            { email: codeSentEmail, password },
            {
                onSuccess: (tokens) => {
                    if (tokens) {
                        goToAgreement(tokens);
                        return;
                    }
                    setCode('');
                    countdown.restart();
                },
            },
        );
    };

    const handleChangeCode = (value: string) => {
        setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH));
        // 만료 오류는 '다시 받기' 전까지 남겨 둔다. 그 밖의 오류는 다시 입력하면 지운다.
        if (verify.error && !isServerCodeExpired) verify.reset();
    };

    const enterAfterVerify = (verifiedEmail: string) => {
        enter.mutate({ email: verifiedEmail, password }, { onSuccess: goToAgreement });
    };

    const handleVerify = () => {
        if (!codeSentEmail || isVerifying) return;
        // 인증은 됐는데 로그인만 실패했으면 다시 인증하지 않고 로그인만 한다. (쓴 번호는 다시 못 쓴다)
        if (isEmailVerified) {
            enterAfterVerify(codeSentEmail);
            return;
        }
        if (code.length !== CODE_LENGTH || isCodeExpired) return;
        verify.mutate(
            { email: codeSentEmail, code },
            { onSuccess: () => enterAfterVerify(codeSentEmail) },
        );
    };

    return (
        <Screen>
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View className="px-3">
                    <BackButton />
                </View>
                <ScrollView
                    contentContainerClassName="grow gap-6 px-5 pb-10 pt-3"
                    keyboardShouldPersistTaps="handled"
                >
                    <View className="gap-2 pb-2">
                        <AppText className="font-bold text-24">이메일로 시작하기</AppText>
                        <AppText className="text-15 text-ink-sub">
                            계정을 만들고 블록을 쌓아 보세요
                        </AppText>
                    </View>

                    <View className="gap-6">
                        <View className="gap-3">
                            <Input
                                label="이메일"
                                placeholder="name@email.com"
                                value={email}
                                onChangeText={handleChangeEmail}
                                onBlur={() => setIsEmailTouched(true)}
                                errorMessage={emailErrorMessage}
                                helperText={emailHelperText}
                                // 가입 요청을 보낸 뒤에는 그 이메일로 인증해야 하므로 잠근다. (바꾸려면 뒤로 가서 다시 가입)
                                disabled={signUp.isPending || isCodeSent}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoComplete="email"
                                textContentType="emailAddress"
                                returnKeyType="next"
                                accessory={
                                    isCodeSent ? (
                                        <Button
                                            title={isEmailVerified ? '인증 완료' : '다시 받기'}
                                            loadingTitle="보내는 중"
                                            variant="secondary"
                                            size="md"
                                            className={FIELD_BUTTON_CLASS}
                                            isLoading={resend.isPending}
                                            disabled={isEmailVerified || isVerifying}
                                            onPress={handleResendCode}
                                        />
                                    ) : undefined
                                }
                            />

                            {isCodeSent && (
                                <View className="gap-2">
                                    <Input
                                        accessibilityLabel="인증번호"
                                        placeholder="인증번호 6자리"
                                        value={code}
                                        onChangeText={handleChangeCode}
                                        errorMessage={codeErrorMessage}
                                        keyboardType="number-pad"
                                        maxLength={CODE_LENGTH}
                                        autoComplete="one-time-code"
                                        textContentType="oneTimeCode"
                                        autoFocus
                                        returnKeyType="done"
                                        onSubmitEditing={handleVerify}
                                        accessory={
                                            <Button
                                                title="확인"
                                                loadingTitle="확인 중"
                                                size="md"
                                                className={FIELD_BUTTON_CLASS}
                                                isLoading={isVerifying}
                                                disabled={
                                                    !isEmailVerified &&
                                                    (code.length !== CODE_LENGTH || isCodeExpired)
                                                }
                                                onPress={handleVerify}
                                            />
                                        }
                                    />
                                    {!isCodeExpired && !isEmailVerified && (
                                        <AppText
                                            className="text-13 text-ink-sub"
                                            accessibilityLabel={`남은 시간 ${Math.floor(countdown.remainingSeconds / 60)}분 ${countdown.remainingSeconds % 60}초`}
                                        >
                                            {`남은 시간 ${formatRemaining(countdown.remainingSeconds)}`}
                                        </AppText>
                                    )}
                                </View>
                            )}
                        </View>

                        <Input
                            label="비밀번호"
                            placeholder="영문, 숫자, 특수문자 포함 8~20자"
                            value={password}
                            onChangeText={setPassword}
                            onBlur={() => setIsPasswordTouched(true)}
                            errorMessage={passwordErrorMessage}
                            helperText={isPasswordValid ? '사용할 수 있는 비밀번호에요' : undefined}
                            // 가입한 뒤에는 이 비밀번호로 로그인하므로 바꾸지 못하게 잠근다.
                            disabled={signUp.isPending || isCodeSent}
                            secureTextEntry
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="next"
                        />
                        <Input
                            label="비밀번호 확인"
                            placeholder="비밀번호를 한 번 더 입력해 주세요"
                            value={passwordConfirm}
                            onChangeText={setPasswordConfirm}
                            errorMessage={passwordConfirmErrorMessage}
                            disabled={signUp.isPending || isCodeSent}
                            secureTextEntry
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="done"
                        />
                    </View>

                    {!isCodeSent && (
                        <Button
                            title="가입하고 인증번호 받기"
                            loadingTitle="가입 중"
                            className="mt-auto"
                            isLoading={signUp.isPending}
                            disabled={!canSignUp}
                            onPress={handleSignUp}
                        />
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}
