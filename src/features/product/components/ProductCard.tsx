import { View } from 'react-native';

import { formatAmount } from '@/lib/format';
import { AppText } from '@/shared/components/ui/AppText';
import { InstitutionLogo } from '@/shared/components/ui/InstitutionLogo';

import type { FinancialProduct } from '@/features/product/types/product';
import { formatRate } from '@/features/product/utils/formatRate';

interface ProductCardProps {
    product: FinancialProduct;
    /** 예: 이 블록 기준 만기 이자 */
    interestLabel: string;
    isLast: boolean;
}

/** 상품 한 줄: 금융사 · 상품명 · 최고 금리 · 이 블록 기준 이자 · 우대 조건 (시안 19) */
export function ProductCard({ product, interestLabel, isLast }: ProductCardProps) {
    return (
        <View className={isLast ? 'py-4' : 'border-b border-line-soft py-4'}>
            <View className="flex-row items-start gap-3">
                {product.badge ? (
                    // 금감원 금융사 코드는 앱 로고 표에 없어서 서버가 주는 글자 배지로 그린다.
                    <View
                        className="h-9 w-9 items-center justify-center rounded-full"
                        style={{ backgroundColor: product.badge.color }}
                    >
                        <AppText className="font-bold text-11 text-white">
                            {product.badge.text}
                        </AppText>
                    </View>
                ) : (
                    <InstitutionLogo code={product.institutionCode} />
                )}
                <View className="flex-1">
                    <View className="flex-row items-start">
                        <View className="flex-1">
                            <View className="flex-row items-center gap-1.5">
                                <AppText className="text-12 text-ink-sub">
                                    {product.institutionName}
                                </AppText>
                                {product.reachesTarget && (
                                    <View className="rounded-8 bg-primary-50 px-2 py-0.5">
                                        <AppText className="font-semibold text-11 text-primary-700">
                                            만기 때 목표 달성
                                        </AppText>
                                    </View>
                                )}
                                {product.isPartner && (
                                    <View className="rounded-8 bg-surface-chip px-2 py-0.5">
                                        <AppText className="font-semibold text-11 text-ink-sub">
                                            제휴
                                        </AppText>
                                    </View>
                                )}
                            </View>
                            <AppText className="mt-0.5 font-bold text-15">{product.name}</AppText>
                        </View>
                        <View className="items-end">
                            <AppText className="text-11 text-ink-sub">최고</AppText>
                            <AppText className="font-bold text-20">
                                {`연 ${formatRate(product.maxRate)}%`}
                            </AppText>
                        </View>
                    </View>

                    <View className="mt-3 flex-row items-center justify-between">
                        <AppText className="text-13 text-ink-sub">{interestLabel}</AppText>
                        <AppText className="font-bold text-13">
                            {`약 ${formatAmount(product.expectedInterest)}`}
                        </AppText>
                    </View>
                    <AppText className="mt-1 text-12 text-ink-sub">
                        {`기본 연 ${formatRate(product.baseRate)}%  ${product.conditionText ?? '조건 없음'}`}
                    </AppText>
                </View>
            </View>
        </View>
    );
}
