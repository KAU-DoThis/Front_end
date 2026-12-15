import type {
    AgreementType,
    ConsentItemListResponse,
    ConsentSaveRequest,
    ConsentSaveResponse,
    KakaoLoginRequest,
    KakaoLoginResponse,
    LoginRequest,
    LoginResponse,
    SignUpRequest,
    SignUpResponse,
    UserSettings,
    UserSettingsUpdateRequest,
    VerifyEmailRequest,
    VerifyEmailResponse,
} from '@/features/auth/types/auth';
import { AUTH_ERROR_CODE } from '@/features/auth/types/auth';
import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';
import { todayInKorea } from '@/lib/date';
import { tokenStorage } from '@/lib/tokenStorage';
import { ApiError } from '@/shared/types/api';

/**
 * 목업 모드(USE_MOCK) 전용 목업 계정. 백엔드 없이 로그인 이후 화면을 확인할 때 쓴다.
 * 서버 모드는 로그인 API(/auth/login)를 쓴다.
 */
export const DEV_MOCK_ACCOUNT = {
    // 실제 사용자와 겹치지 않도록 예약된 도메인(example.com)을 쓴다.
    email: 'test@example.com',
    password: 'test1234',
} as const;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * 목업 모드에서 목업으로 가입한 계정 (이메일 → 비밀번호).
 * 가입한 계정으로 다시 로그인하는 흐름을 확인할 수 있게 메모리에만 둔다. 앱을 끄면 사라진다.
 */
const devSignedUpAccounts = new Map<string, string>();

/** 목업 로그인·가입이 주는 액세스 토큰. 저장된 토큰이 이 값이면 목업 세션이다. */
const DEV_MOCK_ACCESS_TOKEN = 'dev-mock-access-token';

/** 지금 세션이 목업 로그인인지. 앱을 다시 켜도 알 수 있게 저장된 토큰으로 판단한다. */
async function isMockSession() {
    return USE_MOCK && (await tokenStorage.getAccessToken()) === DEV_MOCK_ACCESS_TOKEN;
}

/**
 * 목업 모드 전용 온보딩 상태. 목업으로 가입한 계정은 온보딩을 마칠 때까지 LINK 단계다.
 * 메모리에만 두므로 앱을 끄면 사라지고, 그때는 온보딩을 마친 것으로 본다.
 */
const devOnboardingPendingEmails = new Set<string>();
/**
 * 목업 모드에서 가입은 됐지만 약관 동의를 저장하지 않은 계정. (카카오는 서버가 먼저 가입시킨다)
 * 약관 화면에서 나갔다가 다시 로그인하면 동의부터 받는 흐름을 확인할 수 있다.
 */
const devConsentPendingEmails = new Set<string>();
/** 목업 모드에서 가입만 하고 이메일 인증을 안 한 계정. 로그인하면 AUTH_EMAIL_NOT_VERIFIED로 막는다. */
const devUnverifiedEmails = new Set<string>();
/** 지금 목업으로 로그인한 계정. 앱을 다시 켜면 null이 되고, 그때는 온보딩을 마친 것으로 본다. */
let devMockCurrentEmail: string | null = null;

/** 목업 모드에서 블록 구성까지 마치면 부른다. */
export function completeMockOnboarding() {
    if (devMockCurrentEmail) {
        devOnboardingPendingEmails.delete(devMockCurrentEmail);
    }
}

function mockUserSettings(): UserSettings {
    const isPending =
        devMockCurrentEmail !== null && devOnboardingPendingEmails.has(devMockCurrentEmail);
    const needsConsent =
        devMockCurrentEmail !== null && devConsentPendingEmails.has(devMockCurrentEmail);
    return {
        onboardingStep: needsConsent ? 'CONSENT' : isPending ? 'LINK' : 'DONE',
        hasLinkedAccount: !isPending,
        tutorialDone: !isPending,
        blocksConfirmed: !isPending,
        blocksConfirmedAt: isPending ? null : `${todayInKorea().slice(0, 8)}01T00:00:00`,
        nickname: null,
        plan: 'FREE',
    };
}

/** 목업으로 로그인할 이메일인지 (목업 계정이거나 목업으로 가입한 계정) */
export const isMockLoginEmail = (email: string) => {
    const normalized = normalizeEmail(email);
    return normalized === DEV_MOCK_ACCOUNT.email || devSignedUpAccounts.has(normalized);
};

