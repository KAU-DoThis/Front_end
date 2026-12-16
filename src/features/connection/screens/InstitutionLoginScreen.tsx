import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    View,
} from 'react-native';

import { useLinkInstitutionMutation } from '@/features/connection/api/useLinkInstitutionMutation';
import { useSupportedInstitutionsQuery } from '@/features/connection/api/useSupportedInstitutionsQuery';
import {
    toFullName,
    withEun,
    WITHDRAW_ACCOUNT_REQUIRED_CODES,
} from '@/features/connection/constants/institutions';
import { useConnectionFlowStore } from '@/features/connection/stores/connectionFlowStore';
import { CONNECTION_ERROR_CODE, type Institution } from '@/features/connection/types/connection';
import { cn } from '@/lib/cn';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { Input } from '@/shared/components/ui/Input';
import { InstitutionLogo } from '@/shared/components/ui/InstitutionLogo';
import { ApiError } from '@/shared/types/api';
import { colors } from '@/styles/tokens';

const BIRTH_DATE_REGEX = /^\d{6}$/;
/** 서버 검증과 같은 숫자 6~20자리 */
const WITHDRAW_ACCOUNT_NO_REGEX = /^\d{6,20}$/;
const TOAST_MS = 3_000;

interface InstitutionLoginScreenProps {
    /** 위쪽 'N / 전체' 진행 표시. 마이 > 추가 연결처럼 한 곳만 연결할 때는 끈다. */
    showProgress?: boolean;
    /** 마지막 기관까지 끝나면 부른다. 결과는 connectionFlowStore에 있다. */
    onFinish: () => void;
    /** 뒤로 가기 (기관 고르기로) */
    onBack: () => void;
    /** 금융거래정보 조회 동의가 없어 연동할 수 없을 때 */
    onConsentRequired: () => void;
}

/** 00-4a 기관 로그인 (고른 기관 중 아직 연결 안 된 곳마다 한 번씩) */
export function InstitutionLoginScreen({
    showProgress = true,
    onFinish,
    onBack,
    onConsentRequired,
}: InstitutionLoginScreenProps) {
    const queue = useConnectionFlowStore((state) => state.queue);
    const index = useConnectionFlowStore((state) => state.index);
    const institution = queue[index];

    // 마지막 기관까지 끝나면 다음 단계로
    useEffect(() => {
        if (queue.length > 0 && !institution) onFinish();
    }, [queue.length, institution, onFinish]);

    if (!institution) return <Screen>{null}</Screen>;

    return (
        // 기관이 바뀌면 입력값·오류를 처음부터 (생년월일만 store에서 미리 채운다)
        <InstitutionLoginForm
            key={`${index}-${institution.code}`}
            institution={institution}
            progress={showProgress ? `${index + 1} / ${queue.length}` : null}
            onBack={onBack}
            onConsentRequired={onConsentRequired}
        />
    );
}

interface InstitutionLoginFormProps {
    institution: Institution;
    progress: string | null;
    onBack: () => void;
    onConsentRequired: () => void;
}

