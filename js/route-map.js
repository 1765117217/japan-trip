import {esc,mapsSearchUrl} from './helpers.js';

const regions = [
  ['东京',35.714,139.777,0],['镰仓',35.312,139.54,5],['江之岛',35.29972,139.48028,5],
  ['河口湖',35.516,138.755,6],['大阪',34.693,135.502,8],['日本环球影城 USJ',34.66472,135.43306,9],
  ['奈良',34.685,135.805,10],['京都',35.011,135.768,11],['神户 · 备选',34.691,135.183,12]
];
const symbols={spot:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM9 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 stay:'M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7',
 parking:'M7 21V3h6a5 5 0 1 1 0 10H7',restaurant:'M4 3v7q3 4 6 0V3M7 3v18M18 21V3q-5 4-4 11h4',
 airport:'M12 2v19M3 13l9-6 9 6M8 22l4-3 4 3',rental:'M4 19v2m16-2v2M3 18v-6l3-7h12l3 7v6zM3 12h18M6 15h2m8 0h2'};
const types={spot:'景点',stay:'住宿区域',parking:'停车场',restaurant:'餐厅',airport:'机场',rental:'租车门店'};
const icon=t=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${symbols[t]||symbols.spot}"/></svg>`;
export const external=(url,label)=>/^https?:\/\//i.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
export const dayUrl=d=>'#/itinerary?day='+encodeURIComponent(d.id);
let leaflet;
function load(){
  if(window.L)return Promise.resolve(window.L);
  if(!leaflet)leaflet=Promise.all(['css','js'].map(ext=>new Promise((resolve,reject)=>{
    const el=document.createElement(ext==='css'?'link':'script');
    const url='https://unpkg.com/leaflet@1.9.4/dist/leaflet.'+ext;
    if(ext==='css'){el.rel='stylesheet';el.href=url}else el.src=url;
    el.onload=resolve; el.onerror=reject; document.head.append(el);
  }))).then(()=>window.L).catch(e=>{leaflet=null;throw e});
  return leaflet;
}

export function mapPoints({days,state},day){
  if(!day)return regions.map(([name,latitude,longitude,i],n)=>({
    name,latitude,longitude,day:days[i],type:[0,1,3,4].includes(n)?'stay':'spot',
    image:'images/'+(n===8?'kobe':days[i]?.photoKey)+'-768.webp',
    googleMapsUrl:n===5?days[i]?.activities?.[0]?.googleMapsUrl:mapsSearchUrl(name.split(' ')[0]+' 日本')
  })).filter(p=>p.day);
  const points=(day.activities||[]).map((a,i)=>({...a,day,name:(i+1)+'. '+a.name}));
  const parking=state.custom?.parking;
  if(parking)points.push({name:'最近记录的停车位置',type:'parking',latitude:parking.lat,longitude:parking.lng,day});
  for(const pin of state.privatePins?.[day.id]||[])points.push({...pin,day});
  return points.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
}
function info(p,photo=false){
  const image=p.image||'images/'+p.day.photoKey+'-768.webp';
  return `<article>${photo&&/^images\/[\w-]+\.webp$/.test(image)?`<img loading="lazy" alt="旅行氛围图" src="${esc(image)}">`:''}
    <strong>${icon(p.type)} ${esc(p.name)}</strong>
    <div>${esc(types[p.type])} · ${p.duration?'建议 '+esc(p.duration)+' 分钟':'停留待定'}</div>
    ${external(p.googleMapsUrl||mapsSearchUrl([p.latitude,p.longitude].join(',')),'Google Maps')}
    <a href="${dayUrl(p.day)}">行程详情</a></article>`;
}
function draw(L,target,points,daily,message){
  const map=L.map(target,{scrollWheelZoom:false,dragging:!L.Browser.mobile});
  const coords=p=>[p.latitude,p.longitude];
  const fit=()=>map.fitBounds(points.map(coords),{padding:[28,28],maxZoom:15});
  fit();
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
  tiles.on('tileerror',()=>message.textContent='部分底图未能加载，可用下方地点列表导航。').addTo(map);
  const line=list=>L.polyline(list.map(coords),{color:'#b02d20',weight:3,dashArray:'6 6'}).addTo(map);
  if(daily)line(points.filter(p=>p.type==='spot'||p.type==='airport'));
  else {line(points.slice(0,5));for(const p of points.slice(5))line([points[4],p])}
  const markers=L.layerGroup().addTo(map);
  function regroup(){
    markers.clearLayers();
    const groups=[];
    for(const p of points){
      const pos=map.latLngToLayerPoint(coords(p));
      const g=groups.find(g=>g.pos.distanceTo(pos)<38);
      if(g)g.items.push(p);else groups.push({pos,items:[p]});
    }
    for(const {items} of groups){
      const p=items[0];
      const html=items.length>1?'×'+items.length:daily&&p.type==='spot'?String(points.indexOf(p)+1):icon(p.type);
      const pin=L.divIcon({className:'trip-pin',html,iconSize:[34,34]});
      L.marker(coords(p),{icon:pin,title:items.map(x=>x.name).join(' / ')}).bindPopup(items.map(x=>info(x,true)).join(''),{maxHeight:225,maxWidth:210,className:'trip-popup'}).addTo(markers);
    }
  }
  map.on('zoomend',regroup);regroup();
  const observer=new ResizeObserver(()=>{
    if(!target.isConnected){observer.disconnect();map.remove();return}
    if(target.clientWidth){map.invalidateSize();fit()}
  });
  observer.observe(target);
}

