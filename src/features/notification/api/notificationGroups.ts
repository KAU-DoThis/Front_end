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
 * 답하기 기간(7일)이 지난 질문. 지나면 서버가 답을 막는다. (백엔드 #96)
 * TODO: 가정 — 응답에 판단 필드가 없어 createdAt 기준 7일로 정했다. 서버가 필드를 주면 그 값으로 바꾼다.
 */
const ANSWER_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;

export const isAnswerExpired = (createdAt: string, now = Date.now()) =>
    now - Date.parse(`${createdAt}+09:00`) > ANSWER_LIMIT_MS;
