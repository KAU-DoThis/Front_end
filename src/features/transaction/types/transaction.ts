import type { BlockColor } from '@/shared/components/ui/BlockBeaker';
import type { Status } from '@/shared/components/ui/StatusTag';
import type { RichText } from '@/shared/types/richText';

// 화면에서 쓰는 거래 모양. 서버 응답(transactionResponse.ts)은 transactionMapper에서 이 모양으로 바꾼다.
// TODO: 맥락 질문은 API가 나오면 맞춘다. (지금은 시안 09-1 기준 가정값)

/** 소비 분석(shared)과 같이 쓰는 타입이라 shared에 두고 여기서 다시 내보낸다. */
export type { RichText };

/**
 * 거래 상태
 * - CONFIRMED: 확정
 * - PENDING: 임시 (빠른 입력으로 넣고 카드 내역을 기다리는 중, 서버 값은 PROVISIONAL)
 * - NEEDS_REVIEW: 확인 필요 (분류를 묻거나, 직접 넣은 거래가 카드 내역에 없을 때)
 */
export type TransactionStatus = 'CONFIRMED' | 'PENDING' | 'NEEDS_REVIEW';

/** 내역 탭 안의 거래 목록 / 소비 분석 */
export type TransactionTab = 'LIST' | 'ANALYSIS';

/** 거래 목록 상단 칩 필터 (블록·계좌는 따로 고른다) */
export type TransactionStatusFilter = 'ALL' | 'NEEDS_REVIEW' | 'PENDING';

/**
 * 확인이 필요한 이유
 * - CATEGORY_QUESTION: 무엇을 샀는지 묻는다. 에이전트 질문 시트(09-1)로 답한다.
 * - UNMATCHED_MANUAL: 서버가 유지·삭제 선택지를 줬다. 준 것만 보인다 (카드 거래는 유지만).
 */
export type TransactionReview =
    | { type: 'CATEGORY_QUESTION'; questionId: number }
    | { type: 'UNMATCHED_MANUAL'; message: string; canDelete: boolean };

/** 거래가 걸린 블록 (점 색 · 이름) */
export interface TransactionBlock {
    blockId: number;
    name: string;
    color: BlockColor;
    status: Status;
}

export interface TransactionItem {
    transactionId: number;
    /** ISO 8601 */
    occurredAt: string;
    /** 양수 금액 — 방향은 direction으로 본다. */
    amount: number;
    direction: 'IN' | 'OUT';
    merchantOrPayee: string | null;
    /** 분류 (없으면 결제 수단을 보여준다) */
    categoryName: string | null;
    /** 분류를 서버가 짐작한 것이라 확인이 필요하면 true (예: 생필품?) */
    isCategoryGuess: boolean;
    /** 결제 수단 — 현금은 분류가 없을 때 "현금"으로 보여준다. */
    paymentMethod: 'CARD' | 'ACCOUNT' | 'CASH';
    /** 빠른 입력으로 직접 넣은 거래 */
    isQuickInput: boolean;
    /** 맥락 태그 (예: 야근) */
    contextTag: string | null;
    status: TransactionStatus;
    /** 확인 필요일 때만 있다. */
    review: TransactionReview | null;
    block: TransactionBlock | null;
    /** 쓴 돈에서 뺀 거래 (체크카드 결제의 은행 쪽 등). 목록에는 흐리게 보여준다. */
    isExcluded: boolean;
    /** 나간·들어온 계좌·카드 이름 (예: 신한카드). 현금 빠른 입력은 null */
    accountName: string | null;
    /** 더치페이에 묶인 거래면 그 더치페이 ID. 금액은 통장에 찍힌 그대로다. */
    dutchPayId: number | null;
    /** 더치페이에 묶인 결제의 내 몫 (상단·날짜별 쓴 돈에는 이 금액만 잡힌다). 그 밖에는 null */
    dutchPayMyShare: number | null;
}

/** 블록 배분 기록 (앱 안에서만 나눈 돈이라 쓴 돈에 안 잡힌다) */
export interface BlockAllocationEntry {
    /** 예: 10월 블록 배분 */
    title: string;
    blockCount: number;
}

/** 하루치 거래 */
export interface TransactionDay {
    /** yyyy-MM-dd */
    date: string;
    /** 그날 쓴 돈 합계 (양수) — 서버 계산. 화면에서 앞에 -를 붙여 보여준다. */
    dayTotal: number;
    transactions: TransactionItem[];
    /** 그날 블록 배분이 있었으면 있다. */
    allocation: BlockAllocationEntry | null;
}

export interface TransactionPeriod {
    /** yyyy-MM */
    month: string;
    /** 이번 조회 기간 (yyyy-MM-dd). 이번 달이면 오늘까지다. */
    startDate: string;
    endDate: string;
    /** 서버 기준 오늘 (yyyy-MM-dd) — 오늘·어제 표시에 쓴다. */
    today: string;
    /** 이번 달이면 다음 달로 넘길 수 없다. */
    isCurrentMonth: boolean;
}

export interface TransactionSummary {
    spentAmount: number;
    /** 쓴 돈에 들어간 임시 거래 수 */
    pendingCount: number;
    incomeAmount: number;
    /** 다음 정기 입금 예정 (없으면 null) */
    nextExpectedIncome: { label: string; expectedDate: string } | null;
}