function InstitutionLoginForm({
    institution,
    progress,
    onBack,
    onConsentRequired,
}: InstitutionLoginFormProps) {
    const savedBirthDate = useConnectionFlowStore((state) => state.birthDate);
    const setSavedBirthDate = useConnectionFlowStore((state) => state.setBirthDate);
    const recordResult = useConnectionFlowStore((state) => state.recordResult);

    const [loginId, setLoginId] = useState('');
    const [password, setPassword] = useState('');
    const [birthDate, setBirthDate] = useState(savedBirthDate);
    const [isBirthDateTouched, setIsBirthDateTouched] = useState(false);
    const [withdrawAccountNo, setWithdrawAccountNo] = useState('');
    const [withdrawPassword, setWithdrawPassword] = useState('');
    /** 아이디·비밀번호가 틀렸을 때. 기관이 보낸 문구가 없으면 message는 null */
    const [authFailure, setAuthFailure] = useState<{ message: string | null } | null>(null);
    const [isUnavailable, setIsUnavailable] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const supported = useSupportedInstitutionsQuery();
    const link = useLinkInstitutionMutation();
    const isPending = link.isPending;

    const fullName = toFullName(institution);
    const isCard = institution.type === 'CARD';
    const needsWithdrawAccount = WITHDRAW_ACCOUNT_REQUIRED_CODES.has(institution.code);
    // 서버 목록에 없는 기관은 로그인 없이 준비 중 화면 (목록을 못 받았으면 서버 응답으로 판단)
    const isSupported =
        !supported.data ||
        supported.data.institutions.some(
            ({ institutionCode }) => institutionCode === institution.code,
        );
    const showUnavailable = isUnavailable || !isSupported;

    // 연결 중에는 Android 뒤로 가기를 막는다.
    useEffect(() => {
        if (!isPending) return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
        return () => subscription.remove();
    }, [isPending]);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), TOAST_MS);
        return () => clearTimeout(timer);
    }, [toast]);

    const isBirthDateValid = BIRTH_DATE_REGEX.test(birthDate);
    const isWithdrawAccountValid =
        !needsWithdrawAccount ||
        (WITHDRAW_ACCOUNT_NO_REGEX.test(withdrawAccountNo) && withdrawPassword !== '');
    const canSubmit =
        loginId.trim() !== '' &&
        password !== '' &&
        isBirthDateValid &&
        isWithdrawAccountValid &&
        !isPending;
    const birthDateError =
        isBirthDateTouched && birthDate !== '' && !isBirthDateValid
            ? '생년월일 6자리를 입력해 주세요'
            : undefined;

    const handleSubmit = () => {
        if (!canSubmit) return;
        setAuthFailure(null);
        setToast(null);
        setSavedBirthDate(birthDate);
        link.mutate(
            {
                institution: { institutionCode: institution.code, type: institution.type },
                credentials: {
                    loginId: loginId.trim(),
                    password,
                    birthDate,
                    ...(needsWithdrawAccount && {
                        withdrawAccount: {
                            accountNo: withdrawAccountNo,
                            password: withdrawPassword,
                        },
                    }),
                },
            },
            {
                onSuccess: (outcome) => {
                    if (outcome.status === 'CONNECTED') {
                        recordResult({ connected: true });
                        return;
                    }
                    setPassword('');
                    setWithdrawPassword('');
                    if (outcome.status === 'AUTH_FAILED') {
                        setAuthFailure({ message: outcome.institutionMessage });
                        return;
                    }
                    setIsUnavailable(true);
                },
                onError: (error) => {
                    setPassword('');
                    setWithdrawPassword('');
                    if (
                        error instanceof ApiError &&
                        error.code === CONNECTION_ERROR_CODE.CONSENT_REQUIRED
                    ) {
                        onConsentRequired();
                        return;
                    }
                    setToast('연결을 준비하지 못했어요. 잠시 후 다시 시도해 주세요');
                },
                // 비밀번호가 담긴 요청 값을 남기지 않는다.
                onSettled: () => link.reset(),
            },
        );
    };

    const handleSkip = () => {
        recordResult({ connected: false, message: authFailure?.message ?? null });
    };

    const header = (
        <View className="h-11 flex-row items-center justify-between px-3">
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="뒤로 가기"
                accessibilityState={{ disabled: isPending }}
                disabled={isPending}
                onPress={onBack}
                className={cn('h-11 w-11 items-center justify-center', isPending && 'opacity-40')}
            >
                <Icon name="chevron-left" size={22} />
            </Pressable>
            {progress && <AppText className="px-2 text-13 text-ink-sub">{progress}</AppText>}
        </View>
    );

    const institutionLabel = (
        <View className="flex-row items-center gap-2">
            <InstitutionLogo code={institution.code} />
            <AppText className="font-semibold text-15">{fullName}</AppText>
        </View>
    );

    if (showUnavailable) {
        return (
            <Screen>
                {header}
                <View className="flex-1 px-5 pb-6 pt-3">
                    {institutionLabel}
                    <AppText className="mt-4 font-bold text-24">
                        {isCard ? '아직 준비 중인\n카드사예요' : '아직 준비 중인\n은행이에요'}
                    </AppText>
                    <View className="mt-6 items-center gap-2 rounded-16 bg-surface-neutral px-5 py-8">
                        <View className="h-9 w-9 items-center justify-center rounded-full border-2 border-ink-sub">
                            <AppText className="font-bold text-17 text-ink-sub">!</AppText>
                        </View>
                        <AppText className="text-center font-bold text-15">
                            {`${withEun(fullName)} 연결을 준비하고 있어요`}
                        </AppText>
                        <AppText className="text-center text-13 text-ink-sub">
                            {`곧 연결할 수 있게 준비 중이에요.\n이 ${isCard ? '카드사' : '은행'}은 빼고 나머지로 계속할게요.`}
                        </AppText>
                    </View>
                    <Button
                        title="다음으로"
                        className="mt-auto"
                        onPress={() => recordResult({ connected: false, message: null })}
                    />
                </View>
            </Screen>
        );
    }

    return (
        <Screen>
            {/* 연결 중에는 iOS 스와이프 뒤로 가기를 막는다. */}
            <Stack.Screen options={{ gestureEnabled: !isPending }} />
            {header}
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerClassName="grow px-5 pb-6 pt-3"
                    keyboardShouldPersistTaps="handled"
                >
                    {institutionLabel}
                    <AppText className="mt-4 font-bold text-24">
                        {isCard
                            ? '카드사 홈페이지 아이디로\n로그인해요'
                            : '인터넷뱅킹 아이디로\n로그인해요'}
                    </AppText>

                    <View className="mt-6 gap-5">
                        <Input
                            label="아이디"
                            placeholder={isCard ? '카드사 홈페이지 아이디' : '인터넷뱅킹 아이디'}
                            value={loginId}
                            onChangeText={setLoginId}
                            disabled={isPending}
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="off"
                            importantForAutofill="no"
                            returnKeyType="next"
                        />
                        <View className="gap-2">
                            <Input
                                label="비밀번호"
                                placeholder={
                                    isCard ? '카드사 홈페이지 비밀번호' : '인터넷뱅킹 비밀번호'
                                }
                                value={password}
                                onChangeText={(value) => {
                                    setPassword(value);
                                    if (authFailure) setAuthFailure(null);
                                }}
                                disabled={isPending}
                                secureTextEntry
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="off"
                                importantForAutofill="no"
                                errorMessage={
                                    authFailure
                                        ? `아이디 또는 비밀번호가 맞지 않아요. 여러 번 틀리면 ${isCard ? '카드사' : '은행'} 이용이 막힐 수 있어요.`
                                        : undefined
                                }
                            />
                            {authFailure?.message && (
                                <View className="gap-1 rounded-12 bg-surface-neutral px-4 py-3">
                                    <AppText className="text-12 text-ink-sub">
                                        {isCard ? '카드사가 보낸 메시지' : '은행이 보낸 메시지'}
                                    </AppText>
                                    <AppText className="text-13">{authFailure.message}</AppText>
                                </View>
                            )}
                        </View>
                        <Input
                            label="생년월일"
                            placeholder="6자리 (예: 020315)"
                            value={birthDate}
                            onChangeText={(value) =>
                                setBirthDate(value.replace(/\D/g, '').slice(0, 6))
                            }
                            onBlur={() => setIsBirthDateTouched(true)}
                            errorMessage={birthDateError}
                            disabled={isPending}
                            keyboardType="number-pad"
                            maxLength={6}
                            returnKeyType={needsWithdrawAccount ? 'next' : 'done'}
                            onSubmitEditing={needsWithdrawAccount ? undefined : handleSubmit}
                        />
                        {needsWithdrawAccount && (
                            <>
                                <Input
                                    label="출금계좌번호"
                                    placeholder="숫자만 입력"
                                    value={withdrawAccountNo}
                                    onChangeText={(value) =>
                                        setWithdrawAccountNo(value.replace(/\D/g, '').slice(0, 20))
                                    }
                                    disabled={isPending}
                                    keyboardType="number-pad"
                                    maxLength={20}
                                    autoComplete="off"
                                    importantForAutofill="no"
                                    returnKeyType="next"
                                />
                                <Input
                                    label="출금계좌 비밀번호"
                                    placeholder="계좌 비밀번호"
                                    value={withdrawPassword}
                                    onChangeText={(value) =>
                                        setWithdrawPassword(value.replace(/\D/g, ''))
                                    }
                                    disabled={isPending}
                                    secureTextEntry
                                    keyboardType="number-pad"
                                    autoComplete="off"
                                    importantForAutofill="no"
                                    returnKeyType="done"
                                    onSubmitEditing={handleSubmit}
                                />
                            </>
                        )}
                    </View>

                    <View className="mt-auto gap-3 pt-8">
                        {isPending && (
                            <View
                                className="flex-row gap-3 rounded-12 bg-primary-50 px-4 py-3"
                                accessibilityLiveRegion="polite"
                            >
                                <ActivityIndicator
                                    size="small"
                                    color={colors.primary[700]}
                                    className="mt-0.5"
                                />
                                <View className="flex-1 gap-1">
                                    <AppText className="font-bold text-13">
                                        {`${fullName}에 연결하는 중이에요`}
                                    </AppText>
                                    <AppText className="text-13 text-ink-sub">
                                        {`${isCard ? '카드사' : '은행'}에 따라 1분 넘게 걸릴 수 있어요. 앱을 닫지 말고 기다려 주세요.`}
                                    </AppText>
                                </View>
                            </View>
                        )}
                        {toast && (
                            <View
                                className="rounded-12 bg-primary-900 px-4 py-3"
                                accessibilityLiveRegion="polite"
                            >
                                <AppText className="text-13 text-white">{toast}</AppText>
                            </View>
                        )}
                        <Button
                            title="연결하기"
                            loadingTitle="연결하는 중"
                            isLoading={isPending}
                            disabled={!canSubmit}
                            onPress={handleSubmit}
                        />
                        <Pressable
                            accessibilityRole="button"
                            disabled={isPending}
                            onPress={handleSkip}
                            hitSlop={8}
                            className={cn('self-center py-1', isPending && 'opacity-40')}
                        >
                            <AppText className="text-13 text-ink-sub">
                                {isCard ? '이 카드사는 건너뛰기' : '이 은행은 건너뛰기'}
                            </AppText>
                        </Pressable>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}
