import type { LinkedAccountListResponse } from '@/features/connection/types/connection';
import type {
    AgentRule,
    AgentRuleListResponse,
    MyProfile,
    NotificationSettings,
    NotificationSettingsBody,
    NotificationSettingsPatch,
    QuestionFrequency,
    UserSettingsResponse,
} from '@/features/mypage/types/mypage';
import { changeConsent, getConsentItems } from '@/features/auth/api/authApi';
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

/** 수동 동기화 결과. SKIPPED: 마지막으로 가져온 지 1시간이 안 돼 건너뜀 · IN_PROGRESS: 기다려도 아직 가져오는 중 */
export type LinkedAccountSyncResult = 'DONE' | 'FAILED' | 'SKIPPED' | 'IN_PROGRESS';

type SyncStatus = 'IDLE' | 'IN_PROGRESS' | 'DONE' | 'FAILED' | 'SKIPPED';

const SYNC_POLL_MS = 2_000;
/** 상태를 볼 최대 횟수 (약 30초). 그 뒤에도 가져오는 중이면 끝난 것처럼 두고 목록만 다시 받는다. */
const SYNC_POLL_LIMIT = 15;

/**
 * 연결된 계좌의 거래를 은행에서 새로 가져온다 (POST /linked-accounts/sync, 백그라운드).
 * 끝날 때까지 GET /linked-accounts/sync-status를 본다.
 */
export const syncLinkedAccounts = async (): Promise<LinkedAccountSyncResult> => {
    if (USE_MOCK) {
        return delay(() => 'DONE' as const);
    }
    const started = await request<{ syncStatus: SyncStatus }>({
        method: 'POST',
        url: '/linked-accounts/sync',
    });
    if (started.syncStatus === 'SKIPPED') {
        return 'SKIPPED';
    }
    for (let attempt = 0; attempt < SYNC_POLL_LIMIT; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, SYNC_POLL_MS));
        const { syncStatus } = await request<{ syncStatus: SyncStatus }>({
            method: 'GET',
            url: '/linked-accounts/sync-status',
        });
        if (syncStatus === 'DONE' || syncStatus === 'FAILED') {
            return syncStatus;
        }
        // IDLE은 서버가 다시 켜져 기록이 없는 경우라 끝난 것으로 본다.
        if (syncStatus === 'IDLE') {
            return 'DONE';
        }
    }
    return 'IN_PROGRESS';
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

const FREQUENCY_FROM_SERVER = {
    EACH_SYNC: 'EVERY_SYNC',
    MAX_3_PER_DAY: 'UP_TO_3',
    DAILY_DIGEST: 'DAILY_DIGEST',
} as const satisfies Record<
    NotificationSettingsBody['contextQuestion']['frequency'],
    QuestionFrequency
>;

const FREQUENCY_TO_SERVER = {
    EVERY_SYNC: 'EACH_SYNC',
    UP_TO_3: 'MAX_3_PER_DAY',
    DAILY_DIGEST: 'DAILY_DIGEST',
} as const satisfies Record<
    QuestionFrequency,
    NotificationSettingsBody['contextQuestion']['frequency']
>;

// 서버 quietHours는 '보내지 않는 시간', 앱은 '받는 시간'이라 시작과 끝을 서로 바꾼다.
const toNotificationSettings = (body: NotificationSettingsBody): NotificationSettings => ({
    pushEnabled: body.pushEnabled,
    questionFrequency: FREQUENCY_FROM_SERVER[body.contextQuestion.frequency],
    quietStart: body.quietHours.end,
    quietEnd: body.quietHours.start,
    burnRateAlert: body.blockWarnings.BURN_RATE,
    paymentShortAlert: body.blockWarnings.FIXED_SHORTAGE,
    goalShortAlert: body.blockWarnings.GOAL_BEHIND,
    monthlyNewsAlert: body.news.SAVING_AND_REPORT,
    marketingAlert: body.news.MARKETING,
});

/** 화면에 없는 값(dailyGuideTime 등)은 서버 값(base)을 그대로 둔다. */
const toNotificationSettingsBody = (
    base: NotificationSettingsBody,
    settings: NotificationSettings,
): NotificationSettingsBody => ({
    ...base,
    pushEnabled: settings.pushEnabled,
    contextQuestion: {
        ...base.contextQuestion,
        frequency: FREQUENCY_TO_SERVER[settings.questionFrequency],
    },
    quietHours: { start: settings.quietEnd, end: settings.quietStart },
    blockWarnings: {
        BURN_RATE: settings.burnRateAlert,
        FIXED_SHORTAGE: settings.paymentShortAlert,
        GOAL_BEHIND: settings.goalShortAlert,
    },
    news: { SAVING_AND_REPORT: settings.monthlyNewsAlert, MARKETING: settings.marketingAlert },
    // TODO: 가정 — 시안에 끌 때 확인 창이 없어 끄면 바로 확인한 것으로 보낸다. 확인 창이 필요한지 디자인 확인 필요
    urgentOffConfirmed: base.urgentOffConfirmed || !settings.paymentShortAlert,
});

const getServerNotificationSettings = () =>
    request<NotificationSettingsBody>({ method: 'GET', url: '/notifications/settings' });

/** 혜택·소식은 가입 때 선택 동의 MARKETING과 같은 값이라 동의도 같이 바꾼다. */
async function changeMarketingConsent(agreed: boolean) {
    const { items } = await getConsentItems();
    const docVersion = items.find(({ item }) => item === 'MARKETING')?.docVersion;
    if (!docVersion) throw new Error('MARKETING 동의 문서 버전이 없어요');
    await changeConsent('MARKETING', { agreed, docVersion });
}

/** 알림 설정. 혜택·소식은 마케팅 동의까지 반영해 서버가 준다. */
export const getNotificationSettings = async (): Promise<NotificationSettings> =>
    USE_MOCK
        ? delay(() => ({ ...mockNotificationSettings }))
        : toNotificationSettings(await getServerNotificationSettings());

/**
 * 알림 설정 수정. 바뀐 전체 설정을 돌려준다.
 * 서버는 전체를 받아서, 지금 서버 값에 바뀐 값만 덮어 보낸다.
 * 혜택·소식을 켜면 동의를 먼저 저장하고(없으면 409), 끄면 저장한 뒤 동의도 철회한다.
 */
export const updateNotificationSettings = async (
    patch: NotificationSettingsPatch,
): Promise<NotificationSettings> => {
    if (USE_MOCK) {
        return delay(() => {
            mockNotificationSettings = { ...mockNotificationSettings, ...patch };
            return { ...mockNotificationSettings };
        });
    }
    const base = await getServerNotificationSettings();
    const next = { ...toNotificationSettings(base), ...patch };
    if (patch.marketingAlert === true) await changeMarketingConsent(true);
    const saved = await request<NotificationSettingsBody>({
        method: 'PUT',
        url: '/notifications/settings',
        data: toNotificationSettingsBody(base, next),
    });
    if (patch.marketingAlert === false) await changeMarketingConsent(false);
    return toNotificationSettings(saved);
};
