/**
 * 한글을 키보드로 치듯 자음·모음을 하나씩 더해 가는 단계를 만든다.
 * 예: '닭' → ㄷ · 다 · 달 · 닭, '과' → ㄱ · 고 · 과. 한글이 아닌 글자는 한 번에 나온다.
 */

const SYLLABLE_START = 0xac00;
const SYLLABLE_END = 0xd7a3;
const MEDIAL_COUNT = 21;
const FINAL_COUNT = 28;
const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

/** 겹모음은 앞 모음을 먼저 친다. (ㅘ = ㅗ + ㅏ) 값은 모음 순번 */
const FIRST_MEDIAL: Record<number, number> = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 };
/** 겹받침은 앞 받침을 먼저 친다. (ㄺ = ㄹ + ㄱ) 값은 받침 순번 */
const FIRST_FINAL: Record<number, number> = {
    3: 1,
    5: 4,
    6: 4,
    9: 8,
    10: 8,
    11: 8,
    12: 8,
    13: 8,
    14: 8,
    15: 8,
    18: 17,
};

const compose = (initial: number, medial: number, final = 0) =>
    String.fromCharCode(SYLLABLE_START + (initial * MEDIAL_COUNT + medial) * FINAL_COUNT + final);

/** 한 글자를 치는 동안 보이는 모양들 (마지막이 완성된 글자) */
function syllableSteps(character: string): string[] {
    const code = character.charCodeAt(0);
    if (code < SYLLABLE_START || code > SYLLABLE_END) return [character];
    const offset = code - SYLLABLE_START;
    const initial = Math.floor(offset / (MEDIAL_COUNT * FINAL_COUNT));
    const medial = Math.floor(offset / FINAL_COUNT) % MEDIAL_COUNT;
    const final = offset % FINAL_COUNT;

    const steps = [INITIALS[initial]];
    if (FIRST_MEDIAL[medial] !== undefined) steps.push(compose(initial, FIRST_MEDIAL[medial]));
    steps.push(compose(initial, medial));
    if (FIRST_FINAL[final] !== undefined) steps.push(compose(initial, medial, FIRST_FINAL[final]));
    if (final > 0) steps.push(compose(initial, medial, final));
    return steps;
}

/** 문장을 치는 동안 화면에 보이는 문자열들. 첫 단계는 첫 자음, 마지막 단계는 완성된 문장이다. */
export function hangulTypingFrames(message: string): string[] {
    const frames: string[] = [];
    let typed = '';
    for (const character of Array.from(message)) {
        for (const step of syllableSteps(character)) {
            frames.push(typed + step);
        }
        typed += character;
    }
    return frames;
}