export function renderMap(ctx){
  const {app,days,state,compact,embedded}=ctx;
  const id=new URLSearchParams(location.hash.split('?')[1]).get('day');
  const day=embedded||(!compact&&days.find(d=>d.id===id));
  const points=mapPoints(ctx,day);
  const unresolved=day?(day.activities||[]).filter(a=>!Number.isFinite(a.latitude)||!Number.isFinite(a.longitude)).filter(a=>a.googleMapsUrl).map(a=>({...a,day})):[];
  const first=days.find(d=>d.date===new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'}))||days[0];
  const dailyUrl=d=>'#/map?day='+encodeURIComponent(d.id);
  app.innerHTML=`<section class="journey-map">
    ${embedded?'':`<header>${compact?'':'<h1>旅行地图</h1>'}<a href="#/map" aria-current="${!day}">全程地图</a><a href="${dailyUrl(day||first)}" aria-current="${!!day}">每日地图</a>
    ${day?`<select aria-label="选择地图日期">${days.map(d=>`<option value="${dailyUrl(d)}" ${day===d?'selected':''}>${esc(d.date.slice(5)+' '+d.title)}</option>`).join('')}</select>`:''}</header>`}
    <p>示意路线 · 连线仅表示行程关系，实际自驾路线请查导航。住宿仅标城市范围。数字组合标记可点开。</p>
    ${day?.routeLinks?.length?`<div class="trip-actions">${day.routeLinks.map(r=>external(r.url,r.label)).join(" · ")}</div>`:""}
    <div class="journey-tiles" role="region" aria-label="行程地图"></div>
    <p role="status">正在加载地图，也可直接使用地点列表。</p>
    <div class="journey-sites">${[...points,...unresolved].map(p=>info(p)).join('')}</div>
    ${day&&!embedded?`<details><summary>补充本机地点</summary>
    <form><select aria-label="地点类型" name="type">${Object.entries(types).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
    <input required name="name" placeholder="地点名称" aria-label="地点名称"><input required type="number" step="any" min="-90" max="90" placeholder="纬度" aria-label="纬度" name="lat">
    <input required type="number" step="any" min="-180" max="180" placeholder="经度" aria-label="经度" name="lng"><button>保存地点</button></form>
    ${(state.privatePins?.[day.id]||[]).map((p,i)=>`<button data-pin="${i}">移除 ${esc(p.name)}</button>`).join('')}</details>`:''}</section>`;
  const section=app.querySelector('.journey-map');
  section.querySelector('header select')?.addEventListener('change',e=>location.hash=e.target.value);
  section.querySelector('form')?.addEventListener('submit',e=>{
    e.preventDefault();const {name,type,lat,lng}=Object.fromEntries(new FormData(e.target));
    state.privatePins??={};(state.privatePins[day.id]??=[]).push({name,type,latitude:+lat,longitude:+lng});
    ctx.save();renderMap(ctx);
  });
  section.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{state.privatePins[day.id].splice(+b.dataset.pin,1);ctx.save();renderMap(ctx)});
  const target=section.querySelector('.journey-tiles'),message=section.querySelector('[role=status]');
  function init(){
    if(!target.clientWidth)return;
    observer.disconnect();
    load().then(L=>{
      if(!target.isConnected)return;
      message.textContent='';
      draw(L,target,points,!!day,message);
    }).catch(()=>{target.hidden=true;message.textContent='地图暂不可用，请从地点列表打开 Google Maps。'});
  }
  const observer=new ResizeObserver(()=>{if(!target.isConnected)observer.disconnect();else init()});
  if(navigator.onLine===false||!points.length){target.hidden=true;message.textContent='暂时没有在线地图。'}else observer.observe(target);
}
