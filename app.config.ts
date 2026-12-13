import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json 설정에 Android 푸시(FCM)용 google-services.json 경로만 더한다.
 * 파일은 git에 올리지 않고, EAS 빌드에서는 파일 환경변수 GOOGLE_SERVICES_JSON이 경로를 준다.
 * 로컬에서는 레포 루트의 google-services.json을 쓴다.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
    ...config,
    name: config.name ?? 'FINTRIS',
    slug: config.slug ?? 'fintris',
    android: {
        ...config.android,
        googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
});
