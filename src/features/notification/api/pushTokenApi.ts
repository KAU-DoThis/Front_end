import { request } from '@/lib/apiClient';

/**
 * 푸시 토큰 등록 (백엔드 PR #98 PushTokenController). 앱을 켤 때마다 보내도 된다.
 * 이미 있는 토큰이면 서버가 로그인한 사용자로 옮긴다.
 */
export const registerPushToken = (token: string) =>
    request<null>({ method: 'POST', url: '/push-tokens', data: { token } });

/** 푸시 토큰 삭제 (로그아웃 때). Expo 토큰의 [ ]는 인코딩해서 보낸다. 없는 토큰이어도 200 */
export const deletePushToken = (token: string) =>
    request<null>({ method: 'DELETE', url: `/push-tokens/${encodeURIComponent(token)}` });
