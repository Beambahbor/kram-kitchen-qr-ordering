export function parseServerTimeMs(ts) {
  if (!ts) return NaN;
  if (ts instanceof Date) return ts.getTime();
  const str = String(ts).trim();
  if (!str) return NaN;
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
    return Date.parse(str);
  }
  return Date.parse(`${str.replace(' ', 'T')}+07:00`);
}

export function formatThaiTime(ts, { seconds = false } = {}) {
  const ms = parseServerTimeMs(ts);
  if (Number.isNaN(ms)) return '';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
      ...(seconds ? { second: '2-digit' } : {}),
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return String(ts).slice(11, seconds ? 19 : 16);
  }
}

export function formatThaiDateTime(ts) {
  const ms = parseServerTimeMs(ts);
  if (Number.isNaN(ms)) return String(ts || '');
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return String(ts);
  }
}

export function getElapsedMinutes(ts) {
  const ms = parseServerTimeMs(ts);
  if (Number.isNaN(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 60000));
}
