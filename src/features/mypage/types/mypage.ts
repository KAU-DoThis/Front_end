/** 마이 화면 위쪽 프로필 */
export interface MyProfile {
    nickname: string | null;
    /** 이메일을 주는 API가 아직 없어 서버 모드에서는 null이다. */
    email: string | null;
}

/** GET /users/me/settings 중 마이 화면이 쓰는 값 (Back_end UserSettingResponse) */
export interface UserSettingsResponse {
    nickname: string | null;
}

/**
 * 에이전트가 기억한 규칙 한 개 (Back_end ContextRuleResponse).
 * 같은 질문에 같은 답을 반복하면 규칙으로 저장하고, 그 뒤로는 묻지 않고 자동으로 적용한다.
 * target · answer는 서버가 만든 문구라 앱에서 번역하지 않는다.
 */
export interface AgentRule {
    ruleId: number;
    /** 어떤 질문에서 만든 규칙인지 (화면에는 쓰지 않는다) */
    questionType: string;
    /** 어떤 거래에 적용하는지 (예: "네이버페이 · 저녁 15~22시") */
    target: string;
    /** 적용할 답 (예: "생활/생필품") */
    answer: string;
    createdAt: string;
}

/** GET /context-rules */
export interface AgentRuleListResponse {
    rules: AgentRule[];
}

/** 에이전트 질문을 얼마나 자주 받을지: 가져올 때마다 / 하루 3번까지 / 하루 1번 모아서(저녁 9시) */
export type QuestionFrequency = 'EVERY_SYNC' | 'UP_TO_3' | 'DAILY_DIGEST';

/**
 * GET·PUT /notifications/settings (Back_end NotificationSettingsBody). 조회와 수정이 같은 모양이고 수정은 전체를 보낸다.
 * 앱 화면은 NotificationSettings로 바꿔 쓴다. (mypageApi 매퍼)
 */
export interface NotificationSettingsBody {
    pushEnabled: boolean;
    contextQuestion: { enabled: boolean; frequency: 'EACH_SYNC' | 'MAX_3_PER_DAY' | 'DAILY_DIGEST' };
    /** 푸시를 보내지 않는 시간 (HH:mm). 앱의 '받는 시간'과 반대다. */
    quietHours: { start: string; end: string };
    blockWarnings: { BURN_RATE: boolean; FIXED_SHORTAGE: boolean; GOAL_BEHIND: boolean };
    /** MARKETING은 마케팅 동의를 철회했으면 false로 온다. 동의 없이 켜면 409 */
    news: { SAVING_AND_REPORT: boolean; MARKETING: boolean };
    dailyGuideTime: string;
    lockScreenHideAmount: boolean;
    /** FIXED_SHORTAGE를 끌 때 true가 아니면 400 */
    urgentOffConfirmed: boolean;
}

/** 알림 설정 (시안 14 · F-22) */
export interface NotificationSettings {
    /** 꺼도 알림함에는 그대로 쌓인다. */
    pushEnabled: boolean;
    questionFrequency: QuestionFrequency;
    /** 질문 받는 시간 (HH:mm). 이 시간 밖의 질문은 다음 날 아침에 모아서 보낸다. */
    quietStart: string;
    quietEnd: string;
    /** 사용형 블록이 평소보다 빨리 줄 때 */
    burnRateAlert: boolean;
    /** 고정지출형 블록 납부 3일 전에 돈이 모자랄 때 */
    paymentShortAlert: boolean;
    /** 목표형 블록 확보 금액이 모자랄 때 (매달 25일 확인) */
    goalShortAlert: boolean;
    /** 절약 확정 · 월간 리포트 (매달 1일) */
    monthlyNewsAlert: boolean;
    /** 혜택·소식. 가입 때 선택 동의 MARKETING과 같은 값이다. */
    marketingAlert: boolean;
}

/** 바꿀 값만 보낸다. */
export type NotificationSettingsPatch = Partial<NotificationSettings>;
