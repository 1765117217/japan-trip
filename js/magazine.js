import { esc, nightsBetween, daysInclusive } from './helpers.js';
import { carTotal, convertAmount } from './budget.js';
import { addRouteMap } from './route-map.js';

const photos={tokyo:'restaurant',kamakura:'kamakura',kawaguchi:'fuji',osaka:'osaka'};
const routeName={tokyo:'东京',kamakura:'镰仓／江之岛',kawaguchi:'富士山／河口湖',osaka:'大阪／关西'};
const regions=['东京','镰仓／江之岛','河口湖／富士吉田','大阪','京都','奈良','神户'];
const amount=(n,c='CNY')=>n==null?'待报价':c+' '+Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
let pendingRegion='';

export function wireMobileMenu(nav){
  const button=document.querySelector('#mobile-menu');
  button.setAttribute('aria-expanded','false');
  button.onclick=()=>{
    const open=button.getAttribute('aria-expanded')==='true';
    button.setAttribute('aria-expanded',String(!open));
    nav.classList.toggle('menu-open',!open);
  };
  nav.classList.remove('menu-open');
}

function home({app,trip,settings,summary,days,backup,exportBackup}){
  const cover=app.querySelector('.hero');
  const facts=document.createElement('p');
  facts.textContent=`${settings.travellers} 名成人 · ${daysInclusive(trip.startDate,trip.endDate)} 天 ${nightsBetween(trip.startDate,trip.endDate)} 晚 · 全程自驾计划`;
  cover.querySelector('h1').after(facts);
  const tiles=document.createElement('section');
  tiles.className='destination-grid';
  tiles.innerHTML=trip.staySegments.map(s=>`<article class="destination"><img loading="lazy" src="images/${photos[s.id]}-768.webp" alt="旅行氛围图"><div><h2>${routeName[s.id]}</h2><p>${s.checkIn.slice(5)} 至 ${s.checkOut.slice(5)} · ${nightsBetween(s.checkIn,s.checkOut)} 晚</p></div></article>`).join('');
  cover.after(tiles);
  const brief=document.createElement('section');
  brief.className='panel magazine-brief';
  brief.innerHTML=`<h2>出发前</h2><p>两对情侣、两名单身男性。东京取车、大阪还车，需核对六人及行李空间与停车尺寸。</p><p>全团费用：<strong>${summary.missing?'待报价':amount(summary.total,settings.currency)}</strong>${summary.missing&&summary.total>0?` · 已录计划费用 ${amount(summary.total,settings.currency)}`:''}</p><div class="actions"><a class="button secondary" href="#/budget">预算与分账</a><a class="button secondary" href="#/todo">预约与待办</a></div>`;
  tiles.after(brief);
  const mapHost=document.createElement('div');
  brief.after(mapHost);
  addRouteMap(mapHost,days,{overview:true,segments:trip.staySegments});
  app.querySelector('.cards')?.remove();
  if(backup){
    const button=document.createElement('button');
    button.type='button';button.className='linklike';button.textContent='导出改版前浏览器资料';
    button.onclick=()=>exportBackup(backup);
    app.querySelector('#settingsForm').append(button);
  }
}

const dayTiming={
  'v2-d01':['按航班调整','浅草 1.5–2小时','隅田川 30–60分钟'],
  'v2-d02':['上野 2–3小时','秋叶原 2–3小时','晚餐约1小时'],
  'v2-d03':['新宿 1–2小时','购物 1–2小时','展望台预留1–1.5小时'],
  'v2-d06':['镰仓 2–3小时','长谷寺约1小时','江之岛 1–2小时'],
  'v2-d07':['海岸约1小时','车程及休息估算3–4小时','入住与晚餐'],
  'v2-d09':['短暂停留30–60分钟','车程及休息估算6–8小时','入住与晚餐'],
  'v2-d14':['按航班倒推','机场手续按航班安排','待确认']
};
const alternatives={
  'v2-d01':'航班延误时，优先入住与晚餐。',
  'v2-d03':'低能见度时，改逛新宿或涩谷室内商场。预约调整以票务规则为准。',
  'v2-d06':'雨天把海岸活动缩短，保留入住与晚餐，灯光活动出发前再查。',
  'v2-d08':'按云量调换观景顺序。忍野八海可替换本町通，温泉可替换户外活动。',
  'v2-d12':'可改大阪自由活动，或整天替换为环球影城。环球影城须单独购票。'
};
function itinerary({app,trip,days,stays,activate}){
  const field=document.createElement('label');
  field.className='panel route-filter';
  field.innerHTML=`城市 <select><option value="">全部行程</option>${[...new Map(days.map(d=>[d.mapKey,d.city])).entries()].map(([key,city])=>`<option value="${esc(key)}">${esc(routeName[key]||city)}</option>`).join('')}</select>`;
  app.querySelector('.day-card')?.parentElement.before(field);
  const cards=[...app.querySelectorAll('.day-card')];
  const select=field.querySelector('select');
  const apply=()=>cards.forEach(card=>card.hidden=Boolean(select.value&&card.dataset.mapKey!==select.value));
  select.onchange=apply;
  app.addEventListener('show-route-day',()=>{select.value='';apply()},{once:false,signal:filterSignal()});
  cards.forEach(card=>{
    const d=days.find(day=>day.id===card.dataset.dayId);
    if(!d)return;
    card.dataset.mapKey=d.mapKey;
    const date=new Date(d.date+'T00:00:00Z');
    card.querySelector('.date').textContent+=` · ${new Intl.DateTimeFormat('zh-CN',{weekday:'long',timeZone:'UTC'}).format(date)}`;
    const segment=trip.staySegments.find(s=>s.id===d.staySegment);
    const chosen=segment&&stays.find(s=>s.selected&&!s.historical&&s.checkIn===segment.checkIn&&s.checkOut===segment.checkOut);
    if(chosen)card.querySelector('.meta').textContent=`住宿：${chosen.name}（${chosen.status==='已预订'?'已预订':'已选，待确认'}）`;
    const times=dayTiming[d.id]||['建议预留1–2小时','建议预留2–3小时','按体力与交通调整'];
    card.querySelectorAll('.slot').forEach((slot,i)=>{const small=document.createElement('small');small.textContent=times[i];slot.append(small)});
    const notes=document.createElement('p');
    notes.className='meta';
    const linked=trip.appointments.filter(a=>a.related===d.id);
    notes.textContent=`门票／预约：${linked.map(a=>a.item+' '+a.status).join('、')||'待核实'}。区内车程待核实，按道路与停车情况留缓冲。`;
    const link=card.querySelector('a');
    link.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(d.title+' '+d.city+' 日本');
    link.textContent='在 Google Maps 规划路线';
    link.before(notes);
    if(alternatives[d.id]){
      const alternative=document.createElement('p');
      alternative.className='meta';alternative.textContent=alternatives[d.id];link.before(alternative);
    }
    const near=document.createElement('button');
    near.type='button';
    near.className='linklike';
    near.textContent='附近餐厅';
    near.onclick=()=>{pendingRegion=({tokyo:'东京',kamakura:'镰仓／江之岛',kawaguchi:'河口湖／富士吉田',osaka:'大阪',kyoto:'京都',nara:'奈良',kobe:'神户'})[d.mapKey];activate('restaurants')};
    card.append(near);
  });
}
let routeFilterController;
function filterSignal(){
  routeFilterController?.abort();
  routeFilterController=new AbortController();
  return routeFilterController.signal;
}

