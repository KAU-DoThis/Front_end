/**
 * 소진 속도 예상선 계산 (02 생활비 '소진 속도' 카드)
 * - 예상선: 오늘 누적에서 시작해 지난달 같은 날의 하루 사용액을 이어 붙인다. (큰 지출 날 계단처럼 꺾임)
 *   지난달 기록이 없으면 지금까지 하루 평균으로 곧게 잇는다.
 * - 큰 지출 날: 남은 기간 중 지난달 하루 사용액이 지난달 하루 평균의 2배 이상인 날 (큰 순서로 최대 2개)
 *
 * day는 기간 시작일 = 1, 0은 기간 시작 전(누적 0)이다. (blockDetailMapper와 같은 기준)
 * node로 바로 돌리는 확인 스크립트(burnProjection.check.ts)가 불러가서 다른 파일을 import하지 않는다.
 */

export interface DayAmount {
    day: number;
    amount: number;
}

export interface BigSpendDay {
    day: number;
    /** 지난달 그날 하루 사용액 */
    amount: number;
    /** 예상선 위 그날 누적 (차트 점 높이) */
    cumulative: number;
}

export interface BurnProjection {
    /** 오늘 (actual 마지막 날) */
    todayDay: number;
    /** 오늘 점부터 기간 끝까지 하루 한 점 */
    projected: DayAmount[];
    /** 실제·예상 누적이 예산에 처음 닿는 날. 기간 안에 안 닿으면 null */
    depletionDay: number | null;
    bigSpendDays: BigSpendDay[];
}

const BIG_SPEND_RATIO = 2;
const BIG_SPEND_LIMIT = 2;

/** 그날까지의 누적. 빈 날은 앞 점 값을 그대로 쓴다. (서버는 하루 한 점을 준다) */
function cumulativeAt(series: DayAmount[], day: number) {
    let amount = 0;
    for (const point of series) {
        if (point.day > day) break;
        amount = point.amount;
    }
    return amount;
}

export function projectBurn({
    actual,
    previous,
    totalDays,
    budget,
}: {
    actual: DayAmount[];
    previous: DayAmount[] | null;
    totalDays: number;
    budget: number;
}): BurnProjection {
    const today = actual[actual.length - 1] ?? { day: 0, amount: 0 };
    const previousLastDay = previous?.[previous.length - 1]?.day ?? 0;
    const previousAverage =
        previous && previousLastDay > 0
            ? cumulativeAt(previous, previousLastDay) / previousLastDay
            : 0;
    const hasPrevious = !!previous && previousLastDay > 0;

    // 지난달이 이번 달보다 짧으면(30일 < 31일) 넘치는 날은 지난달 하루 평균으로 채운다.
    const dailyAt = (day: number) =>
        day <= previousLastDay
            ? cumulativeAt(previous ?? [], day) - cumulativeAt(previous ?? [], day - 1)
            : previousAverage;

    // 평균을 하루씩 더하면 소수 오차가 쌓여 예산에 딱 닿는 날을 놓친다. 오늘 이후 합을 한 번에 구해 원 단위로 반올림한다.
    const addedUntil = (day: number) => {
        if (!hasPrevious) return today.day > 0 ? (today.amount * (day - today.day)) / today.day : 0;
        const within =
            cumulativeAt(previous, Math.min(day, previousLastDay)) -
            cumulativeAt(previous, Math.min(today.day, previousLastDay));
        const overflowDays = Math.max(0, day - Math.max(previousLastDay, today.day));
        return within + (overflowDays * cumulativeAt(previous, previousLastDay)) / previousLastDay;
    };

    const projected: DayAmount[] = [today];
    for (let day = today.day + 1; day <= totalDays; day += 1) {
        projected.push({ day, amount: Math.round(today.amount + addedUntil(day)) });
    }

    const depletionDay =
        budget > 0
            ? ([...actual, ...projected.slice(1)].find((point) => point.amount >= budget)?.day ??
              null)
            : null;

    const bigSpendDays =
        hasPrevious && previousAverage > 0
            ? projected
                  .slice(1)
                  .filter((point) => point.day <= previousLastDay)
                  .map((point) => ({
                      day: point.day,
                      amount: dailyAt(point.day),
                      cumulative: point.amount,
                  }))
                  .filter((point) => point.amount >= previousAverage * BIG_SPEND_RATIO)
                  .sort((a, b) => b.amount - a.amount)
                  .slice(0, BIG_SPEND_LIMIT)
                  .sort((a, b) => a.day - b.day)
            : [];

    return { todayDay: today.day, projected, depletionDay, bigSpendDays };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 기간 day(시작일 = 1) → 달력 날짜 yyyy-MM-dd */
export function toPeriodDate(periodStartDate: string, day: number) {
    const start = Date.parse(periodStartDate.slice(0, 10));
    return new Date(start + (day - 1) * DAY_MS).toISOString().slice(0, 10);
}

/** 달력 날짜 → 기간 day (시작일 = 1) */
export function toPeriodDay(periodStartDate: string, date: string) {
    return (
        Math.round(
            (Date.parse(date.slice(0, 10)) - Date.parse(periodStartDate.slice(0, 10))) / DAY_MS,
        ) + 1
    );
}

/**
 * 오늘 다음 날 ~ 기간 끝 사이에서 매월 payDay일에 해당하는 기간 day (없으면 null)
 * payDay가 그달 말일보다 크면(31일 납부 · 30일인 달) 말일로 본다.
 */
export function findPayDay({
    periodStartDate,
    todayDay,
    totalDays,
    payDay,
}: {
    periodStartDate: string;
    todayDay: number;
    totalDays: number;
    payDay: number;
}) {
    for (let day = todayDay + 1; day <= totalDays; day += 1) {
        const [year, month, date] = toPeriodDate(periodStartDate, day).split('-').map(Number);
        const lastDate = new Date(Date.UTC(year, month, 0)).getUTCDate();
        if (date === Math.min(payDay, lastDate)) return day;
    }
    return null;
}
