import type { LinkedAccountListResponse } from '@/features/connection/types/connection';
import type {
    AgentRule,
    AgentRuleListResponse,
    MyProfile,
    NotificationSettings,
    NotificationSettingsPatch,
    UserSettingsResponse,
} from '@/features/mypage/types/mypage';
import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';

const MOCK_DELAY_MS = 600;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function delay<T>(value: () => T): Promise<T> {
    return new Promise((resolve) => setTimeout(() => resolve(value()), MOCK_DELAY_MS));
}

/** 목업: 오늘(한국 날짜) 09:00에 새로 가져온 것으로 둔다. */
function mockTodayAt9() {
    const today = new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
    return `${today}T09:00:00`;
}

/**
 * 프로필. 이름은 GET /users/me/settings의 nickname을 쓴다.
 * TODO: 이메일을 주는 API가 나오면 연결한다. 지금 서버 모드에서는 이메일 줄을 숨긴다.
 */
export const getMyProfile = async (): Promise<MyProfile> => {
    if (USE_MOCK) {
        return delay(() => ({ nickname: '김승욱', email: 'test@example.com' }));
    }
    const { nickname } = await request<UserSettingsResponse>({
        method: 'GET',
        url: '/users/me/settings',
    });
    return { nickname, email: null };
};

/** 목업: 은행 계좌 2개 + 카드 1개 */
function mockLinkedAccounts(): LinkedAccountListResponse {
    const lastSyncedAt = mockTodayAt9();
    return {
        totalBalance: 1_560_000,
        lastSyncedAt,
        linkedAccounts: [
            {
                linkedAccountId: 1,
                institutionCode: '0004',
                institutionName: 'KB국민은행',
                type: 'BANK',
                accountName: 'KB마이핏통장',
                accountNumberLast4: '1234',
                balance: 1_240_000,
                isActive: true,
                status: 'ACTIVE',
                lastSyncedAt,
            },
            {
                linkedAccountId: 2,
                institutionCode: '0092',
                institutionName: '토스뱅크',
                type: 'BANK',
                accountName: '토스뱅크 통장',
                accountNumberLast4: '5678',
                balance: 320_000,
                isActive: true,
                status: 'ACTIVE',
                lastSyncedAt,
            },
            {
                linkedAccountId: 3,
                institutionCode: '0306',
                institutionName: '신한카드',
                type: 'CARD',
                accountName: '신한카드 Deep Dream',
                accountNumberLast4: '9012',
                balance: null,
                isActive: true,
                status: 'ACTIVE',
                lastSyncedAt,
            },
        ],
    };
}

/** 연결된 계좌·카드 목록과 마지막으로 새로 가져온 시각. 연결을 끊은 계좌는 뺀다. */
export const getLinkedAccounts = async (): Promise<LinkedAccountListResponse> => {
    const response = USE_MOCK
        ? await delay(mockLinkedAccounts)
        : await request<LinkedAccountListResponse>({ method: 'GET', url: '/linked-accounts' });
    return {
        ...response,
        linkedAccounts: response.linkedAccounts.filter(({ isActive }) => isActive),
    };
};

/** 목업 규칙 (시안 예시 문장). 메모리에만 두므로 앱을 끄면 처음 값으로 돌아간다. */
let mockAgentRules: AgentRule[] = [
    {
        ruleId: 1,
        questionType: 'CATEGORY',
        target: '배달 · 밤 9시 이후',
        answer: '야근 식대',
        createdAt: '2026-12-01T21:30:00',
    },
];

/** 에이전트가 기억한 규칙 목록 (GET /context-rules) */
export const getAgentRules = async (): Promise<AgentRule[]> => {
    if (USE_MOCK) {
        return delay(() => [...mockAgentRules]);
    }
    const { rules } = await request<AgentRuleListResponse>({
        method: 'GET',
        url: '/context-rules',
    });
    return rules;
};

/** 규칙 삭제 (DELETE /context-rules/{ruleId}). 지우면 그 거래도 다시 물어본다. */
export const deleteAgentRule = async (ruleId: number): Promise<void> => {
    if (USE_MOCK) {
        return delay(() => {
            mockAgentRules = mockAgentRules.filter((rule) => rule.ruleId !== ruleId);
        });
    }
    await request<unknown>({ method: 'DELETE', url: `/context-rules/${ruleId}` });
};

/** 목업 알림 설정 (시안 기본값). 메모리에만 두므로 앱을 끄면 처음 값으로 돌아간다. */
let mockNotificationSettings: NotificationSettings = {
    pushEnabled: true,
    questionFrequency: 'UP_TO_3',
    quietStart: '09:00',
    quietEnd: '22:00',
    burnRateAlert: true,
    paymentShortAlert: true,
    goalShortAlert: true,
    monthlyNewsAlert: true,
    marketingAlert: false,
};

/**
 * 알림 설정.
 * TODO: 알림 설정 API가 나오면 서버 모드에서 연결한다. 지금은 서버 모드도 목업을 쓴다.
 * TODO: 혜택·소식(marketingAlert)은 가입 때 선택 동의 MARKETING과 같은 값이라, 동의 API와 같이 읽고 쓴다.
 */
export const getNotificationSettings = (): Promise<NotificationSettings> =>
    delay(() => ({ ...mockNotificationSettings }));

/** 알림 설정 수정. 바뀐 전체 설정을 돌려준다. */
export const updateNotificationSettings = (
    patch: NotificationSettingsPatch,
): Promise<NotificationSettings> =>
    delay(() => {
        mockNotificationSettings = { ...mockNotificationSettings, ...patch };
        return { ...mockNotificationSettings };
    });
