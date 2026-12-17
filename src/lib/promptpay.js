/**
 * Standard Thai PromptPay EMVCo QR Payload Generator (BOT / EMVCo MPM)
 * Supports 10-digit Thai mobile number, 13-digit National/Tax ID, or 15-digit e-Wallet ID.
 */

function formatTlv(id, value) {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function normalizePromptPayTarget(rawId) {
  const digits = String(rawId || '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return { subTag: '01', value: `0066${digits.slice(1)}` };
  }
  if (digits.length === 11 && digits.startsWith('66')) {
    return { subTag: '01', value: `00${digits}` };
  }
  if (digits.length === 13 && digits.startsWith('0066')) {
    return { subTag: '01', value: digits };
  }
  if (digits.length === 13) {
    return { subTag: '02', value: digits };
  }
  if (digits.length === 15) {
    return { subTag: '03', value: digits };
  }
  return null;
}

export function generatePromptPayPayload(rawId, amount) {
  const target = normalizePromptPayTarget(rawId);
  if (!target) return null;

  const merchantAccount = [
    formatTlv('00', 'A000000677010111'),
    formatTlv(target.subTag, target.value),
  ].join('');

  const numericAmount = Number(amount);
  const hasAmount = Number.isFinite(numericAmount) && numericAmount > 0;

  const fields = [
    formatTlv('00', '01'), // Payload Format Indicator
    formatTlv('01', hasAmount ? '12' : '11'), // 12 = Dynamic (with amount), 11 = Static
    formatTlv('29', merchantAccount), // PromptPay Merchant Account Info
    formatTlv('53', '764'), // Currency: THB (ISO 4217)
    ...(hasAmount ? [formatTlv('54', numericAmount.toFixed(2))] : []),
    formatTlv('58', 'TH'), // Country Code
  ];

  const bodyWithCrcTag = `${fields.join('')}6304`;
  return `${bodyWithCrcTag}${crc16Ccitt(bodyWithCrcTag)}`;
}
