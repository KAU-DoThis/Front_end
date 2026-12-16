import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useLinkDemoAccountMutation } from '@/features/connection/api/useLinkDemoAccountMutation';
import { InstitutionTile } from '@/features/connection/components/InstitutionTile';
import { INSTITUTIONS, withEul } from '@/features/connection/constants/institutions';
import {
    useConnectionFlowStore,
    type LinkFailure,
} from '@/features/connection/stores/connectionFlowStore';
import {
    CONNECTION_ERROR_CODE,
    type Institution,
    type InstitutionType,
} from '@/features/connection/types/connection';
import { OnboardingHeader } from '@/shared/components/layout/OnboardingHeader';
import { Screen } from '@/shared/components/layout/Screen';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { ONBOARDING_STEP, ONBOARDING_TOTAL_STEPS } from '@/shared/constants/onboarding';
import { ApiError } from '@/shared/types/api';
import { colors } from '@/styles/tokens';
import { showDialog } from '@/shared/components/ui/Dialog';

const GRID_COLUMNS = 3;
const TOAST_MS = 3_000;
const DEMO_FAILED_MESSAGE = '연결을 준비하지 못했어요. 잠시 후 다시 시도해 주세요';

const TYPE_LABEL: Record<InstitutionType, string> = { BANK: '은행', CARD: '카드' };
const MESSAGE_SOURCE_LABEL: Record<InstitutionType, string> = { BANK: '은행', CARD: '카드사' };

/** 3개씩 한 줄로 나눈다. 마지막 줄이 모자라면 빈칸(null)으로 채워 칸 너비를 맞춘다. */
function toRows(institutions: Institution[]) {
    const rows: (Institution | null)[][] = [];
    for (let index = 0; index < institutions.length; index += GRID_COLUMNS) {
        const row: (Institution | null)[] = institutions.slice(index, index + GRID_COLUMNS);
        while (row.length < GRID_COLUMNS) row.push(null);
        rows.push(row);
    }
    return rows;
}

/** 하나도 연결하지 못했을 때 안내 (5-9). 원인은 나누지 않고 첫 번째 기관의 메시지만 보여 준다. */
function toFailureMessage(failures: LinkFailure[]) {
    const [first] = failures;
    const others = failures.length > 1 ? ` 외 ${failures.length - 1}곳` : '';
    return {
        title: `${withEul(`${first.institution.name}${others}`)} 연결하지 못했어요`,
        institutionMessage: first.message
            ? `${MESSAGE_SOURCE_LABEL[first.institution.type]} 메시지: ${first.message}`
            : null,
    };
}

interface ConnectAccountScreenProps {
    /** 고른 기관마다 로그인(00-4a)하러 간다. 로그인할 기관은 connectionFlowStore에 넣어 둔다. */
    onStartLogin: () => void;
    /** 이미 연결된 곳만으로 다음 단계로 간다. */
    onContinue: () => void;
    /** 개발자 계좌로 연결했다. 연결된 기관 이름을 받는다. */
    onDemoConnected: (institutionNames: string[]) => void;
    /** 연동에 약관 동의가 필요하다. */
    onConsentRequired: () => void;
    /** 닫기를 확인하면 부른다. (연동은 필수라 온보딩을 나간다) */
    onExit: () => void;
}

