export const DAY = 86400000;
export function daysInclusive(start, end) { return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY) + 1; }
export function nightsBetween(start, end) { return Math.max(0, daysInclusive(start, end) - 1); }
export function mapsSearchUrl(query) { return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`; }
export function esc(value = '') { return String(value).replace(/[&<>'"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[c])); }
export function yen(n) { return n == null ? '待填写' : `JPY ${Number(n).toLocaleString('ja-JP')}`; }
