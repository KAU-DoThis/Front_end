/**
 * 백엔드 공통 응답 래퍼 (Back_end `global/api/ApiResponse.java` 기준)
 *
 * 응답 형식이 바뀌면 이 파일과 `lib/apiClient.ts`만 수정하면 된다.
 */
export interface ApiResponse<T> {
    /** 백엔드 ApiResponse의 `Boolean isSuccess`(래퍼 타입)는 getter가 getIsSuccess()라 JSON 키도 isSuccess다. */
    isSuccess: boolean;
    /** 비즈니스 코드 (예: S201) */
    code: string;
    message: string;
    result: T;
}

/** 서버 응답 없이 실패한 경우(네트워크 끊김, 타임아웃 등)의 에러 코드 */
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';

/** 서버가 응답했지만 공통 응답 형식이 아닌 경우(프록시 오류 페이지 등)의 에러 코드 */
export const HTTP_ERROR_CODE = 'HTTP_ERROR';

/** 화면 분기는 message가 아니라 code 기준으로 처리한다. */
export class ApiError extends Error {
    readonly code: string;
    readonly status?: number;
    /** 에러 응답에 같이 온 result (예: 기관 인증 실패의 reason). 없으면 undefined */
    readonly result?: unknown;

    constructor(code: string, message: string, status?: number, result?: unknown) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.result = result;
    }
}
