import {esc,daysInclusive,mapsSearchUrl} from './helpers.js';
import {tokyoDate} from './booking.js';
import {renderMap} from './route-map.js';
import {renderStayGallery} from './stay-gallery.js';
import {flightHomeMarkup} from './flight-centre.js';
import {toolsMarkup,wireTools} from './tools.js';
export function updateClock(){
  const el=document.querySelector('[data-departure]');
  if(!el)return;
  const t=Math.max(0,Math.floor((Date.parse(el.dataset.departure+'T00:10:00+08:00')-Date.now())/1000));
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
  const upcoming=todos.filter(t=>!['完成','放弃','已取消','已预约','已购买'].includes(t.status)&&dates(t)!=='9999').sort((a,b)=>dates(a).localeCompare(dates(b))).slice(0,4);
  return `<section><div class="section-head"><h2>近期预约</h2><a href="#/todo">全部预约 ↗</a></div><div class="upcoming">${upcoming.map(t=>`<a href="#/todo"><small>${esc(dates(t).slice(5,10).replace('-','.'))}</small><strong>${esc(t.item)}</strong><span>${esc(t.status)}</span></a>`).join('')}</div></section>`;
}
export function renderHome(ctx){
  const {app,settings,trip,summary,money,cars,stays,days}=ctx;
  const {startDate,endDate,travellers,currency}=settings;
  const today=tokyoDate(),n=daysInclusive(startDate,endDate);
  const focus=days.find(d=>d.date===today);
  const labels=['成田 · 浅草','上野 · 秋叶原','新宿 · 涩谷','银座 · 东京塔','原宿 · 表参道','镰仓 · 江之岛','湘南 → 富士','河口湖','自驾去大阪','环球影城','奈良','京都',days[12]?.title.includes('神户')?'神户':'大阪市区','还车 · 返程'];
  const car=cars.find(c=>c.selected);
  const current=stays.find(s=>s.selected&&s.checkIn<=today&&today<s.checkOut)||stays.find(s=>s.selected);
  const pictures={tokyo:'restaurant',kamakura:'kamakura',kawaguchi:'fuji',osaka:'osaka'};
  app.innerHTML=`<section class="cover">
    ${settings.gradient?'':`<picture><source type="image/webp" srcset="images/fuji-768.webp 768w, images/fuji-1920.webp 1920w, images/fuji-2560.webp 2560w" sizes="100vw"><img fetchpriority="high" src="images/fuji-1920.jpg" alt="河口湖与雪顶富士山"></picture>`}
    <div class="cover-copy"><div class="eyebrow">WINTER ROAD TRIP　 /　 2027</div>
    <h1>日本<span>冬之旅</span></h1>
    <p class="route-line">东京　—　镰仓　—　富士山　—　大阪</p>
    <p>1 月 6 日至 19 日　·　${travellers} 人自驾　·　${n} 天 ${n-1} 晚</p>
    <div class="actions"><a href="#/itinerary${focus?'?day='+focus.id:'?all=1'}" class="button">${focus?'今日行程':'全程计划'}　→</a><a class="button secondary" href="#/map">路线地图</a></div></div>
    <aside>${Date.now()<Date.parse(startDate+'T00:10:00+08:00')?`<small>距吉隆坡起飞 · 当地 00:10</small><div class="clock" data-departure="${startDate}">${['Days','Hours','Minutes','Seconds'].map(label=>`<div><b>00</b>${label}</div>`).join('')}</div>`:today<=endDate?'今日旅行 · '+today:'旅行回顾'}</aside>
  </section>
  <section><div class="section-head"><h2>每日行程</h2><a href="#/todo">预约清单 ↗</a></div>
  <nav class="roadbook" aria-label="一月每日行程">${days.map((d,i)=>`<a href="#/itinerary?day=${encodeURIComponent(d.id)}" style="--station:${i<5?'#85c7ec':i===5?'#89ddbe':i<8?'#c8b2ff':i===13?'#ddd':'#f3bf79'}" ${d===focus?'aria-current="date"':''} title="${esc(d.title)}"><small>${d.date.slice(5).replace('-','.')}<span>${d===focus?'今天':esc(d.weekday)}</span></small><strong>${esc(labels[i]||d.city)}</strong></a>`).join('')}</nav></section>
  ${upcoming(ctx,today)}
  ${flightHomeMarkup(trip)}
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
