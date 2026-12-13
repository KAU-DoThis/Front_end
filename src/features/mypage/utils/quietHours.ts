/** "09:00" → 9 */
export function toHour(hourMinute: string) {
    return Number(hourMinute.slice(0, 2));
}

/** 9 → "09:00" */
export function toHourMinute(hour: number) {
    return `${String(hour).padStart(2, '0')}:00`;
}

/** "09:00" → "9:00" (시안 표기, 앞자리 0을 뺀다) */
export function formatHourMinute(hourMinute: string) {
    return hourMinute.replace(/^0(\d)/, '$1');
}
