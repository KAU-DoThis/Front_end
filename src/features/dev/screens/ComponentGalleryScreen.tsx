import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { DropletDemo } from '@/features/dev/components/DropletDemo';
import { getExpoPushToken, syncPushToken } from '@/features/notification/lib/pushToken';
import { MascotSprite } from '@/features/suggestion/components/MascotSprite';
import type { MascotMood } from '@/features/suggestion/utils/mascotEngine';
import { Screen } from '@/shared/components/layout/Screen';
import { AmountText } from '@/shared/components/ui/AmountText';
import { AppText } from '@/shared/components/ui/AppText';
import { BlockBeaker } from '@/shared/components/ui/BlockBeaker';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { ImpactList } from '@/shared/components/ui/ImpactList';
import { Input } from '@/shared/components/ui/Input';
import { ListRow } from '@/shared/components/ui/ListRow';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { SuggestionCard } from '@/shared/components/ui/SuggestionCard';
import { Toggle } from '@/shared/components/ui/Toggle';

const FONT_SIZES = [
    'text-30',
    'text-24',
    'text-20',
    'text-17',
    'text-16',
    'text-15',
    'text-13',
    'text-12',
    'text-11',
    'text-10',
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <View className="gap-3">
            <AppText className="font-bold text-20">{title}</AppText>
            {children}
        </View>
    );
}

const PREVIEW_MOODS: (MascotMood | 'sleep')[] = [
    'happy',
    'neutral',
    'worried',
    'sad',
    'angry',
    'sleep',
];

/** 초불이 기분별 스프라이트 미리보기 (sleep은 오프라인 보라) */
function MascotPreview() {
    const [mood, setMood] = useState<MascotMood | 'sleep'>('happy');
    return (
        <View className="items-center gap-3">
            <View className="flex-row flex-wrap gap-1">
                {PREVIEW_MOODS.map((item) => (
                    <Pressable
                        key={item}
                        onPress={() => setMood(item)}
                        className={`rounded-full px-3 py-1 ${item === mood ? 'bg-ink' : 'bg-ink/10'}`}
                    >
                        <AppText className={`text-12 ${item === mood ? 'text-white' : 'text-ink'}`}>
                            {item}
                        </AppText>
                    </Pressable>
                ))}
            </View>
            <MascotSprite
                state="idle"
                mood={mood === 'sleep' ? 'neutral' : mood}
                offline={mood === 'sleep'}
                size={200}
            />
        </View>
    );
}

/** 지금 알림 권한과 Expo 푸시 토큰을 읽는다. */
async function readPushStatus() {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    const permission = `${status}${canAskAgain ? '' : ' (다시 물을 수 없음)'}`;
    if (status !== 'granted') {
        return { permission, token: '권한이 없어 토큰을 받지 않았어요' };
    }
    try {
        return { permission, token: await getExpoPushToken() };
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { permission, token: `토큰을 받지 못했어요: ${message}` };
    }
}

/** 푸시 확인용: 지금 알림 권한과 Expo 푸시 토큰 (토큰은 길게 눌러 복사) */
function PushStatus() {
    const [pushStatus, setPushStatus] = useState({ permission: '확인 중', token: '' });

    useEffect(() => {
        let isActive = true;
        void readPushStatus().then((next) => {
            if (isActive) setPushStatus(next);
        });
        return () => {
            isActive = false;
        };
    }, []);

    const refresh = async () => setPushStatus(await readPushStatus());

    const requestPermission = async () => {
        const { granted } = await Notifications.requestPermissionsAsync();
        // 실제 흐름처럼 허용하면 바로 서버에 등록한다.
        if (granted) await syncPushToken();
        await refresh();
    };

    return (
        <View className="gap-2">
            <AppText className="text-13">권한: {pushStatus.permission}</AppText>
            <AppText selectable className="text-13 text-ink-sub">
                {pushStatus.token || '토큰 확인 중'}
            </AppText>
            <View className="flex-row gap-2">
                <Button
                    title="다시 확인"
                    variant="secondary"
                    size="sm"
                    onPress={() => void refresh()}
                />
                <Button title="권한 요청" size="sm" onPress={() => void requestPermission()} />
            </View>
        </View>
    );
}

