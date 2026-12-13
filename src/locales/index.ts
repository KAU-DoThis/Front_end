import deCommon from './de/common.json';
import deNotification from './de/notification.json';
import deReport from './de/report.json';
import deTransaction from './de/transaction.json';
import enCommon from './en/common.json';
import enNotification from './en/notification.json';
import enReport from './en/report.json';
import enTransaction from './en/transaction.json';
import esCommon from './es/common.json';
import esNotification from './es/notification.json';
import esReport from './es/report.json';
import esTransaction from './es/transaction.json';
import frCommon from './fr/common.json';
import frNotification from './fr/notification.json';
import frReport from './fr/report.json';
import frTransaction from './fr/transaction.json';
import jaCommon from './ja/common.json';
import jaNotification from './ja/notification.json';
import jaReport from './ja/report.json';
import jaTransaction from './ja/transaction.json';
import koCommon from './ko/common.json';
import koNotification from './ko/notification.json';
import koReport from './ko/report.json';
import koTransaction from './ko/transaction.json';
import viCommon from './vi/common.json';
import viNotification from './vi/notification.json';
import viReport from './vi/report.json';
import viTransaction from './vi/transaction.json';
import zhCommon from './zh/common.json';
import zhNotification from './zh/notification.json';
import zhReport from './zh/report.json';
import zhTransaction from './zh/transaction.json';

/** 앱에서 고를 수 있는 언어 (첫 번째가 기본값). 서버에는 Accept-Language로 이 코드를 그대로 보낸다. */
export const LANGUAGES = ['ko', 'en', 'ja', 'zh', 'es', 'fr', 'de', 'vi'] as const;
export type Language = (typeof LANGUAGES)[number];

/** 기본 언어는 LANGUAGES 첫 번째 값 하나로만 정한다. (순서를 바꾸면 기본값도 같이 바뀐다) */
export const DEFAULT_LANGUAGE: Language = LANGUAGES[0];

/** 언어 선택 목록에 보여줄 이름 (각 언어로 적는다) */
export const LANGUAGE_NAMES: Record<Language, string> = {
    ko: '한국어',
    en: 'English',
    ja: '日本語',
    zh: '简体中文',
    es: 'Español',
    fr: 'Français',
    de: 'Deutsch',
    vi: 'Tiếng Việt',
};

/**
 * 언어별 문구. 네임스페이스는 common + 도메인(features 폴더 이름)으로 나눈다.
 * 새 네임스페이스를 만들면 모든 언어에 등록한다. (ko가 기준, 나머지는 ko를 번역해 채운다)
 */
export const resources = {
    ko: {
        common: koCommon,
        notification: koNotification,
        report: koReport,
        transaction: koTransaction,
    },
    en: {
        common: enCommon,
        notification: enNotification,
        report: enReport,
        transaction: enTransaction,
    },
    ja: {
        common: jaCommon,
        notification: jaNotification,
        report: jaReport,
        transaction: jaTransaction,
    },
    zh: {
        common: zhCommon,
        notification: zhNotification,
        report: zhReport,
        transaction: zhTransaction,
    },
    es: {
        common: esCommon,
        notification: esNotification,
        report: esReport,
        transaction: esTransaction,
    },
    fr: {
        common: frCommon,
        notification: frNotification,
        report: frReport,
        transaction: frTransaction,
    },
    de: {
        common: deCommon,
        notification: deNotification,
        report: deReport,
        transaction: deTransaction,
    },
    vi: {
        common: viCommon,
        notification: viNotification,
        report: viReport,
        transaction: viTransaction,
    },
} as const;

export const DEFAULT_NAMESPACE = 'common';
