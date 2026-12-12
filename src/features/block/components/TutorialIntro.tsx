import { Pressable, ScrollView, View } from 'react-native';

import { withAlpha } from '@/lib/color';
import { AppText } from '@/shared/components/ui/AppText';
import { Button } from '@/shared/components/ui/Button';
import { colors } from '@/styles/tokens';

import { RichText } from '@/features/block/components/TutorialBubble';
import { TutorialMascot } from '@/features/block/components/TutorialMascot';

/** 인사 말풍선 그림자 (시안 0 8 12 primary-900 10%) */
const GREETING_SHADOW = `0px 8px 12px 0px ${withAlpha(colors.primary[900], 0.1)}`;

const FEATURES = [
    { title: '블록', description: '목적별로 나눠 담은 돈 · 옮겨보기 체험' },
    { title: '나눌 돈', description: '새로 들어온 돈을 블록에 나눠 담기' },
    { title: '에이전트', description: '이상한 흐름을 먼저 알려주는 초불이' },
];

interface TutorialIntroProps {
    onStart: () => void;
    onSkip: () => void;
}

/** 00-5 튜토리얼 인트로 (온보딩 2/3): 계좌를 분석하는 동안 앱 기능을 미리 본다. */
export function TutorialIntro({ onStart, onSkip }: TutorialIntroProps) {
    return (
        <ScrollView
            className="flex-1 bg-surface-app"
            contentContainerClassName="flex-grow px-5 pb-4 pt-7"
        >
            <View className="px-1">
                <AppText className="font-bold text-24 leading-8">
                    {'계좌를 분석하는 동안\n핀트리스를 미리 써볼까요?'}
                </AppText>
                <AppText className="mt-2 text-15 leading-[21px] text-ink-sub">
                    분석은 1~2분쯤 걸려요. 끝나면 위쪽 칩에서 바로 알려드릴게요.
                </AppText>
            </View>

            <View className="mt-6 items-center">
                <View>
                    <View
                        className="rounded-24 bg-white px-4.5 py-3.5"
                        style={{ boxShadow: GREETING_SHADOW }}
                    >
                        <RichText
                            parts={[
                                '안녕하세요! 저는 ',
                                ['초불이'],
                                '예요.\n돈 나누는 걸 옆에서 도와드릴게요.',
                            ]}
                            className="text-center text-15 leading-[22px]"
                        />
                    </View>
                    <View className="absolute -bottom-1.5 h-3.5 w-3.5 rotate-45 self-center bg-white" />
                </View>
                <TutorialMascot pose="hello" width={104} height={126} style={{ marginTop: 16 }} />
            </View>

            <View className="mt-4 rounded-24 border border-line bg-white px-4 py-1.5">
                {FEATURES.map((feature, index) => (
                    <View
                        key={feature.title}
                        className={
                            index < FEATURES.length - 1
                                ? 'flex-row items-center gap-3 border-b border-line-soft py-2.5'
                                : 'flex-row items-center gap-3 py-2.5'
                        }
                    >
                        <View className="h-7 w-7 items-center justify-center rounded-8 bg-primary-50">
                            <AppText className="font-bold text-13 text-primary-700">
                                {index + 1}
                            </AppText>
                        </View>
                        <View className="gap-0.5">
                            <AppText className="font-bold text-15">{feature.title}</AppText>
                            <AppText className="text-12 text-ink-sub">
                                {feature.description}
                            </AppText>
                        </View>
                    </View>
                ))}
            </View>

            <View className="mt-auto gap-3 pt-4">
                <Button title="좋아요, 알려주세요" onPress={onStart} />
                <Pressable
                    accessibilityRole="button"
                    hitSlop={12}
                    onPress={onSkip}
                    className="items-center active:opacity-60"
                >
                    <AppText className="text-13 text-ink-sub">건너뛰고 분석 기다리기</AppText>
                </Pressable>
            </View>
        </ScrollView>
    );
}