/** 공통 컴포넌트 확인용 화면 (개발 모드에서만 /dev/components 로 들어간다) */
export function ComponentGalleryScreen() {
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isToggleOn, setIsToggleOn] = useState(true);
    const [isDragging, setIsDragging] = useState(false);

    return (
        <Screen>
            <ScrollView contentContainerClassName="gap-8 px-5 py-6" scrollEnabled={!isDragging}>
                <Section title="화면 바로가기">
                    <Button
                        title="로그인"
                        variant="secondary"
                        size="md"
                        onPress={() => router.push('/login')}
                    />
                </Section>

                <Section title="푸시">
                    <PushStatus />
                </Section>

                <Section title="글자">
                    {FONT_SIZES.map((size) => (
                        <AppText key={size} className={`${size} font-bold`}>
                            {size} 4,370,000
                        </AppText>
                    ))}
                    <AppText className="font-semibold">SemiBold 본문</AppText>
                    <AppText className="text-ink-sub">Regular 보조 설명</AppText>
                </Section>

                <Section title="버튼">
                    <Button title="50,000원 옮기기" />
                    <Button title="50,000원 옮기기" disabled />
                    <Button
                        title="50,000원 옮기기"
                        loadingTitle="확인하는 중"
                        isLoading={isLoading}
                        onPress={() => {
                            setIsLoading(true);
                            setTimeout(() => setIsLoading(false), 1500);
                        }}
                    />
                    <View className="flex-row gap-2">
                        <Button
                            title="절약 제안 보기"
                            variant="secondary"
                            size="md"
                            className="flex-1"
                        />
                        <Button title="다른 블록에서 채우기" size="md" className="flex-1" />
                    </View>
                    <View className="flex-row gap-2">
                        <Button title="미리보기" size="sm" className="flex-1" />
                        <Button title="괜찮아요" variant="secondary" size="sm" className="flex-1" />
                        <Button
                            title="비활성"
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            disabled
                        />
                    </View>
                </Section>

                <Section title="입력칸">
                    <Input
                        label="이메일"
                        placeholder="name@email.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                    />
                    <Input
                        label="비밀번호"
                        placeholder="비밀번호"
                        secureTextEntry
                        autoComplete="password"
                        helperText="사용할 수 있는 비밀번호에요"
                    />
                    <Input
                        label="비밀번호 확인"
                        defaultValue="password"
                        secureTextEntry
                        errorMessage="비밀번호가 일치하지 않아요"
                    />
                    <Input label="비활성" defaultValue="name@email.com" disabled />
                </Section>

                <Section title="상태칩">
                    <View className="flex-row gap-2 rounded-16 bg-block-i-caution p-3">
                        <StatusTag status="SAFE" />
                        <StatusTag status="CAUTION" />
                        <StatusTag status="DANGER" />
                    </View>
                </Section>

                <Section title="초불이 기분">
                    <MascotPreview />
                </Section>

                <Section title="물방울 (자금 이동 드래그)">
                    <DropletDemo onDraggingChange={setIsDragging} />
                </Section>

                <Section title="비커 블록">
                    <AppText className="text-13 text-ink-sub">
                        크기 lg · md · sm · xs / 물 높이 fillRate / 상태별 채도
                    </AppText>
                    <View className="flex-row gap-2">
                        <BlockBeaker
                            name="저축"
                            amount={2000000}
                            color="j"
                            status="SAFE"
                            fillRate={67}
                            size="lg"
                            caption="목표 3,000,000  67%"
                            className="flex-1"
                        />
                        <View className="flex-1 gap-2">
                            <BlockBeaker
                                name="생활비"
                                amount={950000}
                                color="i"
                                status="CAUTION"
                                fillRate={63}
                                size="md"
                                caption="사용형  63% 남음"
                            />
                            <BlockBeaker
                                name="여행"
                                amount={320000}
                                color="o"
                                status="DANGER"
                                fillRate={15}
                                size="xs"
                            />
                            <View className="flex-row gap-2">
                                <BlockBeaker
                                    name="월세"
                                    amount={600000}
                                    color="l"
                                    status="SAFE"
                                    fillRate={100}
                                    size="sm"
                                    caption="D-11"
                                    className="flex-1"
                                />
                                <BlockBeaker
                                    name="구독"
                                    amount={0}
                                    color="z"
                                    status="DANGER"
                                    fillRate={0}
                                    size="sm"
                                    caption="D-2"
                                    className="flex-1"
                                />
                            </View>
                        </View>
                    </View>
                </Section>

                <Section title="결과 목록 (ImpactList)">
                    <ImpactList
                        title="이동 전 검증"
                        subtitle="옮긴 뒤 각 블록의 규칙을 미리 계산했어요"
                        items={[
                            {
                                type: 'status_change',
                                severity: 'good',
                                title: '생활비 주의 → 안전',
                                detail: '하루 쓸 돈 52,700원 → 55,500원',
                            },
                            {
                                type: 'goal_date',
                                severity: 'warn',
                                title: '여행 목표가 약 2주 늦어져요',
                                detail: '이번 달 확보액 120,000 → 70,000',
                            },
                            {
                                type: 'payment',
                                severity: 'danger',
                                title: '월세 납부일에 60,000원 모자라요',
                                detail: '10월 25일 600,000 중 540,000만 확보',
                            },
                            {
                                type: 'daily_budget',
                                severity: 'info',
                                title: '하루 쓸 돈 52,700원 → 52,000원',
                            },
                        ]}
                    />
                </Section>

                <Section title="제안 카드 (SuggestionCard)">
                    <SuggestionCard
                        variant="chat"
                        title="제안"
                        message={
                            <>
                                절약분 <AppText className="font-bold text-15">50,000원</AppText>을
                                여행에 넣으면 12월 31일에 맞출 수 있어요.
                            </>
                        }
                        actions={[
                            { title: '미리보기', variant: 'primary' },
                            { title: '괜찮아요', variant: 'secondary' },
                        ]}
                    />
                    <SuggestionCard
                        title="왜 주의인가요?"
                        message="배달·카페 지출이 지난달 같은 기간보다 9만 원 늘었어요. 이대로면 28일쯤 생활비가 바닥나요."
                        actions={[
                            { title: '절약 제안 보기', variant: 'secondary' },
                            { title: '다른 블록에서 채우기', variant: 'primary' },
                        ]}
                    />
                </Section>

                <Section title="목록 · 토글">
                    <View className="-mx-5 border-t border-line-soft">
                        <ListRow
                            title="배달의민족"
                            subtitle="식비  어제 23:04"
                            tag="야근"
                            amount={-23000}
                        />
                        <ListRow
                            title="10월 블록 배분"
                            subtitle="10월 1일  월급에서"
                            amount={120000}
                            amountTone="up"
                            isLast
                        />
                    </View>
                    <View className="flex-row items-center justify-between">
                        <AppText className="font-semibold">납부 확인되면 알려주기</AppText>
                        <Toggle
                            value={isToggleOn}
                            onValueChange={setIsToggleOn}
                            accessibilityLabel="납부 확인되면 알려주기"
                        />
                    </View>
                </Section>

                <Section title="금액">
                    <AmountText amount={4370000} className="text-30" showUnit={false} />
                    <AmountText amount={50000} tone="up" showSign />
                    <AmountText amount={-41000} tone="down" />
                    <AmountText amount={-12300} showUnit={false} className="font-semibold" />
                    <View className="rounded-16 bg-primary-900 p-4">
                        <AmountText amount={4370000} isOnDark className="text-24" />
                        <AmountText amount={50000} tone="up" showSign isOnDark />
                    </View>
                </Section>

                <Section title="카드">
                    <Card>
                        <AppText className="font-semibold">outline · 기본 카드</AppText>
                    </Card>
                    <Card variant="neutral">
                        <AppText className="font-semibold">neutral · 결과 목록</AppText>
                    </Card>
                    <Card variant="tinted" size="lg">
                        <AppText className="font-semibold">tinted · 큰 카드</AppText>
                    </Card>
                </Section>

                <Section title="바텀시트">
                    <Button
                        title="시트 열기"
                        variant="secondary"
                        onPress={() => setIsSheetOpen(true)}
                    />
                </Section>
            </ScrollView>

            <BottomSheet
                isOpen={isSheetOpen}
                onClose={() => setIsSheetOpen(false)}
                title="자금 이동"
            >
                <View className="gap-4">
                    <AppText className="text-ink-sub">
                        배경을 누르거나, 아래로 끌거나, 뒤로 가기로 닫혀요.
                    </AppText>
                    <Card variant="neutral">
                        <AppText className="font-bold">이동 전 검증</AppText>
                    </Card>
                    <Button title="50,000원 옮기기" onPress={() => setIsSheetOpen(false)} />
                </View>
            </BottomSheet>
        </Screen>
    );
}
