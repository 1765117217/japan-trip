import { esc, nightsBetween, mapsSearchUrl } from './helpers.js';
import { lodgingTotals, staysForDay } from './stay-plan.js';

import {money} from './ui.js';
const cny=n=>money(n,'CNY');
const url=id=>`#/stays?stay=${encodeURIComponent(id)}`;
const link=stay=>`<a href="${url(stay.id)}">${esc(stay.name)}</a>`;

export function stayListMarkup(stays,converted=()=> ""){
  const {stays:chosen,nights,cny:total}=lodgingTotals(stays);
  return `<div class="section-head"><div><h1>本次住宿</h1><p class="muted">${nights} 晚 · 六人整套合计 ${cny(total)}${converted(total)}</p></div></div>
    <div class="grid">${chosen.map(stay=>`<article class="stay" data-stay-id="${esc(stay.id)}">
      <a class="lodging-tile" href="${url(stay.id)}" aria-label="查看${esc(stay.name)}详情"><img class="stay-photo" src="${esc(stay.cover)}" alt="${stay.publicSummary?'住宿氛围图':esc(stay.name)+'实拍'}" loading="lazy"></a>
      <p class="meta">${esc(stay.city)} · ${esc(stay.area)}</p>
      <h3>${link(stay)}</h3>
      <p>${esc(stay.checkIn)} → ${esc(stay.checkOut)} · ${nightsBetween(stay.checkIn,stay.checkOut)} 晚 · <strong>${cny(stay.total)}${converted(stay.total)}</strong></p>
      <p class="meta">预订：${esc(stay.bookingStatus)} · 付款：${esc(stay.paymentStatus)}</p>
      <a class="button secondary" href="${url(stay.id)}">${stay.gallery.length?'查看详情和相册':'查看住宿摘要'}</a>
    </article>`).join('')}</div>`;
}

export function renderStayGallery(ctx){
  const {page,app,stays,days,saveStatus,state,save,refresh,settings,convert}=ctx;
  const group=Number(settings?.travellers||6);
  const converted=n=>settings?.currency==="CNY"?"": " · "+money(convert(n,"CNY"),settings.currency);
  const {stays:chosen,nights,cny:total}=lodgingTotals(stays);
  if(page==='home'){
    const container=document.createElement('section');
    container.className='panel lodging-home';
    container.innerHTML=`<h2>四段已选住宿</h2><p>${nights} 晚 · 六人整套合计 <strong>${cny(total)}${converted(total)}</strong> · 每人约 ${cny(total/group)}</p>
      <div class="destination-grid">${chosen.map(stay=>`<a class="lodging-tile" href="${url(stay.id)}"><img src="${esc(stay.cover)}" alt="" loading="lazy"><strong>${esc(stay.name)}</strong><span>${stay.checkIn.slice(5)} → ${stay.checkOut.slice(5)} · ${cny(stay.total)}${converted(stay.total)}</span></a>`).join('')}</div>`;
    (app.querySelector("#lodgings")||app).append(container);
    return;
  }
  if(page==='itinerary'){
    for(const card of app.querySelectorAll('[data-day-id]')){
      const day=days.find(day=>day.id===card.dataset.dayId);
      if(!day)continue;
      const {checkOut,checkIn,overnight}=staysForDay(day,chosen);
      const row=card.querySelector('.meta');
      row.innerHTML=[
        checkOut?`上午退房：${link(checkOut)}`:'',
        checkIn?`下午入住：${link(checkIn)}`:'',
        overnight?`当晚住宿：${link(overnight)}`:'当晚住宿：无（按航班返程）'
      ].filter(Boolean).join('<br>');
    }
    return;
  }
  if(page!=='stays')return;
  const id=new URLSearchParams(location.hash.split('?')[1]).get('stay');
  const stay=chosen.find(stay=>stay.id===id||id==="shared-stay-"+stay.segmentId);
  if(stay)mountDetail(app,stay,saveStatus,ctx);
  else app.innerHTML=stayListMarkup(stays,converted);
}

