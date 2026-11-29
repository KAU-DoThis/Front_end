import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { AppText } from '@/shared/components/ui/AppText';
import { BottomSheet } from '@/shared/components/ui/BottomSheet';
import { Icon } from '@/shared/components/ui/Icon';
import { colors } from '@/styles/tokens';

import type { ProductSort } from '@/features/product/types/product';

export const PRODUCT_SORT_LABEL: Record<ProductSort, string> = {
    INTEREST: '이자 많은 순',
    RATE: '금리 높은 순',
};

const SORTS: ProductSort[] = ['INTEREST', 'RATE'];

interface ProductSortSheetProps {
    isOpen: boolean;
    onClose: () => void;
    value: ProductSort;
    onSelect: (sort: ProductSort) => void;
}

/** 상품 정렬 고르기. 고르면 바로 닫힌다. */
export function ProductSortSheet({ isOpen, onClose, value, onSelect }: ProductSortSheetProps) {
    return (
        <BottomSheet isOpen={isOpen} onClose={onClose} title="정렬">
            <View accessibilityRole="radiogroup">
                {SORTS.map((sort) => {
                    const isSelected = sort === value;
                    return (
                        <Pressable
                            key={sort}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: isSelected }}
                            onPress={() => {
                                onSelect(sort);
                                onClose();
                            }}
                            className="h-13.5 flex-row items-center justify-between rounded-12 px-1 active:bg-surface-neutral"
                        >
                            <AppText
                                className={cn(
                                    'text-15',
                                    isSelected && 'font-bold text-primary-700',
                                )}
                            >
                                {PRODUCT_SORT_LABEL[sort]}
                            </AppText>
                            {isSelected && (
                                <Icon name="check" size={18} color={colors.primary[700]} />
                            )}
                        </Pressable>
                    );
                })}
            </View>
        </BottomSheet>
    );
}