function vehicles({app,cars,settings,trip}){
  app.querySelectorAll('.car').forEach((card,i)=>{
    const car=cars[i];if(!car)return;
    const total=carTotal(car);
    const details=document.createElement('details');
    details.open=true;
    details.innerHTML=`<summary>全程费用及分摊</summary><dl>${[['base','基础租金'],['oneWay','异地还车'],['insurance','保险'],['waiver','免责补偿'],['noc','NOC'],['winter','雪胎'],['etc','ETC'],['extras','其他附加费'],['fuel','油费'],['tolls','高速'],['parking','停车']].map(([k,l])=>`<dt>${l}</dt><dd>${amount(car[k],car.currency)}</dd>`).join('')}<dt>全团／每人</dt><dd>${amount(convertAmount(total,car.currency,settings.currency,trip.rates),settings.currency)} ／ ${amount(convertAmount(total==null?null:total/settings.travellers,car.currency,settings.currency,trip.rates),settings.currency)}</dd></dl><p>东京取车、大阪还车。须核对六人乘坐时可放的行李尺寸及数量、冬季富士山雪胎和防滑链条件。</p>`;
    card.append(details);
  });
}

function dining({app,restaurants}){
  const select=app.querySelector('#rCity');
  for(const region of regions)if(![...select.options].some(o=>o.value===region))select.add(new Option(region,region));
  const list=app.querySelector('#restaurantList');
  select.addEventListener('input',()=>{
    if(list.querySelector('.empty')&&regions.includes(select.value)&&!restaurants.some(r=>r.city===select.value)){
      list.querySelector('.empty').textContent='这个地区的分店仍待核实。';
    }
  });
  const annotate=()=>list.querySelectorAll('[data-restaurant-id]').forEach(card=>{
    if(card.querySelector('.dining-detail'))return;
    const r=restaurants.find(x=>x.id===card.dataset.restaurantId);
    if(!r)return;
    const detail=document.createElement('p');detail.className='meta dining-detail';
    detail.textContent=`具体门店：${r.branch||r.name}。午餐：${r.lunch||'待确认'}；晚餐：${r.dinner||'待确认'}；酒水及服务／座位费用：${r.extras||'待确认'}；更新：${r.updated||'待核实'}。`;
    card.append(detail);
    const official=r.official||r.booking;
    if(official&&/^https?:\/\//i.test(official)){
      const anchor=document.createElement('a');anchor.href=official;anchor.target='_blank';anchor.rel='noopener';anchor.textContent='官网／预约';card.append(anchor);
    }
  });
  const observer=new MutationObserver(()=>{if(!list.isConnected)observer.disconnect();else annotate()});
  observer.observe(list,{childList:true});annotate();
  if(pendingRegion){select.value=pendingRegion;pendingRegion='';select.dispatchEvent(new Event('input'))}
  const pending=document.createElement('details');pending.className='panel';
  pending.innerHTML='<summary>分店待核实名单</summary><p>京都胜牛、新时代、九州龟王拉面、银座和牛天妇罗、牛たんの檸檬、浅草今半、山下本気うどん。名单用于讨论，请核对最终分店。</p>';
  list.after(pending);
}

export function enhanceMagazine(context){
  const renderers={home,itinerary,cars:vehicles,restaurants:dining};
  renderers[context.page]?.(context);
  if(context.page==='budget'){
    const labels=[...context.app.querySelectorAll('.budget-table th')].map(th=>th.textContent);
    context.app.querySelectorAll('.budget-table tbody tr').forEach(row=>{
      [...row.cells].forEach((cell,i)=>cell.dataset.column=labels[i]||'');
    });
  }
}
