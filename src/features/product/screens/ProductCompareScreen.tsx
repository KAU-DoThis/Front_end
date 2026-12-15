import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { cn } from '@/lib/cn';
import { formatMonthDay } from '@/lib/format';
import { Screen } from '@/shared/components/layout/Screen';
import { ScreenHeader } from '@/shared/components/layout/ScreenHeader';
import { AppText } from '@/shared/components/ui/AppText';
import { Icon } from '@/shared/components/ui/Icon';
import { ScreenState } from '@/shared/components/ui/ScreenState';
import { SegmentedControl, type SegmentedOption } from '@/shared/components/ui/SegmentedControl';
import { colors } from '@/styles/tokens';

import { useProductComparisonQuery } from '@/features/product/api/useProductComparisonQuery';
import { ProductAdSlot } from '@/features/product/components/ProductAdSlot';
import { ProductBlockCard } from '@/features/product/components/ProductBlockCard';
import { ProductCard } from '@/features/product/components/ProductCard';
import {
    PRODUCT_SORT_LABEL,
    ProductSortSheet,
} from '@/features/product/components/ProductSortSheet';
import { showDialog } from '@/shared/components/ui/Dialog';
import type { ProductComparison, ProductSort, ProductType } from '@/features/product/types/product';

const TYPE_OPTIONS: SegmentedOption<ProductType>[] = [
    { value: 'SAVING', label: '적금' },
    { value: 'PARKING', label: '파킹통장' },
];

/** 19 금융상품 비교 (F-24) — 블록 하나에 맞는 적금·파킹통장을 비교한다. 가입은 금융사에서 한다. */
export function ProductCompareScreen() {
    const params = useLocalSearchParams<{ blockId: string }>();
    const blockId = Number(params.blockId);
    const isValidId = Number.isInteger(blockId) && blockId > 0;
    const [type, setType] = useState<ProductType>('SAVING');
    const [sort, setSort] = useState<ProductSort>('INTEREST');
    const comparison = useProductComparisonQuery(blockId, { type, sort });

    return (
        <Screen>
            <ScreenHeader
                title={comparison.data ? `${comparison.data.block.name} 블록에 맞는 상품` : ''}
            />
            {!isValidId ? (
                <ScreenState
                    variant="error"
                    title="블록을 찾지 못했어요"
                    description="블록 상세에서 다시 들어와 주세요"
                />
            ) : comparison.data ? (
                // 다시 받다가 실패해도 받아 둔 목록이 있으면 그대로 보여준다.
                <ProductCompareContent
                    comparison={comparison.data}
                    // 탭·정렬을 바꿔 새 목록을 받는 동안은 이전 목록을 흐리게 둔다.
                    isUpdating={comparison.isPlaceholderData}
                    type={type}
                    sort={sort}
                    onChangeType={setType}
                    onChangeSort={setSort}
                />
            ) : comparison.isError ? (
                <ScreenState
                    variant="error"
                    title="상품을 불러오지 못했어요"
                    description="잠시 후 다시 시도해 주세요"
                    actionTitle="다시 시도"
                    onPressAction={() => comparison.refetch()}
                />
            ) : (
                <ScreenState variant="loading" title="블록에 맞는 상품을 찾는 중이에요" />
            )}
        </Screen>
    );
}

interface ProductCompareContentProps {
    comparison: ProductComparison;
    isUpdating: boolean;
    type: ProductType;
    sort: ProductSort;
    onChangeType: (type: ProductType) => void;
    onChangeSort: (sort: ProductSort) => void;
}

function ProductCompareContent({
    comparison,
    isUpdating,
    type,
    sort,
    onChangeType,
    onChangeSort,
}: ProductCompareContentProps) {
    const [isSortOpen, setIsSortOpen] = useState(false);
    const {
        products,
        listTitle,
        interestLabel,
        rateBaseDate,
        sourceUrl,
        notice,
        unavailableReason,
    } = comparison;

    const openUrl = async (url: string) => {
        try {
            await Linking.openURL(url);
        } catch {
            showDialog({ title: '페이지를 열지 못했어요', message: '잠시 후 다시 시도해 주세요' });
        }
    };

    return (
        <>
            <ScrollView contentContainerClassName="px-5 pb-8 pt-2">
                {/* 보여줄 상품이 없으면(unavailableReason) '매달 약 N원' 기준이 의미 없어 카드를 숨긴다. */}
                {!unavailableReason && <ProductBlockCard comparison={comparison} />}

                <ProductAdSlot className="mt-3" />

                <SegmentedControl
                    className="mt-5"
                    options={TYPE_OPTIONS}
                    value={type}
                    onChange={onChangeType}
                />

                <View className="mt-6 flex-row items-center justify-between">
                    <AppText className="text-13 text-ink-sub">
                        {`${listTitle}  ${products.length}개`}
                    </AppText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`정렬: ${PRODUCT_SORT_LABEL[sort]}`}
                        hitSlop={12}
                        onPress={() => setIsSortOpen(true)}
                        className="flex-row items-center gap-1 active:opacity-60"
                    >
                        <AppText className="font-semibold text-13">
                            {PRODUCT_SORT_LABEL[sort]}
                        </AppText>
                        <Icon name="chevron-down" size={14} color={colors.ink.DEFAULT} />
                    </Pressable>
                </View>

                <View className={cn('mt-3 border-t border-line-soft', isUpdating && 'opacity-50')}>
                    {products.length === 0 ? (
                        <AppText className="py-10 text-center text-15 text-ink-sub">
                            {unavailableReason ?? '이 블록에 맞는 상품이 아직 없어요'}
                        </AppText>
                    ) : (
                        products.map((product, index) => (
                            <ProductCard
                                key={product.productId}
                                product={product}
                                interestLabel={interestLabel}
                                isLast={index === products.length - 1}
                            />
                        ))
                    )}
                </View>

                {/* 상품별 링크 대신 금감원 비교 페이지 하나로 통일한다. (상품별 연결은 가입 권유가 될 수 있음) */}
                <Pressable
                    accessibilityRole="link"
                    accessibilityHint="금융감독원 금융상품 한눈에 페이지로 이동해요"
                    hitSlop={12}
                    onPress={() => openUrl(sourceUrl)}
                    className="mt-2 flex-row items-center gap-1 self-start active:opacity-60"
                >
                    <AppText className="font-bold text-13">
                        금융상품 한눈에서 전체 비교 보기
                    </AppText>
                    <Icon name="arrow-up-right" size={14} />
                </Pressable>

                {/* 기준일이 없으면(서버를 부르지 않은 파킹통장 탭) 금리 안내를 보여주지 않는다. */}
                {rateBaseDate && (
                    <View className="mt-4 rounded-16 bg-surface-neutral p-4">
                        <AppText className="text-12 leading-[18px] text-ink-sub">
                            {notice
                                ? `${notice} 출처: 금융감독원 금융상품 한눈에 (${formatMonthDay(rateBaseDate)} 공시 기준)`
                                : `금리와 이자는 ${formatMonthDay(rateBaseDate)} 기준 세전 예상치예요. 핀트리스는 상품을 비교만 하고, 가입은 금융사에서 직접 해요. 제휴 상품에는 '제휴' 표시를 붙여요.`}
                        </AppText>
                    </View>
                )}
            </ScrollView>

            <ProductSortSheet
                isOpen={isSortOpen}
                onClose={() => setIsSortOpen(false)}
                value={sort}
                onSelect={onChangeSort}
            />
        </>
    );
}
