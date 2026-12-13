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

/** 에이전트가 대화하며 기억한 소비 분류 규칙 한 개 */
export interface AgentRule {
    ruleId: number;
    /** 서버(에이전트)가 만든 문장이라 앱에서 번역하지 않는다. */
    text: string;
}

/** 에이전트 질문을 얼마나 자주 받을지: 가져올 때마다 / 하루 3번까지 / 하루 1번 모아서(저녁 9시) */
export type QuestionFrequency = 'EVERY_SYNC' | 'UP_TO_3' | 'DAILY_DIGEST';

/** 알림 설정 (시안 14 · F-22). API가 정해지면 필드 이름을 맞춘다. */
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
