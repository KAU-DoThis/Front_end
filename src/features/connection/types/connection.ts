/** 금융기관 종류 (linked_accounts.type과 같은 값) */
export type InstitutionType = 'BANK' | 'CARD';

/** 연결할 수 있는 금융기관 */
export interface Institution {
    type: InstitutionType;
    /** CODEF 기관 코드 (예: 0004 KB국민은행, 0301 KB국민카드) */
    code: string;
    /** 화면에 보여줄 짧은 이름 (예: KB국민) */
    name: string;
}

/** GET /linked-accounts/public-key. CODEF 공개키 (PEM 헤더 없는 Base64 한 줄) */
export interface PublicKeyResponse {
    publicKey: string;
}

/** GET /institutions 한 건 (Back_end InstitutionItem) */
export interface SupportedInstitution {
    institutionCode: string;
    name: string;
    type: InstitutionType;
    loginTypes: 'ID_PASSWORD'[];
}

/** GET /institutions */
export interface InstitutionListResponse {
    institutions: SupportedInstitution[];
}

/** 기관 로그인 입력값. 비밀번호는 평문으로, 보내기 직전에 암호화한다. 저장·로그에 남기지 않는다. */
export interface InstitutionCredentials {
    loginId: string;
    password: string;
    /** YYMMDD */
    birthDate: string;
    /** 출금계좌를 요구하는 기관(우리은행)만. 비밀번호는 로그인 비밀번호처럼 암호화해 보낸다. */
    withdrawAccount?: { accountNo: string; password: string };
}

/** POST /linked-accounts (Back_end LinkedAccountCreateRequest). 앱은 기관 로그인 화면마다 1곳씩 보낸다. */
export interface LinkInstitutionsRequest {
    institutions: {
        institutionCode: string;
        type: InstitutionType;
        loginType: 'ID_PASSWORD';
        loginId: string;
        /** CODEF 공개키로 RSA PKCS#1 v1.5 암호화한 Base64 */
        encryptedPassword: string;
        birthDate: string;
        /** 출금계좌번호(숫자만). 출금계좌를 요구하는 기관만 */
        withdrawAccountNo?: string;
        /** 공개키로 암호화한 출금계좌 비밀번호. withdrawAccountNo와 함께 */
        encryptedWithdrawAccountPassword?: string;
    }[];
}

/** POST /linked-accounts 응답 (Back_end LinkedAccountLinkResponse). 일부만 실패하면 failed에 담긴다. */
export interface LinkInstitutionsResponse {
    linkedAccounts: LinkedAccountResponse[];
    failed: { institutionCode: string; code: string; message: string | null }[];
}

/** 연동 에러 코드 (Back_end AccountErrorCode) */
export const CONNECTION_ERROR_CODE = {
    /** 아이디·비밀번호가 틀림. 에러 응답 result.reason에 기관 문구 */
    INSTITUTION_AUTH_FAILED: 'LINK_INSTITUTION_AUTH_FAILED',
    /** 금융거래정보 조회(CODEF) 동의 안 함 */
    CONSENT_REQUIRED: 'LINK_CONSENT_REQUIRED',
    /** 이미 연동된 기관 */
    ALREADY_LINKED: 'ACCOUNT_ALREADY_LINKED',
    /** 추가 인증이 필요한 기관 (우리은행 등) */
    ADDITIONAL_AUTH_UNSUPPORTED: 'ACCOUNT_ADDITIONAL_AUTH_UNSUPPORTED',
    /** 입출금 계좌·카드가 없음 */
    NO_ELIGIBLE_ACCOUNT: 'ACCOUNT_NO_ELIGIBLE_ACCOUNT',
    /** 지원하지 않는 기관 */
    INSTITUTION_NOT_SUPPORTED: 'ACCOUNT_INSTITUTION_NOT_SUPPORTED',
} as const;

/**
 * 기관 1곳을 연결한 결과
 * - CONNECTED: 연결됨 (이미 연결돼 있던 곳 포함)
 * - AUTH_FAILED: 아이디·비밀번호 틀림. 같은 화면에서 다시 입력받는다.
 * - UNAVAILABLE: 준비 중인 기관 (지원 안 함, 추가 인증 필요, 연결할 계좌 없음)
 */
export type LinkOutcome =
    | { status: 'CONNECTED' }
    | { status: 'AUTH_FAILED'; institutionMessage: string | null }
    | { status: 'UNAVAILABLE' };

/** 연동된 계좌·카드 한 건 (Back_end LinkedAccountResponse) */
export interface LinkedAccountResponse {
    linkedAccountId: number;
    institutionCode: string;
    institutionName: string;
    type: InstitutionType;
    accountName: string | null;
    accountNumberLast4: string | null;
    /** 카드는 null */
    balance: number | null;
    isActive: boolean;
    status: string;
    lastSyncedAt: string | null;
}

/** GET /linked-accounts (해제된 계좌는 빠진다) */
export interface LinkedAccountListResponse {
    totalBalance: number;
    lastSyncedAt: string | null;
    linkedAccounts: LinkedAccountResponse[];
}
