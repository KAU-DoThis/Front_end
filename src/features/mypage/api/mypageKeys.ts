export const mypageKeys = {
    all: ['mypage'] as const,
    profile: () => [...mypageKeys.all, 'profile'] as const,
    linkedAccounts: () => [...mypageKeys.all, 'linked-accounts'] as const,
    agentRules: () => [...mypageKeys.all, 'agent-rules'] as const,
    notificationSettings: () => [...mypageKeys.all, 'notification-settings'] as const,
};
