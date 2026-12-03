import { nightsBetween } from './helpers.js';
export function convertAmount(amount, from, to, rates) {
  if (amount==null||amount===''||!Number.isFinite(Number(amount))) return null;
  if (from===to) return Number(amount);
  const source=Number(rates[from]), destination=Number(rates[to]);
  if (!Number.isFinite(source)||!Number.isFinite(destination)||source<=0||destination<=0) return null;
  return Number(amount)*source/destination;
}
export function summarizeBudget(items, displayCurrency, rates, travellers) {
  let total=0, missing=0, confirmed=0, estimated=0;
  items.forEach(x => { if (x.amount == null || x.amount === '') { missing++; return; } const group=convertAmount(Number(x.amount)*(x.kind==='person'?travellers:1)*(x.days==null?1:Number(x.days)),x.currency,displayCurrency,rates); if(group==null){missing++;return}total+=group; x.status==='confirmed'||x.status==='paid'?confirmed+=group:estimated+=group; });
  return { total, perPerson: total/travellers, missing, confirmed, estimated };
}
export function stayCosts(stay, travellers) { const nights=nightsBetween(stay.checkIn,stay.checkOut); const perNight=stay.total==null||!nights?null:Number(stay.total)/nights; return { nights, perNight, perPersonNight:perNight==null?null:perNight/travellers }; }
export function carQuote(car) { const fields=['base','insurance','waiver','oneWay','winter','etc']; if(fields.some(k=>car[k]==null||car[k]===''||!Number.isFinite(Number(car[k]))||Number(car[k])<0)) return null; const extras=['noc','extras'].filter(k=>Object.hasOwn(car,k));if(extras.some(k=>car[k]==null||car[k]===''||!Number.isFinite(Number(car[k]))||Number(car[k])<0))return null;return [...fields,...extras].reduce((s,k)=>s+Number(car[k]),0); }
export function carTotal(car) { const quote=carQuote(car); const fields=['tolls','fuel','parking']; if(quote==null||fields.some(k=>car[k]==null||car[k]===''||!Number.isFinite(Number(car[k]))||Number(car[k])<0)) return null; return quote+fields.reduce((s,k)=>s+Number(car[k]),0); }
export function selectedCarBudget(car, expenses) {
  if (!car) return expenses;
  const categories=[['car','租车','租赁报价',carQuote(car)],['car-tolls','高速','高速费',car.tolls],['car-fuel','油费','油费',car.fuel],['car-parking','停车','停车费',car.parking]];
  const controlled=new Set(categories.map(x=>x[1]));
  const keep=expenses.filter(x=>!controlled.has(x.category));
  return [...keep,...categories.map(([id,category,label,amount])=>({id:`sync-${id}`,category,label:`${label}（选中方案）`,amount:amount==null||amount===''?null:Number(amount),currency:car.currency||'JPY',kind:'group',status:'estimate',unit:'全程',days:1,note:'来自所选租车方案；同分类手动预算暂不计入。'}))];
}
export function selectedStayBudget(segments, stays, expenses) {
  const base=expenses.filter(x=>x.category!=='住宿');
  const rows=segments.map(segment=>{
    const selected=stays.find(stay=>{
      if(stay.historical||!stay.selected||stay.status==='已取消')return false;
      if(segment.checkIn&&segment.checkOut)return stay.checkIn===segment.checkIn&&stay.checkOut===segment.checkOut;
      return stay.segmentId===segment.id;
    });
    return {
      id:`sync-stay-${segment.id}`,category:'住宿',
      label:`${segment.city}住宿${selected?`：${selected.name}`:'（待选择）'}`,
      amount:selected?.total==null||selected.total===''?null:Number(selected.total),
      currency:selected?.currency||'JPY',kind:'group',
      status:selected?.status==='已预订'?'confirmed':'unknown',unit:'整套',days:1,
      note:'仅计入该住宿段选定房源；历史报价单独显示。'
    };
  });
  return [...base,...rows];
}