/**
 * 에이전트가 거래 맥락을 묻는 질문 (백엔드 PR #96 ContextQuestionResponse)
 * 09-1 시트 · 초불이의 방에서 쓴다. 문장(text · meta)은 서버가 만든 그대로 보여준다.
 */
export interface ContextQuestion {
    questionId: number;
    transactionId: number;
    type: 'UNKNOWN_ITEM' | 'PERSONAL_TRANSFER' | 'LOW_CONFIDENCE' | 'LATE_NIGHT_FOOD';
    /** 답하지 않은 질문은 PENDING(발송 전) · SENT(푸시 보냄) */
    status: 'PENDING' | 'SENT' | 'ANSWERED' | 'EXPIRED';
    /** 예: 어제 결제한 네이버페이 38,000원, 무엇을 샀어요? */
    text: string;
    /** 예: 10월 13일 화 19:22 · 신한카드 ••12 */
    meta: string;
    /** 맨 앞이 가장 그럴듯한 답 */
    options: { tag: string; label: string }[];
    /** 직접 적기를 받을 수 있는지 (지금 서버는 항상 false) */
    allowFreeText: boolean;
    freeTextNotice: string;
}

/** 거래 목록에 같이 오는 가장 최근 미답변 질문 (09 배너) */
export interface AgentQuestionPreview {
    questionId: number;
    text: string;
    /** 예: 답해주면 소비 분석이 정확해져요 */
    subText: string | null;
}

/** 질문에 답한 결과 (POST /context-questions/{questionId}/answer). 거래는 화면 모양으로 바꿔 둔다. */
export interface ContextAnswerResult {
    questionId: number;
    tag: string;
    /** 예: 생활/생필품으로 바꾸고 생활비 블록에 그대로 둬요 */
    resultText: string;
    transaction: TransactionItem;
    /** 같은 답이 두 번째면 규칙 저장을 권한다. 수락하면 POST /context-rules */
    suggestRule: { message: string } | null;
}

/** 더치페이로 답하는 선택지. 답한 뒤 더치페이 만들기로 이어 준다. */
export const DUTCH_PAY_TAG = 'DUTCH_PAY';

/** 필터로 고를 수 있는 블록 · 계좌 */
export interface TransactionFilterOptions {
    blocks: TransactionBlock[];
    accounts: { linkedAccountId: number; institutionName: string; label: string }[];
}

/** 거래 목록 조회 조건 */
export interface TransactionListParams {
    /** yyyy-MM (null이면 이번 달) */
    month: string | null;
    status: TransactionStatusFilter;
    blockId: number | null;
    accountId: number | null;
}

/**
 * 거래 목록 한 쪽 (이전 거래 더 보기로 이어서 받는다)
 * 페이지는 거래 단위라 같은 날짜가 두 쪽에 걸칠 수 있다. 화면에서 mergeTransactionDays로 이어 붙인다.
 */
export interface TransactionListPage {
    period: TransactionPeriod;
    /** 지금 조건(계좌 등)으로 계산한 합계 */
    summary: TransactionSummary;
    /** 확인 필요 · 임시 건수 (칩 숫자) */
    counts: { needsReview: number; pending: number };
    /** 지금 물어볼 질문 (없으면 null) */
    agentQuestion: AgentQuestionPreview | null;
    /**
     * 블록·계좌 고르기에 쓰는 목록.
     * TODO: 거래 목록 API에는 없다. 블록 목록 · GET /linked-accounts에서 받을지 백엔드와 정한다. (지금은 빈 목록)
     */
    filterOptions: TransactionFilterOptions;
    days: TransactionDay[];
    /** 다음 쪽이 있으면 true */
    hasNext: boolean;
}

/** 빠른 입력에서 고를 수 있는 블록 */
export type QuickInputBlock = TransactionBlock & {
    /** 따로 고르지 않으면 넣는 블록 (예: 생활비) */
    isDefault: boolean;
};

/** 빠른 입력 (10): 한 줄로 적은 내용을 서버가 나눠 준 저장 미리보기 */
export interface QuickInputPreview {
    /** 적은 금액 (금액을 못 찾으면 null — 저장할 수 없다) */
    amount: number | null;
    /** 내용 (예: 붕어빵, 못 찾으면 null) */
    memo: string | null;
    /** 쓴 날 (yyyy-MM-dd). '어제' · '월요일'처럼 적으면 그날이다. */
    date: string;
    /** 서버 기준 오늘 (yyyy-MM-dd) — 오늘·어제 표시에 쓴다. */
    today: string;
    /** 서버가 짐작한 분류 (못 정하면 null) */
    categoryName: string | null;
    /** 저장할 때 그대로 보내는 분류 ID (못 정하면 null) */
    categoryId: number | null;
    /** 넣을 블록 */
    block: QuickInputBlock;
    /** 서버가 뺄 블록을 정했는지. false면 블록이 없어 기본 블록을 자리 값으로 넣은 것이다. */
    isServerBlock: boolean;
    /** 블록 줄을 눌러 바꿀 수 있는 블록. 서버는 분류로 블록을 정하므로 지금은 정해진 블록 하나만 온다. */
    blockOptions: QuickInputBlock[];
}

export interface CreateQuickInputRequest {
    amount: number;
    memo: string | null;
    /** yyyy-MM-dd */
    date: string;
    categoryName: string | null;
    /** 서버 저장에 쓰는 분류 ID. 서버는 이 분류로 뺄 블록을 정한다. */
    categoryId: number | null;
    blockId: number;
}
