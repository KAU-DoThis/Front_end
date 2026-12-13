// 소진 속도 예상선 계산 확인 (테스트 러너가 없어 node로 바로 돌린다)
// 실행: node src/features/block/utils/burnProjection.check.mjs
import assert from 'node:assert/strict';

import { findPayDay, projectBurn, toPeriodDate, toPeriodDay } from './burnProjection.ts';

const cumulative = (dailies) => {
    let sum = 0;
    return [
        { day: 0, amount: 0 },
        ...dailies.map((amount, i) => ({ day: i + 1, amount: (sum += amount) })),
    ];
};

// 지난달: 하루 10,000 + 5일에 50,000 (평균 = 90,000 / 5 = 18,000 → 2배 36,000 이상이 큰 지출)
const previous = cumulative([10_000, 10_000, 10_000, 10_000, 50_000]);
const actual = cumulative([20_000, 20_000]);

{
    const result = projectBurn({ actual, previous, totalDays: 5, budget: 100_000 });
    assert.equal(result.todayDay, 2);
    assert.deepEqual(
        result.projected.map((point) => point.amount),
        [40_000, 50_000, 60_000, 110_000],
        '지난달 하루 사용액을 오늘 누적에 이어 붙인다',
    );
    assert.equal(result.depletionDay, 5, '예산에 처음 닿는 날');
    assert.deepEqual(result.bigSpendDays, [{ day: 5, amount: 50_000, cumulative: 110_000 }]);
}

{
    const result = projectBurn({ actual, previous: null, totalDays: 5, budget: 1_000_000 });
    assert.deepEqual(
        result.projected.map((point) => point.amount),
        [40_000, 60_000, 80_000, 100_000],
        '지난달이 없으면 지금까지 하루 평균으로 잇는다',
    );
    assert.equal(result.depletionDay, null, '기간 안에 예산을 안 넘으면 null');
    assert.deepEqual(result.bigSpendDays, []);
}

{
    // 지난달이 3일뿐이면 넘치는 날은 지난달 평균(10,000)으로 채우고, 큰 지출 후보에서 뺀다.
    const result = projectBurn({
        actual,
        previous: cumulative([10_000, 10_000, 10_000]),
        totalDays: 5,
        budget: 0,
    });
    assert.deepEqual(
        result.projected.map((point) => point.amount),
        [40_000, 50_000, 60_000, 70_000],
    );
    assert.equal(result.depletionDay, null, '예산이 없으면 바닥 날을 계산하지 않는다');
}

{
    // 큰 지출 날은 큰 순서로 최대 2개, 날짜 순으로 돌려준다.
    const prev = cumulative([1, 1, 1, 30, 1, 40, 1, 50]);
    const result = projectBurn({
        actual: cumulative([1]),
        previous: prev,
        totalDays: 8,
        budget: 0,
    });
    assert.deepEqual(
        result.bigSpendDays.map((point) => point.day),
        [6, 8],
    );
}

{
    // 평균을 하루씩 더하면 3999.99…가 되어 28일 바닥을 놓치던 경우 (1,000원 / 7일 → 28일에 4,000원)
    const result = projectBurn({
        actual: [
            { day: 0, amount: 0 },
            { day: 7, amount: 1_000 },
        ],
        previous: null,
        totalDays: 28,
        budget: 4_000,
    });
    assert.equal(result.depletionDay, 28);
}

assert.equal(toPeriodDate('2026-10-25', 1), '2026-10-25');
assert.equal(toPeriodDate('2026-10-25', 8), '2026-11-01');
assert.equal(toPeriodDay('2026-10-25', '2026-11-01'), 8);
assert.equal(
    findPayDay({ periodStartDate: '2026-10-01', todayDay: 14, totalDays: 31, payDay: 25 }),
    25,
);
assert.equal(
    findPayDay({ periodStartDate: '2026-10-01', todayDay: 14, totalDays: 31, payDay: 10 }),
    null,
);
assert.equal(
    findPayDay({ periodStartDate: '2026-11-01', todayDay: 1, totalDays: 30, payDay: 31 }),
    30,
    '31일 납부는 30일인 달에 말일로 본다',
);
assert.equal(
    findPayDay({ periodStartDate: '2026-10-25', todayDay: 3, totalDays: 31, payDay: 5 }),
    12,
);

console.log('burnProjection: ok');
