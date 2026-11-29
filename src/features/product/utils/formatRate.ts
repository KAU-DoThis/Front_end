/** 연 금리(%)를 소수 한 자리로 보여준다. 둘째 자리가 있으면 둘째 자리까지. (3 → "3.0", 3.8 → "3.8", 3.25 → "3.25") */
export function formatRate(rate: number) {
    const hundredths = Math.round(rate * 100);
    return hundredths % 10 === 0 ? (hundredths / 100).toFixed(1) : (hundredths / 100).toFixed(2);
}