/** 00-4 계좌·카드 연동 (온보딩 1/3 · 연동 필수) */
export function ConnectAccountScreen({
    onStartLogin,
    onContinue,
    onDemoConnected,
    onConsentRequired,
    onExit,
}: ConnectAccountScreenProps) {
    const demo = useLinkDemoAccountMutation();
    const [toast, setToast] = useState<string | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), TOAST_MS);
        return () => clearTimeout(timer);
    }, [toast]);

    // 고른 기관과 상관없이 개발자가 연동해 둔 계좌를 연결한다. (회원가입한 사람이 자기 계좌 없이 둘러볼 수 있게)
    const handleDemo = () => {
        setToast(null);
        demo.mutate(undefined, {
            onSuccess: (names) => {
                if (names.length === 0) {
                    setToast(DEMO_FAILED_MESSAGE);
                    return;
                }
                onDemoConnected(names);
            },
            onError: (error) => {
                if (!(error instanceof ApiError)) {
                    setToast(DEMO_FAILED_MESSAGE);
                } else if (error.code === CONNECTION_ERROR_CODE.CONSENT_REQUIRED) {
                    onConsentRequired();
                } else if (error.status === 403 || error.status === 404) {
                    // 서버가 데모 연결을 막아 둔 경우
                    setToast('지금은 이용할 수 없어요');
                } else {
                    setToast(DEMO_FAILED_MESSAGE);
                }
            },
        });
    };

    const [tab, setTab] = useState<InstitutionType>('BANK');
    const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());
    const connectedCodes = useConnectionFlowStore((state) => state.connectedCodes);
    const failures = useConnectionFlowStore((state) => state.failures);
    const startLogin = useConnectionFlowStore((state) => state.start);
    const clearFailures = useConnectionFlowStore((state) => state.clearFailures);
    const resetFlow = useConnectionFlowStore((state) => state.reset);

    // 온보딩을 벗어나면 연결 진행 값(생년월일 포함)을 지운다.
    useEffect(() => resetFlow, [resetFlow]);

    // 하나도 연결하지 못하고 돌아오면 실패한 기관을 골라 둔 채로 둔다. (다시 연결하기)
    const [seenFailures, setSeenFailures] = useState(failures);
    if (seenFailures !== failures) {
        setSeenFailures(failures);
        if (failures.length > 0) {
            setSelectedCodes(new Set(failures.map(({ institution }) => institution.code)));
        }
    }

    const connectedSet = new Set(connectedCodes);
    const countByType = (type: InstitutionType) =>
        INSTITUTIONS[type].filter(({ code }) => selectedCodes.has(code)).length;
    const bankCount = countByType('BANK');
    const cardCount = countByType('CARD');
    const selectedCount = bankCount + cardCount;
    const hasFailures = failures.length > 0 && connectedCodes.length === 0;

    const handleToggle = (code: string) => {
        // 고른 곳이 바뀌면 이전 실패 안내는 지운다.
        clearFailures();
        setSelectedCodes((prev) => {
            const next = new Set(prev);
            if (next.has(code)) {
                next.delete(code);
            } else {
                next.add(code);
            }
            return next;
        });
    };

    const handleConnect = () => {
        if (selectedCount === 0) return;
        // 이미 연결된 곳은 다시 로그인하지 않는다.
        const queue: Institution[] = [...INSTITUTIONS.BANK, ...INSTITUTIONS.CARD].filter(
            ({ code }) => selectedCodes.has(code) && !connectedSet.has(code),
        );
        if (queue.length === 0) {
            onContinue();
            return;
        }
        startLogin(queue);
        onStartLogin();
    };

    const handleClose = () => {
        showDialog({
            title: '연결을 그만둘까요?',
            message:
                '계좌나 카드를 연결해야 핀트리스를 쓸 수 있어요. 로그아웃하고 처음 화면으로 돌아가요.',
            buttons: [
                { text: '계속 연결하기', role: 'cancel' },
                { text: '로그아웃', onPress: onExit },
            ],
        });
    };

    const failureMessage = hasFailures ? toFailureMessage(failures) : null;
    const summary =
        selectedCount > 0
            ? `${TYPE_LABEL.BANK} ${bankCount}곳  ${TYPE_LABEL.CARD} ${cardCount}곳 선택함`
            : '쓰고 있는 은행이나 카드를 골라 주세요';

    return (
        <Screen>
            <OnboardingHeader
                step={ONBOARDING_STEP.CONNECT}
                totalSteps={ONBOARDING_TOTAL_STEPS}
                onClose={handleClose}
            />
            <ScrollView contentContainerClassName="px-5 pb-6 pt-5">
                <View className="gap-2">
                    <AppText className="font-bold text-24">
                        {'쓰고 있는 계좌와 카드를\n연결해요'}
                    </AppText>
                    <AppText className="text-15 text-ink-sub">
                        최근 3개월 거래를 가져와서 블록을 만들어 드려요
                    </AppText>
                </View>

                {failureMessage && (
                    <View
                        className="mt-4 flex-row gap-2 rounded-12 bg-danger-bg p-3"
                        accessibilityLiveRegion="polite"
                    >
                        <View className="mt-0.5 h-4 w-4 items-center justify-center rounded-full border border-danger-text">
                            <AppText className="font-bold text-10 text-danger-text">!</AppText>
                        </View>
                        <View className="flex-1 gap-1">
                            <AppText className="font-bold text-13">{failureMessage.title}</AppText>
                            {failureMessage.institutionMessage && (
                                <AppText className="text-12 text-ink-sub">
                                    {failureMessage.institutionMessage}
                                </AppText>
                            )}
                            <AppText className="text-12 text-ink-sub">
                                아이디·비밀번호를 확인하고 다시 연결해 주세요
                            </AppText>
                        </View>
                    </View>
                )}

                <SegmentedControl
                    className="mt-4"
                    options={[
                        { value: 'BANK', label: TYPE_LABEL.BANK, count: bankCount },
                        { value: 'CARD', label: TYPE_LABEL.CARD, count: cardCount },
                    ]}
                    value={tab}
                    onChange={setTab}
                />

                <View className="mt-4 gap-2">
                    {toRows(INSTITUTIONS[tab]).map((row, rowIndex) => (
                        <View key={rowIndex} className="flex-row gap-2">
                            {row.map((institution, columnIndex) =>
                                institution ? (
                                    <InstitutionTile
                                        key={institution.code}
                                        institution={institution}
                                        isSelected={selectedCodes.has(institution.code)}
                                        isConnected={connectedSet.has(institution.code)}
                                        onPress={() => handleToggle(institution.code)}
                                    />
                                ) : (
                                    <View key={`empty-${columnIndex}`} className="flex-1" />
                                ),
                            )}
                        </View>
                    ))}
                </View>

                <View className="mt-4 flex-row gap-2">
                    <View className="mt-px">
                        <Icon name="lock" size={16} color={colors.ink.sub} />
                    </View>
                    <AppText className="flex-1 text-13 text-ink-sub">
                        은행 아이디·비밀번호는 저장하지 않아요. 잔액과 거래 내역 조회만 하고 돈을
                        옮기지 않아요.
                    </AppText>
                </View>
            </ScrollView>

            <View className="gap-3 border-t border-line px-5 pb-6 pt-3">
                {toast && (
                    <View
                        className="rounded-12 bg-primary-900 px-4 py-3"
                        accessibilityLiveRegion="polite"
                    >
                        <AppText className="text-13 text-white">{toast}</AppText>
                    </View>
                )}
                <AppText className="text-center text-13 text-ink-sub">{summary}</AppText>
                <Button
                    title="개발자의 계좌로 진행해보기"
                    variant="secondary"
                    isLoading={demo.isPending}
                    disabled={demo.isPending}
                    onPress={handleDemo}
                />
                {/* 다 연결하고 이 화면으로 돌아왔으면 더 고를 것 없이 다음으로 넘어간다. */}
                {selectedCount === 0 && connectedCodes.length > 0 ? (
                    <Button
                        title={`연결된 ${connectedCodes.length}곳으로 계속하기`}
                        disabled={demo.isPending}
                        onPress={onContinue}
                    />
                ) : (
                    <Button
                        title={
                            hasFailures
                                ? '다시 연결하기'
                                : selectedCount > 0
                                  ? `${selectedCount}곳 연결하기`
                                  : '연결하기'
                        }
                        disabled={selectedCount === 0 || demo.isPending}
                        onPress={handleConnect}
                    />
                )}
            </View>
        </Screen>
    );
}