function mountDetail(app,stay,saveStatus,ctx){
  const {state,settings,convert,save,refresh}=ctx;
  const people=Number(settings.travellers)||6;
  const display=n=>cny(n)+(settings.currency==="CNY"?"":" / "+money(convert(n,"CNY"),settings.currency));
  const address=state.privateStays?.[stay.id]?.address||"";
  const nights=nightsBetween(stay.checkIn,stay.checkOut);
  const detail=document.createElement('article');
  detail.className='panel lodging-detail';
  if(stay.publicSummary){
    detail.innerHTML=`<a href="#/stays">返回全部住宿</a><h1>${esc(stay.name)}</h1>
      <p>${esc(stay.checkIn)} 入住 · ${esc(stay.checkOut)} 退房 · ${nights} 晚</p>
      <p>整套 ${cny(stay.total)} · 每晚 ${cny(stay.total/nights)}</p><p>具体房源详情可向同行成员获取。</p>`;
    app.replaceChildren(detail);
    window.scrollTo(0,0);
    return;
  }
  detail.innerHTML=`<a href="#/stays">返回全部民宿</a>
    <h1>${esc(stay.name)}</h1><img class="detail-cover" src="${esc(stay.gallery[0]?.src||stay.cover)}" alt="${esc(stay.name)}"><p>${esc(stay.area)} · 已选 · 预订：${esc(stay.bookingStatus)} · 付款：${esc(stay.paymentStatus)}</p>
    <p>${stay.checkIn} 入住 → ${stay.checkOut} 退房 · ${nights} 晚</p>
    <p>整套 ${display(stay.total)} · 每晚 ${display(stay.total/nights)} · 每人全程 ${display(stay.total/people)} · 人均每晚 ${display(stay.total/nights/people)}</p>
    ${stay.availabilityNote?`<p class="notice">${esc(stay.availabilityNote)}</p>`:''}
    <dl><dt>房间和床型</dt><dd>${stay.areaSqm?`${stay.areaSqm}㎡ · `:''}${stay.bedrooms} 间卧室 · ${esc(stay.bedLayout)}</dd>
    <dt>厕所数量</dt><dd>${stay.toilets??'待确认'}</dd><dt>独立洗澡空间数量</dt><dd>${stay.baths??'待确认'}</dd>
    <dt>平台卫浴口径</dt><dd>${esc(stay.platformBaths)}</dd><dt>停车</dt><dd>${esc(stay.parking)}</dd>
    <dt>入住／退房说明</dt><dd>具体时段及手续待房东确认</dd><dt>设施</dt><dd>${esc(stay.amenities.join('、'))}</dd><dt>备注与位置</dt><dd>${esc(stay.note)}</dd></dl>
    <div class="actions">${stay.booking?`<a href="${esc(stay.booking)}" target="_blank" rel="noopener">查看 Airbnb 房源</a>`:'<span>房源链接待补</span>'}
    ${stay.confirmedAddress&&stay.maps?`<a href="${esc(stay.maps)}" target="_blank" rel="noopener">查看地图</a>`:''}</div>
    <details><summary>填写已核对的预订与付款状态</summary><form class="form-grid">
    <label>预订<select name="bookingStatus"><option>待确认</option><option ${stay.bookingStatus==='已预订'?'selected':''}>已预订</option></select></label>
    <label>付款<select name="paymentStatus"><option>待确认</option><option ${stay.paymentStatus==='已付款'?'selected':''}>已付款</option></select></label>
    <div><button class="button">保存状态</button></div></form></details>
    <details><summary>本机私人导航</summary><form id="privateStay"><label>地址（仅本机）<input name="address" value="${esc(address)}"></label><button>保存地址</button></form>${address?'<a href="'+mapsSearchUrl(address)+'" target="_blank" rel="noopener">私人地址导航 ↗</a>':''}</details><p><a href="#/restaurants?city=${encodeURIComponent(stay.city)}">附近餐厅 ↗</a> · <a href="${mapsSearchUrl(stay.area)}">区域地图 ↗</a></p>
    <h2>房源相册</h2><div class="lodging-gallery">${stay.gallery.map((photo,i)=>`<button type="button" data-photo="${i}" aria-label="放大${esc(photo.label)}"><img src="${esc(photo.thumb)}" loading="${i===0?'eager':'lazy'}" alt=""><span>${esc(photo.label)}</span></button>`).join('')}</div>`;
  for(const child of app.children)child.hidden=true;
  app.prepend(detail);
  detail.querySelector('form').onsubmit=event=>{
    event.preventDefault();saveStatus(stay.id,Object.fromEntries(new FormData(event.target)));
  };
  detail.querySelector('#privateStay').onsubmit=e=>{
    e.preventDefault();(state.privateStays??={})[stay.id]={address:new FormData(e.target).get('address')};save();refresh();
  };
  const lightbox=document.createElement('dialog');
  lightbox.className='lodging-lightbox';
  lightbox.innerHTML='<div class="actions"><button type="button" data-step="-1">上一张</button><button type="button" data-step="1">下一张</button><form method="dialog"><button>关闭</button></form></div><figure><img alt=""><figcaption></figcaption></figure>';
  detail.append(lightbox);
  let active=0;
  const show=index=>{
    active=(index+stay.gallery.length)%stay.gallery.length;
    const photo=stay.gallery[active];
    const img=lightbox.querySelector('img');
    img.src=photo.src;img.alt=photo.label;
    lightbox.querySelector('figcaption').textContent=`${photo.label} · ${active+1}/${stay.gallery.length}`;
  };
  detail.querySelectorAll('[data-photo]').forEach(button=>button.onclick=()=>{show(Number(button.dataset.photo));lightbox.showModal()});
  lightbox.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>show(active+Number(button.dataset.step)));
  let touchX;
  lightbox.addEventListener('touchstart',e=>touchX=e.changedTouches[0].clientX,{passive:true});
  lightbox.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>45)show(active+(dx<0?1:-1))},{passive:true});
  lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(active-1);if(e.key==='ArrowRight')show(active+1)});
  window.scrollTo(0,0);
}
