const KEY='japan-six-handbook-v1';
const OLD='japan-six-handbook-before-magazine';
const prior='japan-six-before-winter';
const blank=()=>({version:2,tripVersion:2,settings:{},edits:{},favourites:[],custom:{expenses:[],stays:[],cars:[],todos:[]},meals:{},privateStays:{}});
const object=x=>x && typeof x==='object' && !Array.isArray(x);
export function readEditionBackup(key=OLD){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
export function validateImport(v){
  const invalid={ok:false,message:'备份版本或内容格式不正确。'};
  if(!object(v)||![1,2].includes(v.version)||!Array.isArray(v.favourites))return invalid;
  for(const k of ['settings','edits','custom','meals','privateStays','dayEdits']){
    if(k in v&&!object(v[k]))return invalid;
  }
  for(const k of ['cars','stays','expenses','todos','splitRecords']){
    const rows=v.custom?.[k];
    if(rows!==undefined&&(!Array.isArray(rows)||!rows.every(object)))return invalid;
  }
  for(const k of ['favourites','activityFavorites','completedActivities']){
    if(k in v&&(!Array.isArray(v[k])||!v[k].every(id=>typeof id==='string')))return invalid;
  }
  if(!Object.values(v.edits||{}).every(object)||!Object.values(v.meals||{}).every(Array.isArray))return invalid;
  const s=v.settings||{};
  if(s.currency&&!['JPY','CNY','MYR'].includes(s.currency))return invalid;
  if(s.rates&&![s.rates.JPY,s.rates.CNY].every(n=>Number.isFinite(+n)&&+n>0))return invalid;
  if(s.travellers!==undefined&&(!Number.isInteger(+s.travellers)||+s.travellers<1))return invalid;
  if(s.startDate&&s.endDate&&!(Date.parse(s.endDate)>Date.parse(s.startDate)))return invalid;
  return {ok:true};
}
export function migrateState(v){
  const defaults=blank();
  const next={...defaults,...v,version:2,tripVersion:2,custom:{...defaults.custom,...v.custom},settings:{...v.settings},edits:{...v.edits}};
  if(v.version===2)return next;
  next.winterBackup=structuredClone(v);
  if(v.tripVersion!==2){
    next.legacyBackup=next.winterBackup;
    for(const key of ['startDate','endDate','foodDays','JPY','CNY','updated','currency'])delete next.settings[key];
    for(const id of Object.keys(next.edits))if(/^(d\d+|a\d+|stay-|flight$|stay$|car$|food-default$)/.test(id))delete next.edits[id];
    next.custom.stays=next.custom.stays.map(s=>({...s,selected:false,historical:true}));
    next.custom.cars=next.custom.cars.map(c=>({...c,selected:false}));
    next.custom.expenses=[];
    next.custom.todos=next.custom.todos.filter(t=>!t.datetime||t.datetime.slice(0,10)>='2027-01-06');
  }
  for(const id of ['v2-d02','v2-d05','v2-d10','v2-d12','v2-d13','v2-d14','v2-a-usj','v2-a-sky']){
    if(next.edits[id]){
      (next.conflicts??=[]).push(id);
      delete next.edits[id];
    }
  }
  return next;
}
export function loadState(){
  try{
    const raw=localStorage.getItem(KEY);
    if(!raw)return blank();
    const v=JSON.parse(raw);
    if(!validateImport(v).ok)throw Error('格式异常');
    const next=migrateState(v);
    if(v.version!==2){
      if(!localStorage.getItem(prior))localStorage.setItem(prior,raw);
      saveState(next);
    }
    return next;
  }catch{
    alert('原数据读取或备份失败，请检查存储空间。原记录已保留。');
    return {...blank(),readOnly:true};
  }
}
export function saveState(s){
  if(s.readOnly)return false;
  try{localStorage.setItem(KEY,JSON.stringify(s));return true}
  catch{alert('无法保存，请导出完整备份并检查浏览器存储空间。');return false}
}
export function resetState(){localStorage.removeItem(KEY);return blank()}
export function shareState(s){
  const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
  return {version:2,tripVersion:2,share:true,plan:s.plan==='B'?'B':'A',osakaPlan:s.osakaPlan==='kobe'?'kobe':'osaka',fujiOrder:s.fujiOrder==='pagoda'?'pagoda':'lake',
    mealPicks:Object.fromEntries(Object.entries(s.mealPicks||{}).filter(([id])=>/^v2-d\d+(-A|-kobe)?$/.test(id)).map(([id,meals])=>[id,Object.fromEntries(Object.entries(meals||{}).filter(([meal,restaurant])=>['breakfast','lunch','dinner'].includes(meal)&&valid(restaurant)))])),
    favourites:s.favourites.filter(valid),activityFavorites:(s.activityFavorites||[]).filter(valid),
    meals:Object.fromEntries(Object.entries(s.meals||{}).filter(([id])=>/^v2-d\d+$/.test(id)).map(([id,ids])=>[id,ids.filter(valid)]))};
}
export function downloadState(s){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));
  a.download=`japan-${s.share?'share':'backup'}-${new Date().toISOString().slice(0,10)}.json`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
export const localStore={load:loadState,save:saveState,reset:resetState};