function mockLogin(body: LoginRequest): Promise<LoginResponse> {
    return new Promise((resolve, reject) => {
        // 로딩 상태도 확인할 수 있게 약간 지연한다.
        setTimeout(() => {
            const email = normalizeEmail(body.email);
            const expectedPassword =
                email === DEV_MOCK_ACCOUNT.email
                    ? DEV_MOCK_ACCOUNT.password
                    : devSignedUpAccounts.get(email);
            if (
                expectedPassword !== undefined &&
                body.password === expectedPassword &&
                devUnverifiedEmails.has(email)
            ) {
                reject(
                    new ApiError(
                        AUTH_ERROR_CODE.EMAIL_NOT_VERIFIED,
                        '이메일 인증이 필요합니다. 인증번호를 다시 보냈습니다.',
                        403,
                    ),
                );
            } else if (expectedPassword !== undefined && body.password === expectedPassword) {
                devMockCurrentEmail = email;
                resolve({
                    accessToken: DEV_MOCK_ACCESS_TOKEN,
                    refreshToken: 'dev-mock-refresh-token',
                });
            } else {
                reject(
                    new ApiError(
                        AUTH_ERROR_CODE.INVALID_CREDENTIALS,
                        '이메일 또는 비밀번호가 일치하지 않습니다.',
                        401,
                    ),
                );
            }
        }, 500);
    });
}

export const login = (body: LoginRequest) => {
    if (USE_MOCK && isMockLoginEmail(body.email)) {
        return mockLogin(body);
    }
    return request<LoginResponse>({ method: 'POST', url: '/auth/login', data: body });
};

/** 목업 카카오 로그인 계정. 실제 사용자와 겹치지 않도록 예약된 도메인을 쓴다. */
const DEV_MOCK_KAKAO_EMAIL = 'kakao@example.com';

/**
 * 목업 카카오 로그인. 앱을 켠 뒤 처음 누르면 신규 가입(약관 동의부터), 다음부터는 기존 회원으로 응답한다.
 * 메모리에만 두므로 앱을 끄면 다시 신규 가입부터 시작한다.
 */
function mockKakaoLogin() {
    return delay<KakaoLoginResponse>(() => {
        const isNewUser = !devSignedUpAccounts.has(DEV_MOCK_KAKAO_EMAIL);
        if (isNewUser) {
            // 비밀번호로는 로그인할 수 없게 빈 값으로 둔다. (카카오 계정은 비밀번호가 없다)
            devSignedUpAccounts.set(DEV_MOCK_KAKAO_EMAIL, '');
            devOnboardingPendingEmails.add(DEV_MOCK_KAKAO_EMAIL);
            devConsentPendingEmails.add(DEV_MOCK_KAKAO_EMAIL);
        }
        devMockCurrentEmail = DEV_MOCK_KAKAO_EMAIL;
        return {
            accessToken: DEV_MOCK_ACCESS_TOKEN,
            refreshToken: 'dev-mock-refresh-token',
            isNewUser,
        };
    });
}

/** 카카오 로그인. 카카오 SDK로 받은 토큰을 보내고, 처음이면 서버가 카카오 이메일로 가입시킨다. */
export const kakaoLogin = (body: KakaoLoginRequest) => {
    if (USE_MOCK) {
        return mockKakaoLogin();
    }
    return request<KakaoLoginResponse>({ method: 'POST', url: '/auth/kakao', data: body });
};

/** 로그아웃. 서버의 리프레시 토큰을 폐기한다. */
export const logout = (refreshToken: string) =>
    request<null>({ method: 'POST', url: '/auth/logout', data: { refreshToken } });

/** 목업 모드(USE_MOCK)에서는 가입·인증·약관 동의 저장도 목업으로 처리한다. */
const USE_SIGN_UP_MOCK = USE_MOCK;

/** 목업 인증번호. 이 번호를 넣으면 인증에 성공한다. */
export const DEV_MOCK_VERIFICATION_CODE = '123456';

/** 로딩 상태도 확인할 수 있게 약간 지연한다. */
function delay<T>(run: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            try {
                resolve(run());
            } catch (error) {
                reject(error);
            }
        }, 500);
    });
}

/**
 * 이메일 가입. 서버가 가입한 이메일로 6자리 인증번호를 보낸다. 토큰은 인증 후 로그인에서 받는다.
 * 이미 가입된 이메일이면 AUTH_EMAIL_DUPLICATED(409). 목업은 메일을 보내지 않고 인증번호가 DEV_MOCK_VERIFICATION_CODE다.
 */
