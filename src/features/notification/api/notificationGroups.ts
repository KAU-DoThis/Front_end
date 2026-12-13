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

/**
 * 답하기 기간(7일)이 지난 질문. 지나면 서버가 답을 막는다(409). (백엔드 #96)
 * 서버가 준 expiresAt(답할 수 있는 마지막 시각)을 쓰고, 없으면(서버 반영 전) createdAt 기준 7일로 본다.
 */
const ANSWER_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;

export const isAnswerExpired = (createdAt: string, expiresAt?: string | null, now = Date.now()) =>
    expiresAt
        ? now > Date.parse(`${expiresAt}+09:00`)
        : now - Date.parse(`${createdAt}+09:00`) > ANSWER_LIMIT_MS;
