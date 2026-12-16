import { encryptPassword } from '@/features/connection/lib/encryptPassword';
import {
    CONNECTION_ERROR_CODE,
    type InstitutionCredentials,
    type InstitutionListResponse,
    type InstitutionType,
    type LinkInstitutionsResponse,
    type LinkOutcome,
    type LinkedAccountListResponse,
    type PublicKeyResponse,
} from '@/features/connection/types/connection';
import { INSTITUTIONS } from '@/features/connection/constants/institutions';
import { request } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';
import { ApiError } from '@/shared/types/api';

/** 서버 모드는 연동 API(/linked-accounts)를 쓰고, 목업 모드(USE_MOCK)에서는 목업으로 처리한다. */
const USE_CONNECTION_MOCK = USE_MOCK;

/** 카드는 CODEF 응답이 50초를 넘기도 해서 연동 요청만 2분 기다린다. (앱 기본 10초) */
const LINK_TIMEOUT_MS = 120_000;

/**
 * 목업 모드 전용
 * - 지원하지 않는 기관(서버 목록에 없음): 우리·카카오뱅크·토스뱅크·케이뱅크·현대·하나·BC카드 → 준비 중 화면
 * - 롯데카드: 연결할 카드가 없다는 응답 → 준비 중 화면
 * - 비밀번호 'wrong': 아이디·비밀번호 틀림
 */
const DEV_MOCK_UNSUPPORTED_CODES = new Set(['0090', '0092', '0089', '0302', '0313', '0305']);
const DEV_MOCK_NO_ACCOUNT_CODES = new Set(['0311']);
export const DEV_MOCK_WRONG_PASSWORD = 'wrong';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 연동된 계좌·카드 목록 */
export const getLinkedAccounts = () =>
    request<LinkedAccountListResponse>({ method: 'GET', url: '/linked-accounts' });

/** 연동할 수 있는 기관 (서버가 지원하는 기관만) */
export const getSupportedInstitutions = async (): Promise<InstitutionListResponse> => {
    if (USE_CONNECTION_MOCK) {
        await delay(300);
        return {
            institutions: [...INSTITUTIONS.BANK, ...INSTITUTIONS.CARD]
                .filter(({ code }) => !DEV_MOCK_UNSUPPORTED_CODES.has(code))
                .map(({ code, name, type }) => ({
                    institutionCode: code,
                    name,
                    type,
                    loginTypes: ['ID_PASSWORD'],
                })),
        };
    }
    return request<InstitutionListResponse>({ method: 'GET', url: '/institutions' });
};

/** CODEF 공개키. 서버 CODEF 계정과 키가 다르면 연동이 실패하므로 앱에 두지 않고 연동할 때마다 받는다. */
const getPublicKey = () =>
    request<PublicKeyResponse>({ method: 'GET', url: '/linked-accounts/public-key' });

/** 에러 응답의 result.reason (기관이 알려준 거절 사유) */
const toInstitutionMessage = (error: ApiError) => {
    const reason = (error.result as { reason?: unknown } | undefined)?.reason;
    return typeof reason === 'string' && reason.trim() !== '' ? reason : null;
};

/** 서버 에러 코드 → 이 기관의 결과. 화면에서 따로 다룰 에러(동의 필요·네트워크 등)는 그대로 던진다. */
function toLinkOutcome(code: string, institutionMessage: string | null): LinkOutcome | null {
    switch (code) {
        case CONNECTION_ERROR_CODE.ALREADY_LINKED:
            return { status: 'CONNECTED' };
        case CONNECTION_ERROR_CODE.INSTITUTION_AUTH_FAILED:
            return { status: 'AUTH_FAILED', institutionMessage };
        case CONNECTION_ERROR_CODE.ADDITIONAL_AUTH_UNSUPPORTED:
        case CONNECTION_ERROR_CODE.NO_ELIGIBLE_ACCOUNT:
        case CONNECTION_ERROR_CODE.INSTITUTION_NOT_SUPPORTED:
            return { status: 'UNAVAILABLE' };
        default:
            return null;
    }
}

async function mockLinkInstitution(
    institutionCode: string,
    { password }: InstitutionCredentials,
): Promise<LinkOutcome> {
    await delay(1_500);
    if (password === DEV_MOCK_WRONG_PASSWORD) {
        return {
            status: 'AUTH_FAILED',
            institutionMessage: '비밀번호가 일치하지 않습니다. (오류 2회 / 5회 초과 시 이용 제한)',
        };
    }
    if (DEV_MOCK_NO_ACCOUNT_CODES.has(institutionCode)) return { status: 'UNAVAILABLE' };
    return { status: 'CONNECTED' };
}

/**
 * 기관 1곳 연결 (POST /linked-accounts). 틀린 비밀번호를 그 화면에서 바로 다시 받으려고 1곳씩 보낸다.
 * 공개키는 보낼 때마다 새로 받는다. 중복 등록을 막으려고 자동 재시도하지 않는다.
 * 동의 필요(LINK_CONSENT_REQUIRED)·네트워크·시간 초과·서버 오류는 ApiError로 던진다.
 */
export const linkInstitution = async ({
    institution,
    credentials,
}: {
    institution: { institutionCode: string; type: InstitutionType };
    credentials: InstitutionCredentials;
}): Promise<LinkOutcome> => {
    if (USE_CONNECTION_MOCK) {
        return mockLinkInstitution(institution.institutionCode, credentials);
    }
    const { publicKey } = await getPublicKey();
    const { withdrawAccount } = credentials;
    try {
        const { linkedAccounts, failed } = await request<LinkInstitutionsResponse>({
            method: 'POST',
            url: '/linked-accounts',
            data: {
                institutions: [
                    {
                        ...institution,
                        loginType: 'ID_PASSWORD',
                        loginId: credentials.loginId,
                        encryptedPassword: encryptPassword(credentials.password, publicKey),
                        birthDate: credentials.birthDate,
                        ...(withdrawAccount && {
                            withdrawAccountNo: withdrawAccount.accountNo,
                            encryptedWithdrawAccountPassword: encryptPassword(
                                withdrawAccount.password,
                                publicKey,
                            ),
                        }),
                    },
                ],
            },
            timeout: LINK_TIMEOUT_MS,
        });
        if (linkedAccounts.length > 0 || failed.length === 0) return { status: 'CONNECTED' };
        const [{ code, message }] = failed;
        const outcome = toLinkOutcome(code, message);
        if (outcome) return outcome;
        throw new ApiError(code, message ?? '연결하지 못했습니다.');
    } catch (error) {
        if (error instanceof ApiError) {
            const outcome = toLinkOutcome(error.code, toInstitutionMessage(error));
            if (outcome) return outcome;
        }
        throw error;
    }
};
