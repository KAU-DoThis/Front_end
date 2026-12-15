import { getRandomValues } from 'expo-crypto';

// Hermes에는 crypto.getRandomValues가 없다. 안전한 난수가 필요한 라이브러리(node-forge)보다 먼저 불러 채운다.
const scope = globalThis as { crypto?: { getRandomValues?: unknown } };
if (typeof scope.crypto?.getRandomValues !== 'function') {
    scope.crypto = { ...scope.crypto, getRandomValues };
}
