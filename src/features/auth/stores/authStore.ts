import { create } from 'zustand';

import {
    completeMockOnboarding,
    getUserSettings,
    logout as logoutApi,
} from '@/features/auth/api/authApi';
import { logoutKakaoSdk } from '@/features/auth/lib/kakaoSdk';
import { removePushToken } from '@/features/notification/lib/pushToken';
import { resetPushPermissionPrompt } from '@/features/notification/hooks/usePushPermissionPrompt';
import { closeSession, setSessionExpiredHandler } from '@/lib/apiClient';
import { USE_MOCK } from '@/lib/mock';
import { queryClient } from '@/lib/queryClient';
import { tokenStorage } from '@/lib/tokenStorage';
import type { OnboardingStep } from '@/features/auth/types/auth';
import { ApiError } from '@/shared/types/api';

interface AuthState {
    isLoggedIn: boolean;
    /** 로그인했지만 온보딩을 아직 마치지 않았는지. true면 홈 대신 온보딩 화면만 열린다. */
    needsOnboarding: boolean;
    /** 서버가 계산한 온보딩 단계. 온보딩 화면은 이 단계부터 연다. (아직 받지 않았으면 null) */
    onboardingStep: OnboardingStep | null;
    /**
     * 앱 시작 때 서버 온보딩 상태를 받지 못했는지. true면 홈·온보딩 대신 다시 시도 화면을 연다.
     * (온보딩 중인 사용자가 홈으로 들어가면 다시 온보딩으로 돌아올 길이 없어서)
     */
    onboardingCheckFailed: boolean;
    /** restore()가 끝났는지. 끝나기 전에는 로그인/홈 중 어디로 갈지 정할 수 없다. */
    isRestored: boolean;
    /** 앱 시작 시 저장된 토큰으로 로그인 상태 복원 */
    restore: () => Promise<void>;
    /** 온보딩 상태를 다시 받는다. 또 실패하면 onboardingCheckFailed를 그대로 둔다. */
    retryOnboardingCheck: () => Promise<void>;
    /** 토큰을 저장하고 서버 온보딩 상태를 받아 로그인한다. 온보딩 상태를 받지 못하면 실패한다. */
    login: (accessToken: string, refreshToken: string | undefined) => Promise<void>;
    /** 블록 구성까지 마치면 부른다. 상태가 바뀌면 루트 레이아웃이 홈으로 보낸다. */
    completeOnboarding: () => void;
    /** 블록 구성을 초기화한 뒤 부른다. 루트 레이아웃이 온보딩 블록 구성(04)으로 보낸다. */
    restartBlockSetup: () => void;
    /** 서버의 리프레시 토큰을 폐기하고 로그아웃한다. 서버 요청이 실패해도 앱에서는 로그아웃한다. */
    logout: () => Promise<void>;
    /** 토큰 재발급까지 실패했을 때. 서버에 알리지 않고 저장된 토큰만 지운다. */
    expireSession: () => Promise<void>;
}

/**
 * 저장된 토큰과 이전 계정의 조회 결과를 지운다.
 * 토큰 삭제가 실패해도 나머지는 정리하고, 부르는 쪽이 로그아웃 상태로 바꿀 수 있게 오류를 넘기지 않는다.
 */
async function clearSession() {
    await tokenStorage.clear().catch(() => undefined);
    // 다른 계정으로 로그인했을 때 이전 계정의 데이터(블록 제안·홈 등)가 보이지 않도록 캐시를 비운다.
    queryClient.clear();
}

/**
 * 서버 온보딩 상태(GET /users/me/settings)로 온보딩을 거쳐야 하는지 정한다.
 * 서버 단계는 동의 → 연동 → 튜토리얼 → 블록 확정 순으로 계산되는데, 튜토리얼은 건너뛸 수 있다.
 * 그래서 블록을 이미 확정했으면 튜토리얼 여부와 상관없이 홈으로 보낸다. (다시 확정하면 서버가 거절한다)
 * TODO: 동의(CONSENT) 단계면 동의 화면으로 보낸다. 지금은 연결 화면부터 시작한다.
 */
async function fetchOnboarding() {
    const { blocksConfirmed, onboardingStep } = await getUserSettings();
    return { needsOnboarding: !blocksConfirmed && onboardingStep !== 'DONE', onboardingStep };
}

