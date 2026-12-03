const KEY = 'japan-six-handbook-v1';
const EDITION_BACKUP = 'japan-six-handbook-before-magazine';
export function readEditionBackup(){try{return JSON.parse(localStorage.getItem(EDITION_BACKUP))}catch{return null}}
export function backupEdition(){
  try {
    const raw=localStorage.getItem(KEY);
    if(raw&&!localStorage.getItem(EDITION_BACKUP))localStorage.setItem(EDITION_BACKUP,raw);
  } catch { /* Existing data remains in its original key. */ }
}
const blank = () => ({ version: 1, tripVersion:2, settings: {}, edits: {}, favourites: [], custom: { expenses: [], stays: [], cars: [], todos: [] } });
export function migrateState(value) {
  if (value.tripVersion===2) return { ...blank(), ...value, custom:{...blank().custom,...value.custom} };
  const legacyBackup=JSON.parse(JSON.stringify(value));
  const settings={...(value.settings||{})};for(const key of ['startDate','endDate','foodDays','JPY','CNY','updated','currency'])delete settings[key];
  const edits=Object.fromEntries(Object.entries(value.edits||{}).filter(([id])=>!(/^(d\d+|a\d+|stay-|flight$|stay$|car$|food-default$)/.test(id))));
  const custom={...blank().custom,...value.custom};custom.stays=(custom.stays||[]).map(s=>({...s,selected:false,historical:true}));custom.cars=(custom.cars||[]).map(c=>({...c,selected:false}));custom.expenses=[];custom.todos=(custom.todos||[]).filter(t=>!t.datetime||t.datetime.slice(0,10)>='2027-01-06');
  return {...blank(),...value,tripVersion:2,settings,edits,custom,legacyBackup};
}
export function validateImport(value) {
  if (!value || typeof value !== 'object' || value.version !== 1 || !Array.isArray(value.favourites)) return { ok:false, message:'文件不是本手册的有效导出资料。' };
  if (value.settings && typeof value.settings !== 'object') return { ok:false, message:'settings 格式不正确。' };
  if (value.edits && typeof value.edits !== 'object') return { ok:false, message:'edits 格式不正确。' };
  if (value.custom && typeof value.custom !== 'object') return { ok:false, message:'custom 格式不正确。' };
  return { ok:true };
}
export function loadState() { try { const raw=localStorage.getItem(KEY);if(!raw)return blank();const s=JSON.parse(raw);if(!validateImport(s).ok)return blank();const next=migrateState(s);if(s.tripVersion!==2){try{localStorage.setItem(KEY,JSON.stringify(next))}catch{alert('旧资料无法自动备份，请先检查浏览器存储空间。旧资料仍保留。')}}return next; } catch { return blank(); } }
export function saveState(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch(error) { alert('保存失败：浏览器存储不可用或空间不足。请先导出备份，再检查浏览器设置。'); return false; } }
export function resetState() { localStorage.removeItem(KEY); return blank(); }
export function downloadState(state) { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})); a.download='japan-travel-handbook-backup.json'; a.click(); URL.revokeObjectURL(a.href); }
