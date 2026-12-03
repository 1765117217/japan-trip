import { esc } from './helpers.js';

// City-centre coordinates show the broad itinerary, not exact attractions or driving routes.
const stops = [
  { key:'tokyo',name:'东京（住宿城市）', coords:[35.714,139.777] },
  { key:'kamakura',name:'镰仓／江之岛（住宿城市）', coords:[35.312,139.486] },
  { key:'kawaguchi',name:'河口湖（住宿城市）', coords:[35.516,138.755] },
  { key:'osaka',name:'大阪（住宿城市、长途转场）', coords:[34.693,135.502] },
  { key:'kyoto',name:'京都（日游）', coords:[35.011,135.768] },
  { key:'nara',name:'奈良（日游）', coords:[34.685,135.805] },
  { key:'kobe',name:'神户（日游，可选）', coords:[34.691,135.183] }
];
let leafletPromise;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) leafletPromise = new Promise((resolve,reject)=>{
    const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.append(css);
    const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.onload=()=>resolve(window.L);script.onerror=()=>reject(new Error('地图组件无法加载'));document.head.append(script);
  }).catch(error=>{leafletPromise=null;throw error});
  return leafletPromise;
}
export function addRouteMap(container, days, {overview=false,segments=[]}={}) {
  const section=document.createElement('section');section.className='route-overview panel';
  section.innerHTML=`<div class="route-heading"><div><h2>${overview?'自驾路线':`${days.length} 天路线地图`}</h2><p>序号对应每日行程。标记为城市范围示意，连线不是实际行车路线；神户为可选。</p></div><span class="tag pending">行程草案</span></div><details class="route-map-fold" open><summary>展开／收起地图</summary><div class="route-map" role="region" aria-label="日本旅行路线地图"><p class="route-map-message">地图加载中，需要网络连接…</p></div></details><div class="route-days" aria-label="按日期查看行程">${days.map((d,i)=>`<button type="button" class="route-day" data-route-day="${esc(d.id)}"><b>${i+1}</b><span>${esc(d.date.slice(5).replace('-','/'))}<small>${esc(d.city)}</small></span></button>`).join('')}</div><p class="meta">点击日期跳到相应日程；点击日程卡片可在地图上查看城市。地图使用 OpenStreetMap；网络不可用时仍可使用下方日期导航。</p>`;
  container.prepend(section);
  if(overview){
    section.querySelector('.route-days').hidden=true;
    const cities=document.createElement('div');
    cities.className='actions';
    cities.innerHTML=stops.filter(stop=>days.some(day=>day.mapKey===stop.key)).map(stop=>
      `<a href="https://www.google.com/maps/search/?api=1&query=${stop.coords.join(',')}" target="_blank" rel="noopener">${esc(stop.name)}</a>`
    ).join('');
    section.append(cities);
    section.querySelector('.route-overview > .meta')?.remove();
  }
  section.querySelectorAll('[data-route-day]').forEach(button=>button.addEventListener('click',()=>{
    const card=document.getElementById(`day-${button.dataset.routeDay}`);
    if(overview){location.hash=`#/itinerary?day=${encodeURIComponent(button.dataset.routeDay)}`;return}
    container.dispatchEvent(new Event('show-route-day'));
    if(card){card.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});card.focus({preventScroll:true})}
  }));
  container.querySelectorAll('.day-card').forEach(card=>{card.tabIndex=-1});
  loadLeaflet().then(L=>{
    if (!section.isConnected) return;
    const target=section.querySelector('.route-map');target.innerHTML='';
    const map=L.map(target,{scrollWheelZoom:false}).setView([35,137],7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
    const coords=key=>stops.find(stop=>stop.key===key)?.coords;
    const path=[...new Set(days.map(day=>day.staySegment))].filter(Boolean).map(coords).filter(Boolean);
    for(const day of days)if(day.staySegment&&day.mapKey!==day.staySegment&&coords(day.mapKey)&&coords(day.staySegment))L.polyline([coords(day.staySegment),coords(day.mapKey)],{color:'#b7aaa2',weight:2,dashArray:day.optional?'2 7':'5 5'}).addTo(map);
    L.polyline(path,{color:'#f0a35a',weight:3,opacity:.85,dashArray:'7 7'}).addTo(map);
    const markers=[];
    for(const stop of stops){
      const dayIndices=days.map((d,i)=>d.mapKey===stop.key?i:-1).filter(i=>i>=0);if(!dayIndices.length)continue;
      const numbers=dayIndices.map(i=>i+1).join(' · ');
      const icon=L.divIcon({className:'route-marker-wrapper',html:`<span class="route-marker">${numbers}</span>`,iconSize:null});
      const entries=dayIndices.map(i=>`<div><b>第 ${i+1} 天</b> ${esc(days[i]?.date||'')} · ${esc(days[i]?.title||'')}</div>`).join('');
      const marker=L.marker(stop.coords,{icon,title:`${stop.name}：第 ${numbers} 天`}).addTo(map).bindPopup(`<strong>${stop.name}</strong>${entries}`);markers.push({stop,marker});
    }
    section.querySelector('.route-map-fold').addEventListener('toggle',()=>map.invalidateSize());
    container.querySelectorAll('.day-card').forEach((card,index)=>{const button=document.createElement('button');button.type='button';button.className='linklike';button.textContent='在地图查看城市';button.onclick=()=>{const found=markers.find(x=>x.stop.key===days.find(day=>day.id===card.dataset.dayId)?.mapKey);if(!found)return;section.querySelector('.route-map-fold').open=true;section.scrollIntoView({behavior:'smooth',block:'start'});map.invalidateSize();map.setView(found.stop.coords,10);found.marker.openPopup()};card.append(button)});
    map.fitBounds(stops.map(s=>s.coords),{padding:[35,35]});
    L.control.scale({imperial:false}).addTo(map);
  }).catch(()=>{if(section.isConnected)section.querySelector('.route-map').innerHTML='<p class="route-map-message">地图暂时无法加载，请检查网络；下方日期导航仍可使用。</p>'});
}
