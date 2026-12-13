import type {
    NotificationGroup,
    NotificationListResponse,
} from '@/features/notification/types/notification';

/** 하루(묶음)가 두 쪽에 걸치면 서버가 같은 label을 두 번 주므로 이어 붙인다. */
export function mergeNotificationGroups(pages: NotificationListResponse[]): NotificationGroup[] {
    const merged: NotificationGroup[] = [];
    pages
        .flatMap((page) => page.groups)
        .forEach((group) => {
            const last = merged.at(-1);
            if (last?.label === group.label) {
                merged[merged.length - 1] = { ...last, items: [...last.items, ...group.items] };
            } else {
                merged.push(group);
            }
        });
    return merged;
}

/** 서버가 준 expiresAt(답할 수 있는 마지막 시각, 한국 시간)이 지난 질문. 지나면 서버가 답을 막는다(409). */
export const isAnswerExpired = (expiresAt: string | null, now = Date.now()) =>
    expiresAt !== null && now > Date.parse(`${expiresAt}+09:00`);
