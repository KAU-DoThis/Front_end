// node-forge는 불러올 때 crypto.getRandomValues가 있는지 보고, 없으면 약한 난수(시각 등)를 쓴다.
// Hermes에는 이 함수가 없어 expo-crypto로 먼저 채운다. 그래서 node-forge보다 먼저 불러야 한다.
import './randomValuesPolyfill';

import forge from 'node-forge';

/**
 * 기관 비밀번호를 CODEF 공개키로 암호화한다. (RSA PKCS#1 v1.5 → Base64, OAEP 아님)
 * 공개키는 PEM 헤더 없는 Base64 한 줄이다. 평문 비밀번호는 서버로 보내지 않는다.
 */
export function encryptPassword(password: string, publicKey: string) {
    const body = publicKey.match(/.{1,64}/g)?.join('\n') ?? publicKey;
    const pem = `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----`;
    const key = forge.pki.publicKeyFromPem(pem);
    return forge.util.encode64(key.encrypt(forge.util.encodeUtf8(password), 'RSAES-PKCS1-V1_5'));
}
