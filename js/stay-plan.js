import { nightsBetween } from './helpers.js';

export function applyStayPlan(rows, defaults) {
  const approved = defaults.filter(stay => stay.priceSource && stay.selected);
  const ids = new Set(approved.map(stay => stay.id));
  const current = approved.map(stay => {
    const previous = rows.find(row => row.id === stay.id) || rows.find(row => row.id === "shared-stay-"+stay.segmentId);
    return {
      ...previous, ...stay,
      booking:stay.booking||'',
      maps:stay.confirmedAddress ? stay.maps : '',
      confirmedAddress:stay.confirmedAddress||'',
      bookingStatus: previous?.bookingStatus === '已预订' ? '已预订' : stay.bookingStatus,
      paymentStatus: previous?.paymentStatus === '已付款' ? '已付款' : stay.paymentStatus
    };
  });
  const rest = rows.filter(row => !ids.has(row.id)).map(row => {
    const overlaps = approved.some(stay => stay.segmentId === row.segmentId ||
      (row.checkIn === stay.checkIn && row.checkOut === stay.checkOut));
    return overlaps ? { ...row, selected:false } : row;
  });
  return [...current, ...rest];
}

export function lodgingTotals(stays) {
  const selected=stays.filter(stay=>stay.selected&&stay.priceSource);
  return {
    stays:selected,
    nights:selected.reduce((n,stay)=>n+nightsBetween(stay.checkIn,stay.checkOut),0),
    cny:selected.reduce((n,stay)=>n+stay.total,0)
  };
}

export function staysForDay(day, stays) {
  const chosen=stays.filter(stay=>stay.selected&&!stay.historical);
  return {
    checkOut:chosen.find(stay=>stay.checkOut===day.date),
    checkIn:chosen.find(stay=>stay.checkIn===day.date),
    overnight:chosen.find(stay=>stay.checkIn<=day.date&&day.date<stay.checkOut)
  };
}