export const signUp = (body: SignUpRequest) => {
    if (USE_SIGN_UP_MOCK) {
        return delay<SignUpResponse>(() => {
            if (isMockLoginEmail(body.email)) {
                throw new ApiError(
                    AUTH_ERROR_CODE.EMAIL_ALREADY_EXISTS,
                    '이미 가입된 이메일입니다.',
                    409,
                );
            }
            // 로그아웃 뒤 같은 이메일·비밀번호로 다시 로그인할 수 있게 기억해 둔다.
            const email = normalizeEmail(body.email);
            devSignedUpAccounts.set(email, body.password);
            devUnverifiedEmails.add(email);
            devOnboardingPendingEmails.add(email);
            devConsentPendingEmails.add(email);
            return { email };
        });
    }
    return request<SignUpResponse>({ method: 'POST', url: '/auth/signup', data: body });
};

/**
 * 인증번호 확인 (유효 10분). 틀리면 AUTH_VERIFY_CODE_INVALID, 만료됐거나 5번 틀리면 AUTH_VERIFY_CODE_EXPIRED.
 * 새 번호는 로그인 요청으로 받는다. (인증 전 계정이 로그인하면 서버가 새 번호를 보낸다)
 */
export const verifyEmail = (body: VerifyEmailRequest) => {
    if (USE_SIGN_UP_MOCK) {
        return delay<VerifyEmailResponse>(() => {
            if (body.code !== DEV_MOCK_VERIFICATION_CODE) {
                throw new ApiError(
                    AUTH_ERROR_CODE.INVALID_VERIFICATION_CODE,
                    '인증번호가 올바르지 않습니다.',
                    400,
                );
            }
            const email = normalizeEmail(body.email);
            devUnverifiedEmails.delete(email);
            return { email };
        });
    }
    return request<VerifyEmailResponse>({
        method: 'POST',
        url: '/auth/verify-email',
        data: body,
    });
};

/** 동의 항목 목록 (로그인 없이 열림) */
export const getConsentItems = () =>
    request<ConsentItemListResponse>({ method: 'GET', url: '/consents/items' });

/**
 * 동의 저장. accessToken을 주면 저장된 토큰 대신 이 토큰으로 보낸다.
 * (가입 직후에는 로그인 상태로 바꾸기 전에 저장해야 해서, 가입 응답 토큰을 직접 넘긴다)
 */
export const saveConsents = (body: ConsentSaveRequest, accessToken?: string) =>
    request<ConsentSaveResponse>({
        method: 'POST',
        url: '/users/me/consents',
        data: body,
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });

/** 동의 변경·철회 (PATCH /users/me/consents/{item}). 선택 항목(MARKETING)은 바로 저장된다. */
export const changeConsent = (item: AgreementType, body: { agreed: boolean; docVersion: string }) =>
    request<unknown>({ method: 'PATCH', url: `/users/me/consents/${item}`, data: body });

/** 가입 직후 약관 동의 저장. 문서 버전은 서버가 내려준 값을 그대로 쓴다. */
export async function saveSignUpConsents(
    agreements: Record<AgreementType, boolean>,
    accessToken: string,
): Promise<ConsentSaveResponse> {
    if (USE_SIGN_UP_MOCK) {
        return delay(() => {
            if (devMockCurrentEmail) {
                devConsentPendingEmails.delete(devMockCurrentEmail);
            }
            return { onboardingStep: 'LINK' as const };
        });
    }
    const { items } = await getConsentItems();
    return saveConsents(
        {
            consents: items.map(({ item, docVersion }) => ({
                item,
                agreed: agreements[item] ?? false,
                docVersion,
            })),
        },
        accessToken,
    );
}

/**
 * 온보딩 상태. 목업으로 로그인했으면 목업 상태를 준다.
 * accessToken을 주면 저장된 토큰 대신 이 토큰으로 보낸다. (로그인 상태로 바꾸기 전에 동의 단계인지 볼 때)
 */
export const getUserSettings = async (accessToken?: string) => {
    if (accessToken ? accessToken === DEV_MOCK_ACCESS_TOKEN : await isMockSession()) {
        return delay(mockUserSettings);
    }
    return request<UserSettings>({
        method: 'GET',
        url: '/users/me/settings',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
};

/** 온보딩 상태 수정 (튜토리얼 완료 등). 바뀐 상태를 돌려준다. */
export const updateUserSettings = async (body: UserSettingsUpdateRequest) => {
    if (await isMockSession()) {
        return delay(mockUserSettings);
    }
    return request<UserSettings>({ method: 'PATCH', url: '/users/me/settings', data: body });
};
