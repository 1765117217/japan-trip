import {esc,daysInclusive,mapsSearchUrl} from './helpers.js';
import {tokyoDate} from './booking.js';
import {renderMap} from './route-map.js';
import {renderStayGallery} from './stay-gallery.js';
import {flightHomeMarkup} from './flight-centre.js';
import {toolsMarkup,wireTools} from './tools.js';
export function updateClock(){
  const el=document.querySelector('[data-departure]');
  if(!el)return;
  const t=Math.max(0,Math.floor((Date.parse(el.dataset.departure+'T00:00:00+09:00')-Date.now())/1000));
  const digits=[Math.floor(t/86400),Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60];
  el.querySelectorAll('b').forEach((b,i)=>{
    const value=String(digits[i]).padStart(2,'0');
    if(b.textContent!==value)b.textContent=value;
  });
}
function upcoming({todos,days,weather,stays},today){
  const day=days.find(d=>d.date===today);
  const selected=stays.filter(s=>s.selected);
  if(day){
    const next=days[days.indexOf(day)+1];
    const hotel=selected.find(s=>s.segmentId===day.staySegment);
    return `<section class="panel today"><div class="eyebrow">今日 · ${day.date}</div><h2>${esc(day.title)}</h2>
    <p>${esc(day.morning)} ${esc(day.afternoon)} ${esc(day.evening)}</p>${weather(day)}
    <p>${todos.filter(t=>t.related===day.id).map(t=>esc(t.item+' · '+t.status)).join('　')}</p>
    <p>${hotel?`<a href="#/stays?stay=${hotel.id}">${esc(hotel.name)}</a> · ${esc(hotel.bookingStatus)}`:'今天返程'}　${next?'下一站 · '+esc(next.title):''}</p>
    <div class="actions"><a class="button" href="#/itinerary?day=${day.id}">今日行程</a><a href="${mapsSearchUrl(day.activities?.[0]?.nameJP||day.city)}">Google Maps ↗</a></div></section>`;
  }
  if(today>days.at(-1).date)return '<a href="#/itinerary" class="panel">旅行回顾 · 重温每天的路线 →</a>';
  const dates=t=>t.deadline||t.date||days.find(d=>d.id===t.related)?.date||'9999';
  const upcoming=todos.filter(t=>!['完成','放弃','已取消'].includes(t.status)&&dates(t)!=='9999').sort((a,b)=>dates(a).localeCompare(dates(b))).slice(0,4);
  return `<section><div class="section-head"><h2>近期预约</h2><a href="#/todo">全部预约 ↗</a></div><div class="upcoming">${upcoming.map(t=>`<a href="#/todo"><small>${esc(dates(t).slice(5,10).replace('-','.'))}</small><strong>${esc(t.item)}</strong><span>${esc(t.status)}</span></a>`).join('')}</div></section>`;
}
export function renderHome(ctx){
  const {app,settings,trip,summary,money,cars,stays,days}=ctx;
  const {startDate,endDate,travellers,currency}=settings;
  const today=tokyoDate(),n=daysInclusive(startDate,endDate);
  const car=cars.find(c=>c.selected);
  const current=stays.find(s=>s.selected&&s.checkIn<=today&&today<s.checkOut)||stays.find(s=>s.selected);
  const pictures={tokyo:'restaurant',kamakura:'kamakura',kawaguchi:'fuji',osaka:'osaka'};
  app.innerHTML=`<section class="cover">
    ${settings.gradient?'':`<picture><source type="image/webp" srcset="images/fuji-768.webp 768w, images/fuji-1920.webp 1920w, images/fuji-2560.webp 2560w" sizes="100vw"><img fetchpriority="high" src="images/fuji-1920.jpg" alt="河口湖与雪顶富士山"></picture>`}
    <div class="cover-copy"><div class="eyebrow">WINTER ROAD TRIP　/　日本冬旅</div>
    <h1>JAPAN <span>2027</span></h1><h2>日本六人冬季自驾之旅</h2>
    <p class="route-line">TOKYO — KAMAKURA — MT. FUJI — OSAKA</p>
    <p>${startDate.replaceAll('-','.')}　—　${endDate.replaceAll('-','.')}</p>
    <div class="actions"><a href="#/itinerary" class="button">探索行程　→</a><a class="button secondary" href="#/map">查看路线</a></div></div>
    <aside>${today<startDate?`<small>距出发 · 东京时间</small><div class="clock" data-departure="${startDate}">${['Days','Hours','Minutes','Seconds'].map(label=>`<div><b>00</b>${label}</div>`).join('')}</div>`:today<=endDate?'今日旅行 · '+today:'旅行回顾'}</aside>
  </section>
  <div class="facts">${[[n,'DAYS'],[n-1,'NIGHTS'],[travellers,'TRAVELLERS']].map(([value,label])=>`<div><b data-count="${value}">${value}</b> ${label}</div>`).join('')}</div>
  ${flightHomeMarkup(trip)}
  ${upcoming(ctx,today)}
  <section><h2>四站冬旅</h2><div class="destination-grid">${trip.staySegments.map(s=>`<a class="destination" href="#/itinerary?city=${encodeURIComponent(s.city)}"><img loading="lazy" alt="" src="images/${pictures[s.id]}-768.webp"><div><span>${s.checkIn.slice(5).replace('-','.')}　/　${daysInclusive(s.checkIn,s.checkOut)-1} 晚</span><h3>${({kawaguchi:'富士山 · 河口湖',osaka:'大阪 · 关西'})[s.id]||s.city}</h3></div></a>`).join('')}</div></section>
  <section><div class="section-head"><h2>自驾路线</h2><a href="#/map">展开地图 ↗</a></div><div id="homeMap"></div></section><div id="lodgings"></div>
  <div class="grid"><section class="panel"><h2>自驾速查</h2><p>东京取车 → 大阪还车</p><p>${esc(car?car.company+' · '+car.vehicle:'首选 Alphard 或同级 MPV · 待确认')}</p>
  <p>${esc(car?.pickup||'取车地点待确认')}　${esc(car?.pickupDateTime?.replace('T',' ')||'')}</p>
  <p>${esc(car?.dropoff||'还车地点待确认')}　${esc(car?.dropoffDateTime?.replace('T',' ')||'')}</p>
  ${current?`<a href="#/stays?stay=${current.id}">${esc(current.name)}</a> · 已选择 · ${esc(current.bookingStatus)}<p>${esc(current.parking)}</p>`:''}<a href="#/cars">用车与停车 ↗</a></section>
  <section class="panel"><h2>旅行预算</h2><p>已填项目 · ${summary.missing?summary.missing+' 项待报价':'已填齐'}</p><h2>${money(summary.total,currency)}</h2><p>每人约 ${money(summary.perPerson,currency)}</p><a href="#/budget">查看预算与分账 ↗</a></section></div>
  ${toolsMarkup(ctx)}`;
  updateClock();
  renderStayGallery(ctx);
  wireTools(ctx);
  renderMap({...ctx,app:app.querySelector('#homeMap'),compact:true});
}