export const useAuthStore = create<AuthState>((set) => ({
    isLoggedIn: false,
    needsOnboarding: false,
    onboardingStep: null,
    onboardingCheckFailed: false,
    isRestored: false,

    async restore() {
        try {
            const accessToken = await tokenStorage.getAccessToken();
            if (!accessToken) {
                set({ isLoggedIn: false, needsOnboarding: false, onboardingCheckFailed: false });
                return;
            }
            try {
                // 온보딩 중에 앱을 껐다 켜도 서버 단계를 보고 온보딩으로 돌아간다.
                const onboarding = await fetchOnboarding();
                set({ isLoggedIn: true, ...onboarding, onboardingCheckFailed: false });
            } catch (error) {
                // 토큰이 만료돼 재발급까지 실패했으면(401) 세션 만료 처리가 로그인 화면으로 보낸다.
                if (error instanceof ApiError && error.status === 401) {
                    set({
                        isLoggedIn: false,
                        needsOnboarding: false,
                        onboardingCheckFailed: false,
                    });
                    return;
                }
                // 네트워크 오류 등으로 상태를 받지 못하면 로그인은 유지하고 다시 시도 화면을 연다.
                set({ isLoggedIn: true, needsOnboarding: false, onboardingCheckFailed: true });
            }
        } catch {
            // 토큰을 읽지 못하면 비로그인 상태로 시작한다.
            set({ isLoggedIn: false, needsOnboarding: false, onboardingCheckFailed: false });
        } finally {
            // 토큰을 읽다 실패해도 로그인 화면으로라도 진입할 수 있게 한다.
            set({ isRestored: true });
        }
    },

    async retryOnboardingCheck() {
        try {
            const onboarding = await fetchOnboarding();
            set({ ...onboarding, onboardingCheckFailed: false });
        } catch {
            // 재발급까지 실패했으면(401) 세션 만료 처리가 로그인 화면으로 보낸다. 그 밖에는 다시 시도 화면에 머문다.
        }
    },

    async login(accessToken, refreshToken) {
        // 이전 세션의 토큰이 남지 않도록 비운 뒤 저장한다. (온보딩 상태 요청에 이 토큰을 쓴다)
        await tokenStorage.clear();
        await tokenStorage.setTokens(accessToken, refreshToken);

        let onboarding: Awaited<ReturnType<typeof fetchOnboarding>>;
        try {
            onboarding = await fetchOnboarding();
        } catch (error) {
            // 어느 화면으로 갈지 모른 채 로그인 상태로 두지 않는다. 토큰을 지우고 다시 시도하게 한다.
            await clearSession();
            throw error;
        }

        // 홈이 잠깐 보였다가 온보딩으로 튀지 않도록 두 값을 한 번에 바꾼다.
        set({ isLoggedIn: true, ...onboarding, onboardingCheckFailed: false });
    },

    restartBlockSetup() {
        set({ needsOnboarding: true, onboardingStep: 'BLOCKS' });
    },

    completeOnboarding() {
        if (USE_MOCK) {
            completeMockOnboarding();
        }
        set({ needsOnboarding: false });
    },

    async logout() {
        // 이 기기로 푸시가 가지 않게 토큰을 먼저 지운다. 인증이 필요해 access 토큰을 지우기 전에 보낸다.
        // closeSession 안에서는 재발급이 막혀 만료된 토큰이면 실패하므로 그 전에 보낸다. 실패해도 로그아웃은 이어 간다.
        await removePushToken();
        await resetPushPermissionPrompt();
        // 카카오로 로그인했으면 SDK 토큰도 지운다. 카카오 서버가 늦어도 몇 초 뒤 넘어가서 로그아웃이 멈추지 않는다.
        // (카카오톡에 로그인된 계정은 그대로라, 다른 계정을 쓰려면 카카오톡에서 계정을 바꿔야 한다)
        if (!USE_MOCK) {
            await logoutKakaoSdk();
        }
        await closeSession(async () => {
            // 토큰을 읽지 못해도 앱에서는 로그아웃한다.
            const refreshToken = await tokenStorage.getRefreshToken().catch(() => null);
            // 목업 토큰은 서버가 모르는 값이라 목업 모드에서는 서버에 보내지 않는다.
            if (refreshToken && !USE_MOCK) {
                // 이미 만료된 토큰이면 서버가 거절하지만, 앱에서는 그대로 로그아웃한다.
                await logoutApi(refreshToken).catch(() => undefined);
            }
            await clearSession();
        });
        set({ isLoggedIn: false, needsOnboarding: false, onboardingCheckFailed: false });
    },

    async expireSession() {
        await closeSession(clearSession);
        set({ isLoggedIn: false, needsOnboarding: false, onboardingCheckFailed: false });
    },
}));

// 재발급까지 실패하면 로그인 화면으로 보낸다. (루트 레이아웃 가드가 isLoggedIn을 보고 이동)
setSessionExpiredHandler(() => {
    void useAuthStore.getState().expireSession();
});
