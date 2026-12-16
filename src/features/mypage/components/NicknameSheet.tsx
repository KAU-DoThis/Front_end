import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, View } from 'react-native';

import { useUpdateUserSettingsMutation } from '@/features/auth/api/useUpdateUserSettingsMutation';
import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet, BottomSheetTextInput } from '@/shared/components/ui/BottomSheet';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { colors, fontFamily } from '@/styles/tokens';

const MIN_LENGTH = 2;
const MAX_LENGTH = 10;
const TOAST_MS = 3_000;
/** 저장할 수 있는 이름 (시안 2-3: 한글·영문·숫자 2~10자) */
const VALID_NAME = /^[가-힣a-zA-Z0-9]+$/;
/** 한글을 치는 중에 잠깐 보이는 자모는 오류로 보지 않는다. */
const TYPING_CHARS = /^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]*$/;

interface NicknameSheetProps {
    isOpen: boolean;
    onClose: () => void;
    currentName: string;
    /** 열 때마다 바꿔 주면 입력값이 지금 이름에서 새로 시작한다. */
    formKey: number;
    onSaved: (nickname: string) => void;
}

/** 마이 → 프로필 → 이름 바꾸기 (QA 추가 시안 2-1~2-6) */
export function NicknameSheet({
    isOpen,
    onClose,
    currentName,
    formKey,
    onSaved,
}: NicknameSheetProps) {
    const { t } = useTranslation('mypage');
    const mutation = useUpdateUserSettingsMutation();

    return (
        <BottomSheet
            isOpen={isOpen}
            onClose={onClose}
            title={t('nicknameSheet.title')}
            // 저장 중에는 결과가 올 때까지 닫지 않는다. (시안 2-4)
            isDismissible={!mutation.isPending}
        >
            <NicknameForm
                key={formKey}
                currentName={currentName}
                mutation={mutation}
                onSaved={onSaved}
            />
        </BottomSheet>
    );
}

interface NicknameFormProps {
    currentName: string;
    mutation: ReturnType<typeof useUpdateUserSettingsMutation>;
    onSaved: (nickname: string) => void;
}

function NicknameForm({ currentName, mutation, onSaved }: NicknameFormProps) {
    const { t } = useTranslation('mypage');
    const [name, setName] = useState(currentName);
    const [isFocused, setIsFocused] = useState(false);
    const [isFailed, setIsFailed] = useState(false);
    const { mutate, isPending } = mutation;

    useEffect(() => {
        if (!isFailed) return;
        const timer = setTimeout(() => setIsFailed(false), TOAST_MS);
        return () => clearTimeout(timer);
    }, [isFailed]);

    const errorMessage = !TYPING_CHARS.test(name)
        ? t('nicknameSheet.invalidChars')
        : name.length === 1 && VALID_NAME.test(name)
          ? t('nicknameSheet.tooShort')
          : null;
    const canSave =
        VALID_NAME.test(name) && name.length >= MIN_LENGTH && name !== currentName && !isPending;

    const handleSave = () => {
        if (!canSave) return;
        Keyboard.dismiss();
        setIsFailed(false);
        mutate(
            { nickname: name },
            {
                onSuccess: () => onSaved(name),
                onError: () => setIsFailed(true),
            },
        );
    };

    return (
        <View>
            {isFailed && (
                <View
                    className="mb-3 rounded-12 bg-primary-900 px-4 py-3"
                    accessibilityLiveRegion="polite"
                >
                    <AppText className="text-13 text-white">
                        {t('nicknameSheet.saveFailed')}
                    </AppText>
                </View>
            )}
            <View
                className={cn(
                    'h-11 flex-row items-center rounded-12 px-3',
                    errorMessage
                        ? 'border-2 border-danger-text bg-white'
                        : isFocused
                          ? 'border-2 border-primary-700 bg-white'
                          : 'bg-surface-neutral',
                )}
            >
                <BottomSheetTextInput
                    accessibilityLabel={t('nicknameSheet.inputLabel')}
                    value={name}
                    onChangeText={setName}
                    editable={!isPending}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    maxLength={MAX_LENGTH}
                    returnKeyType="done"
                    onSubmitEditing={handleSave}
                    style={{
                        flex: 1,
                        padding: 0,
                        fontFamily: fontFamily.regular,
                        fontSize: 15,
                        color: isPending ? colors.ink.disabled : colors.ink.DEFAULT,
                        includeFontPadding: false,
                    }}
                />
                {name !== '' && !isPending && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('nicknameSheet.clear')}
                        hitSlop={12}
                        onPress={() => setName('')}
                        className="ml-2 h-4 w-4 items-center justify-center rounded-full bg-ink-disabled active:opacity-60"
                    >
                        <Icon name="close" size={10} strokeWidth={2.4} color={colors.white} />
                    </Pressable>
                )}
            </View>
            <View className="mt-2 flex-row justify-between">
                <AppText
                    className={cn('text-12', errorMessage ? 'text-danger-text' : 'text-ink-sub')}
                    accessibilityLiveRegion="polite"
                >
                    {errorMessage ?? t('nicknameSheet.hint')}
                </AppText>
                <AppText
                    className={cn('text-12', errorMessage ? 'text-danger-text' : 'text-ink-sub')}
                >
                    {name.length}/{MAX_LENGTH}
                </AppText>
            </View>
            <Button
                className="mt-4"
                title={t('nicknameSheet.save')}
                loadingTitle={t('nicknameSheet.saving')}
                isLoading={isPending}
                disabled={!canSave}
                onPress={handleSave}
            />
        </View>
    );
}
