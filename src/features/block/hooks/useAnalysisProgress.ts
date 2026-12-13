import { useEffect, useState } from 'react';

/**
 * 계좌 분석이 다 되기까지 걸리는 시간 (시안: 분석은 1~2분쯤 걸려요)
 * TODO: 서버에 분석 진행률 API가 생기면 그 값으로 바꾼다. 지금은 시간이 지나면 끝난 것으로 본다.
 */
const ANALYSIS_DURATION_MS = 60_000;
const TICK_MS = 500;

/** 튜토리얼 위쪽 칩 · 분석 대기 화면이 쓰는 계좌 분석 진행률 (0~100) */
export function useAnalysisProgress() {
    const [startedAt] = useState(() => Date.now());
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            const next = Math.min(
                100,
                Math.floor(((Date.now() - startedAt) / ANALYSIS_DURATION_MS) * 100),
            );
            setProgress(next);
            if (next >= 100) {
                clearInterval(timer);
            }
        }, TICK_MS);
        return () => clearInterval(timer);
    }, [startedAt]);

    return { progress, isDone: progress >= 100 };
}
