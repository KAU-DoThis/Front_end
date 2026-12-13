import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * 튜토리얼 초불이 그림 (시안 ① -2 튜토리얼의 이미지 그대로)
 * 공통 Mascot 포즈와 그림이 달라서(좌우 · 동작) 튜토리얼에서만 따로 쓴다.
 */
const POSES = {
    hello: require('@/assets/images/tutorial/tutorial-hello.png'), // 인사 (인트로)
    coin: require('@/assets/images/tutorial/tutorial-coin.png'), // 동전 (블록이란)
    look: require('@/assets/images/tutorial/tutorial-look.png'), // 돋보기 (물 높이 · 분석 대기)
    idea: require('@/assets/images/tutorial/tutorial-idea.png'), // 돋보기 + 전구 (블록 옮기기)
    heart: require('@/assets/images/tutorial/tutorial-heart.png'), // 하트 (나눌 돈)
    yay: require('@/assets/images/tutorial/tutorial-yay.png'), // 신남 (성공 · 분석 완료)
};

export type TutorialPose = keyof typeof POSES;

/** 원본 그림 둘레에 여백이 있어, 작은 자리에서는 시안처럼 캐릭터 쪽만 잘라 보여준다. (시안 초불이 · 신남) */
const CROP = { width: '129.92%', height: '128.7%', left: '-15.49%', top: '-18.02%' } as const;

interface TutorialMascotProps {
    pose: TutorialPose;
    width: number;
    height: number;
    /** 원본 여백을 잘라 캐릭터를 크게 보여준다. */
    isCropped?: boolean;
    style?: StyleProp<ViewStyle>;
}

export function TutorialMascot({
    pose,
    width,
    height,
    isCropped = false,
    style,
}: TutorialMascotProps) {
    return (
        <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            className="overflow-hidden"
            style={[{ width, height }, style]}
        >
            <Image
                source={POSES[pose]}
                resizeMode={isCropped ? 'stretch' : 'contain'}
                accessibilityIgnoresInvertColors
                style={
                    isCropped
                        ? { position: 'absolute', ...CROP }
                        : { width: '100%', height: '100%' }
                }
            />
        </View>
    );
}
