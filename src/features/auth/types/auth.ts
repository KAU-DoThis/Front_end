export interface LoginRequest {
    email: string;
    password: string;
}

/** 백엔드 TokenResponse */
export interface LoginResponse {
    accessToken: string;
    refreshToken: string;
}

/** POST /auth/kakao (Back_end KakaoLoginRequest) */
export interface KakaoLoginRequest {
    /** 카카오 SDK로 받은 액세스 토큰 */
    accessToken: string;
}

/** POST /auth/kakao (Back_end KakaoLoginResponse) */
export interface KakaoLoginResponse extends LoginResponse {
    /** 이번 요청으로 처음 가입했는지. 서버는 카카오 이메일로 바로 가입시키고, 약관 동의는 앱이 따로 저장한다. */
    isNewUser: boolean;
}

/** 동의 항목 (Back_end ConsentItem) */
export type AgreementType = 'TERMS' | 'PRIVACY' | 'CODEF' | 'AGE_14' | 'MARKETING';

/** 가입 요청. 약관 동의는 가입 후 POST /users/me/consents로 따로 저장한다. */
export interface SignUpRequest {
    email: string;
    password: string;
}

/** 동의 항목 (Back_end ConsentItemResponse) */
export interface ConsentItemResponse {
    item: AgreementType;
    title: string;
    description: string | null;
    required: boolean;
    /** 동의 문서 버전. 저장할 때 이 값을 그대로 보낸다. (서버 최신 버전과 다르면 거절) */
    docVersion: string;
    docUrl: string | null;
}

/** GET /consents/items */
export interface ConsentItemListResponse {
    items: ConsentItemResponse[];
    /** 동의 화면 하단 안내 문구 */
    notice: string;
}

/** POST /users/me/consents */
export interface ConsentSaveRequest {
    consents: { item: AgreementType; agreed: boolean; docVersion: string }[];
}

/** 온보딩 단계. 앱 시작 시 이 단계 화면으로 보낸다. (Back_end OnboardingStep) */
export type OnboardingStep = 'CONSENT' | 'LINK' | 'TUTORIAL' | 'BLOCKS' | 'DONE';

export interface ConsentSaveResponse {
    /** 저장 후 온보딩 단계 */
    onboardingStep: OnboardingStep;
}

/** GET /users/me/settings (Back_end UserSettingResponse) */
export interface UserSettings {
    /** CONSENT → LINK → TUTORIAL → BLOCKS → DONE */
    onboardingStep: OnboardingStep;
    hasLinkedAccount: boolean;
    tutorialDone: boolean;
    /** 초기 블록 확정 여부. 초기 블록 확정 API가 바꾼다. */
    blocksConfirmed: boolean;
    /** 초기 블록을 확정한 시각 (오프셋 없는 한국 시간). 이 시각 이후 거래만 블록에서 빠진다. 확정 전이면 null */
    blocksConfirmedAt: string | null;
    nickname: string | null;
    plan: 'FREE' | 'PREMIUM';
}

/** PATCH /users/me/settings — 바꿀 필드만 보낸다. */
export interface UserSettingsUpdateRequest {
    tutorialDone?: boolean;
    nickname?: string;
}

/** 백엔드 가입 응답 (TokenResponse). 이 토큰으로 로그인한다. */
/** POST /auth/signup (Back_end EmailResponse). 가입하면 서버가 6자리 인증번호를 메일로 보낸다. 토큰은 인증 후 로그인에서 받는다. */
export interface SignUpResponse {
    email: string;
}

/** POST /auth/verify-email (Back_end EmailVerifyRequest) */
export interface VerifyEmailRequest {
    email: string;
    code: string;
}

/** POST /auth/verify-email (Back_end EmailResponse) */
export interface VerifyEmailResponse {
    email: string;
}

/** 백엔드 AuthErrorCode */
export const AUTH_ERROR_CODE = {
    INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
    /** 로그인 5회 실패 시 10분 동안 잠긴다. */
    ACCOUNT_LOCKED: 'AUTH_ACCOUNT_LOCKED',
    EMAIL_ALREADY_EXISTS: 'AUTH_EMAIL_DUPLICATED',
    /** 카카오 토큰이 틀렸거나 다른 카카오 앱에서 받은 토큰이다. */
    KAKAO_UNAUTHORIZED: 'AUTH_KAKAO_UNAUTHORIZED',
    /** 카카오 서버가 응답하지 않았거나, 서버에 카카오 앱 ID가 설정되지 않았다. */
    KAKAO_API_FAILED: 'AUTH_KAKAO_API_FAILED',
    /** 카카오 계정 이메일 제공에 동의하지 않아 가입할 수 없다. */
    KAKAO_EMAIL_REQUIRED: 'AUTH_KAKAO_EMAIL_REQUIRED',
    /** 탈퇴한 계정이다. */
    USER_NOT_FOUND: 'USER_NOT_FOUND',
    /** 인증번호가 틀렸다. */
    INVALID_VERIFICATION_CODE: 'AUTH_VERIFY_CODE_INVALID',
    /** 인증번호가 만료됐거나 5번 틀렸다. 로그인하면 새 번호를 보낸다. */
    VERIFICATION_CODE_EXPIRED: 'AUTH_VERIFY_CODE_EXPIRED',
    /** 인증 전 계정으로 로그인했다. 서버가 새 인증번호를 보냈다. */
    EMAIL_NOT_VERIFIED: 'AUTH_EMAIL_NOT_VERIFIED',
} as const;
