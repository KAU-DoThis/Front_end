import { showDialog } from '@/shared/components/ui/Dialog';

/** 연동에 약관 동의가 필요할 때. 지금 화면에서 동의 화면으로 바로 갈 수 없어, 다시 로그인하면 동의부터 받게 로그아웃한다. */
export function showConsentRequiredDialog(logout: () => void) {
    showDialog({
        title: '약관 동의가 필요해요',
        message:
            '금융거래정보 조회에 동의해야 연결할 수 있어요. 다시 로그인하면 동의 화면이 나와요.',
        buttons: [{ text: '확인', onPress: logout }],
    });
}
