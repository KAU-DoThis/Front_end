import { Children } from 'react';
import { Platform, Text, type TextProps } from 'react-native';

import { cn } from '@/lib/cn';

/**
 * Android에는 한글을 단어 단위로 줄바꿈하는 옵션이 없어 '바|꾸고'처럼 글자 사이에서 끊긴다.
 * 한글 앞뒤 글자 사이에 보이지 않는 WORD JOINER(U+2060)를 넣어 띄어쓰기에서만 줄이 바뀌게 한다.
 */
const WORD_JOINER = '\u2060';
const keepHangulWords = (text: string) =>
    text.replace(/([^\s])(?=[가-힣])|([가-힣])(?=[^\s])/g, `$&${WORD_JOINER}`);

interface AppTextProps extends TextProps {
    className?: string;
}

/**
 * 앱 기본 글자 (Pretendard Regular · 15 · text/default)
 * RN Text는 폰트가 상속되지 않으므로 글자는 항상 이 컴포넌트로 쓴다.
 * 크기·굵기·색은 className 토큰으로 바꾼다. (text-17 font-bold text-ink-sub …)
 */
export function AppText({ className, style, children, ...props }: AppTextProps) {
    return (
        <Text
            className={cn('font-regular text-15 text-ink', className)}
            // Android에서 폰트 위아래 여백 때문에 글자가 아래로 치우치는 것을 막는다.
            style={[{ includeFontPadding: false }, style]}
            // 한글이 글자 단위로 끊기지 않게 단어 단위로 줄을 바꾸고(iOS), 줄 길이를 고르게 맞춘다(Android).
            lineBreakStrategyIOS="hangul-word"
            textBreakStrategy="balanced"
            {...props}
        >
            {Platform.OS === 'android'
                ? Children.map(children, (child) =>
                      typeof child === 'string' ? keepHangulWords(child) : child,
                  )
                : children}
        </Text>
    );
}
