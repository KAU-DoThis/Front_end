import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { todayInKorea } from '@/lib/date';
import { AppText } from '@/shared/components/ui/AppText';
import type { BlockColor } from '@/shared/components/ui/BlockBeaker';
import { Icon } from '@/shared/components/ui/Icon';
import { Mascot } from '@/shared/components/ui/Mascot';
import { MiniBeaker } from '@/shared/components/ui/MiniBeaker';

import type { NotificationItem } from '@/features/notification/types/notification';

type ChipKind = 'caution' | 'danger' | 'question' | 'expired';

/** 상태칩은 서버 badge 대신 분류로 정한다. (시안 13 규칙) */
const CHIP_CLASS: Record<ChipKind, { container: string; text: string }> = {
    caution: { container: 'bg-caution', text: 'font-bold text-11 text-caution-text' },
    // 위험 칩은 붉은 카드 위에 올라가 흰 바탕이다.
    danger: { container: 'bg-white', text: 'font-bold text-11 text-danger-text' },
    question: {
        container: 'bg-caution-soft-bg',
        text: 'font-semibold text-12 text-caution-soft-text',
    },
    expired: { container: 'bg-surface-chip', text: 'font-semibold text-12 text-ink-sub' },
};

function chipOf(item: NotificationItem, isExpired: boolean): ChipKind | null {
    if (item.category === 'WARNING') return item.urgent ? 'danger' : 'caution';
    if (item.category === 'QUESTION') return isExpired ? 'expired' : 'question';
    return null;
}

/** 블록 알림 비커. 서버가 준 그 블록의 색·상태·물 높이로 그린다. */
function BlockAlertBeaker({ item }: { item: NotificationItem }) {
    if (!item.block) {
        // TODO: 가정 — 블록이 지워진 알림 아이콘은 시안에 없어 리포트·절약과 같은 회색 박스에 종을 쓴다.
        return (
            <View className="h-9 w-9 items-center justify-center rounded-12 bg-surface-neutral">
                <Icon name="bell" size={20} />
            </View>
        );
    }
    const { color, status, fillRate } = item.block;
    return (
        <MiniBeaker
            size="list"
            color={color.toLowerCase() as BlockColor}
            status={status}
            // TODO: 가정 — capacity가 없어 null이면 홈처럼 잔액으로 정해야 하는데 알림엔 잔액이 없어 빈 비커로 둔다.
            fillRate={fillRate ?? 0}
        />
    );
}

/** 질문 = 초불이, 입금 · 절약 · 리포트 = 회색 아이콘, 나머지(블록 알림) = 미니 비커 */
function NotificationIcon({ item, isExpired }: { item: NotificationItem; isExpired: boolean }) {
    switch (item.type) {
        case 'CONTEXT_QUESTION':
        // 시안에 없는 하루 안내는 에이전트가 보내는 소식이라 초불이로 둔다.
        case 'DAILY_GUIDE':
            return <Mascot className={cn('h-8 w-8', isExpired && 'opacity-45')} />;
        case 'REGULAR_INCOME':
        case 'EXTRA_INCOME':
            return (
                <View className="h-9 w-9 items-center justify-center rounded-12 border border-dashed border-line-control">
                    <Icon name="arrow-down" size={18} />
                </View>
            );
        case 'SAVING_CONFIRMED':
        case 'REPORT':
            return (
                <View className="h-9 w-9 items-center justify-center rounded-12 bg-surface-neutral">
                    <Icon name={item.type === 'REPORT' ? 'chart' : 'sprout'} size={20} />
                </View>
            );
        default:
            return <BlockAlertBeaker item={item} />;
    }
}

interface NotificationRowProps {
    item: NotificationItem;
    /** 답하기 기간이 지난 질문: 회색으로 보이고 눌러도 열지 않는다. */
    isExpired: boolean;
    onPress: () => void;
}

/** 13 알림함 한 줄. 긴급 경고는 붉은 카드, 안 읽은 알림은 왼쪽 점 + 굵은 제목 */
export function NotificationRow({ item, isExpired, onPress }: NotificationRowProps) {
    const { t } = useTranslation('notification');
    const chip = chipOf(item, isExpired);
    const date = item.createdAt.slice(0, 10);
    const time =
        date === todayInKorea()
            ? item.createdAt.slice(11, 16)
            : t('item.monthDay', { month: Number(date.slice(5, 7)), day: Number(date.slice(8)) });
    const isUnread = !item.read;
    const body = isExpired ? t('item.expiredBody') : item.body;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={[
                isUnread ? t('item.unread') : null,
                chip ? t(`chip.${chip}`) : null,
                item.title,
                body,
                time,
            ]
                .filter(Boolean)
                .join(', ')}
            onPress={onPress}
            className={cn(
                'flex-row gap-3 py-4 active:opacity-70',
                item.urgent ? 'rounded-16 bg-danger-bg px-4' : 'border-t border-line-soft',
            )}
        >
            {isUnread && (
                <View className="absolute -left-3 top-[22px] h-1.5 w-1.5 rounded-full bg-primary-700" />
            )}
            <View className="w-9 items-center">
                <NotificationIcon item={item} isExpired={isExpired} />
            </View>
            <View className="flex-1">
                <View className="min-h-[18px] flex-row items-center">
                    {chip && (
                        <View className={cn('rounded-8 px-2 py-0.5', CHIP_CLASS[chip].container)}>
                            <AppText className={CHIP_CLASS[chip].text}>{t(`chip.${chip}`)}</AppText>
                        </View>
                    )}
                    <AppText className="ml-auto text-12 text-ink-sub">{time}</AppText>
                </View>
                <AppText
                    className={cn(
                        'mt-1 text-15',
                        isUnread && !isExpired ? 'font-bold' : 'text-ink-sub',
                    )}
                >
                    {item.title}
                </AppText>
                <AppText
                    className={cn('mt-1 text-13', isExpired ? 'text-ink-disabled' : 'text-ink-sub')}
                >
                    {body}
                </AppText>
            </View>
        </Pressable>
    );
}
