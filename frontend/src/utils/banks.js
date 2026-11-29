/** Ngân hàng phổ biến (mã BIN 6 số dùng để tạo mã VietQR). */
export const BANKS = [
  { code: '970436', name: 'Vietcombank' },
  { code: '970415', name: 'VietinBank' },
  { code: '970418', name: 'BIDV' },
  { code: '970405', name: 'Agribank' },
  { code: '970407', name: 'Techcombank' },
  { code: '970422', name: 'MB Bank' },
  { code: '970416', name: 'ACB' },
  { code: '970432', name: 'VPBank' },
  { code: '970423', name: 'TPBank' },
  { code: '970403', name: 'Sacombank' },
  { code: '970437', name: 'HDBank' },
  { code: '970441', name: 'VIB' },
  { code: '970443', name: 'SHB' },
  { code: '970448', name: 'OCB' },
  { code: '970426', name: 'MSB' },
  { code: '970440', name: 'SeABank' },
  { code: '970431', name: 'Eximbank' },
  { code: '970419', name: 'NCB' },
  { code: '970449', name: 'LPBank' },
  { code: '970429', name: 'SCB' },
  { code: '970428', name: 'Nam A Bank' },
  { code: '970409', name: 'Bac A Bank' },
  { code: '970425', name: 'ABBANK' },
  { code: '970412', name: 'PVcomBank' },
];

export function findBank(code) {
  return BANKS.find((b) => b.code === String(code)) || null;
}

/** Tên chủ tài khoản theo mẫu ngân hàng: không dấu, viết hoa, gọn khoảng trắng. */
export function toAccountHolderName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/** Ảnh mã VietQR để nhân viên quét chuyển khoản hoàn tiền (img.vietqr.io). */
export function buildVietQrUrl({ bankCode, accountNumber, accountHolder, amount, content }) {
  const params = new URLSearchParams();
  if (amount) params.set('amount', String(Math.round(amount)));
  if (content) params.set('addInfo', content);
  if (accountHolder) params.set('accountName', accountHolder);
  return `https://img.vietqr.io/image/${bankCode}-${accountNumber}-compact2.png?${params.toString()}`;
}
