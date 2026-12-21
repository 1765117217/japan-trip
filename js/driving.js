import {esc,mapsSearchUrl} from './helpers.js';
import {carQuote,carTotal} from './budget.js';
import {remaining,tokyoDate} from './booking.js';

const fees={base:'基础租金',insurance:'保险',waiver:'免赔',noc:'NOC',oneWay:'异地还车',winter:'雪地胎',etc:'ETC 设备',extras:'其他附加',tolls:'高速',fuel:'燃油',parking:'停车'};
const info={vehicle:'车型',company:'租车公司',pickupDateTime:'取车时间（日本）',dropoffDateTime:'还车时间（日本）',pickup:'取车门店',dropoff:'还车门店',seats:'座位',luggage:'行李容量',dimensions:'停车尺寸（长 × 宽 × 高）',guaranteed:'车型保证',fit:'六人及行李适配',website:'官网',quoteLink:'报价链接',quoteDate:'报价日期',address:'地址',pickupTerminal:'取车航站楼',pickupHours:'取车营业时间',dropoffTerminal:'还车航站楼',dropoffHours:'还车营业时间',mapcode:'MapCode',phone:'电话',licence:'驾照要求',cancel:'取消政策',note:'备注'};
const display=v=>esc(String(v||'待确认').replace('T00:',' 00:').replace(/(\d)T(\d)/,'$1 $2'));
const link=(url,text)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text}</a>`;
const navigate=q=>'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(q);

function returnReminder(car){
  if(!car?.dropoffDateTime)return '还车时间待确认，请在方案中填写日本当地时间。';
  return `${display(car.dropoffDateTime)}（日本） · ${display(car.dropoff)} · <strong data-until="${esc(car.dropoffDateTime)}">${remaining(car.dropoffDateTime)}</strong>，请预留加油时间。`;
}
function drivingTools(ctx,car){
  const {app,state,days,save}=ctx;
  const box=app.querySelector('#daily-drive');
  const today=tokyoDate();
  box.innerHTML=`<h2>每日自驾</h2>
    <label>选择日期<select>${days.map((d,i)=>`<option value="${i}" ${d.date===today?'selected':''}>${esc(d.date)} · ${esc(d.title)}</option>`).join('')}</select></label>
    <p class="drive-note"></p><div class="drive-links"></div>
    <p><b>还车提醒</b>　${returnReminder(car)}</p>
    <div class="drive-links">${['pickup','dropoff'].map((k,i)=>car?.[k]&&!car[k].includes('待')?link(navigate(car[k]),i?'导航到还车门店':'导航到取车门店'):'').join('')}</div>
    <h3>停车位置</h3><p>点击并授权后仅保存至本机，完整备份包含位置。打开导航时会向 Google Maps 传递坐标。</p>
    <button id="locate-car" class="button">授权定位并记录停车位置</button>
    <p role="status"></p><div class="drive-links" id="parked"></div>`;
  const select=box.querySelector('select');
  select.onchange=()=>{
    const d=days[Number(select.value)];
    if(!d)return;
    box.querySelector('.drive-note').textContent=d.drive||'停车信息待确认';
    box.querySelector('.drive-links').innerHTML=[
      link(navigate('日本 '+d.city),'Google Maps · 前往'+esc(d.city)),
      link(mapsSearchUrl('ガソリンスタンド near me'),'最近加油站'),
      link(mapsSearchUrl('駐車場 near me'),'附近停车场'),
      link(mapsSearchUrl(d.city+' 高速道路 サービスエリア'),'沿途服务区搜索')].join('');
  };
  select.onchange();
  function showParking(){
    const p=state.custom.parking,slot=box.querySelector('#parked');
    slot.innerHTML=p?link(navigate(p.lat+','+p.lng),'返回停车位置')+` <span>${esc(new Date(p.recordedAt).toLocaleString())}</span> <button class="linklike">清除位置</button>`:'';
    slot.querySelector('button')?.addEventListener('click',()=>{delete state.custom.parking;save();showParking()});
  }
  showParking();
  box.querySelector('#locate-car').onclick=e=>{
    const btn=e.currentTarget,status=box.querySelector('[role=status]');
    const fail=()=>{btn.disabled=false;status.textContent='未获得定位，请检查浏览器权限及网络。'};
    if(!navigator.geolocation)return fail();
    btn.disabled=true;status.textContent='正在定位…';
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(!box.isConnected)return;
      state.custom.parking={lat:coords.latitude,lng:coords.longitude,recordedAt:new Date().toISOString()};
      save();btn.disabled=false;status.textContent='';showParking();
    },fail,{enableHighAccuracy:true,timeout:15000});
  };
}

async function resizePhoto(file){
  const img=await createImageBitmap(file);
  const canvas=document.createElement('canvas'),ratio=Math.min(1,900/Math.max(img.width,img.height));
  canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  img.close();return canvas.toDataURL('image/jpeg',.8);
}

function confirmedRental(c,index,ctx){
  const {money,convert,settings,cars}=ctx;
  const selected=c.selected;
  const photo=/^data:image\/jpeg;base64,/.test(c.photo)?c.photo:'images/alphard-768.webp';
  const group=settings.travellers||6;
  const quoted=carQuote(c);
  const total=carTotal(c);
  const moment=v=>display(v).replace('2027-','');
  const paid=c.paymentParts?.filter(p=>p.status==='paid')||[];
  return `<article class="panel cost-car rental-confirmed ${selected?'chosen':''}" data-index="${index}">
    <div class="rental-confirmed-head"><div><small>TRAVEL.CAR · TRIP.COM</small><span class="rental-confirmed-status">订单已确认</span><h1>${display(c.vehicle)}</h1><p>7 座 · 4 门 · 自动挡 · 燃油车 · 13 天</p></div>
      <figure><img src="${esc(photo)}" alt="订单所列 Alphard 车型参考"><figcaption>${c.photo?'用户添加的车辆照片':'确认单车型参考图 · 具体车辆以门店交付为准'}</figcaption></figure></div>
    <div class="rental-price-grid"><div><small>确认单总价</small><strong>${money(quoted,c.currency)}</strong></div><div><small>${group}人均摊</small><strong>${money(quoted/group,c.currency)}</strong></div>
    ${(c.paymentParts||[]).map((p,i)=>`<div><small>${esc(p.label)}</small><strong>${money(p.amount,p.currency)}</strong><label>付款核对<select data-payment-part="${i}"><option value="confirmed" ${p.status==='confirmed'?'selected':''}>待核对付款</option><option value="paid" ${p.status==='paid'?'selected':''}>已付款</option></select></label></div>`).join('')}</div>
    <p class="muted">门店付款参考 RM ${c.counterMYREstimate?.toFixed(2)}。预算按原币种及当前手动汇率换算；高速、燃油、停车另计。全程成本：${total==null?'待核算':money(total,c.currency)}。</p>
    <div class="rental-location-grid">
      <section><small>01 · 成田取车</small><h3>${moment(c.pickupDateTime)} JST</h3><p>${display(c.pickup)}</p><p>机场外免费接驳约15分钟，取行李后联系车行。</p><a href="${esc(navigate(c.pickup))}" target="_blank" rel="noopener">取车门店导航 ↗</a></section>
      <section><small>02 · 关西还车</small><h3>${moment(c.dropoffDateTime)} JST</h3><p>${display(c.dropoff)}</p><p>返程D7531 16:45，验车后接驳KIX T1。</p><a href="${esc(navigate(c.dropoff))}" target="_blank" rel="noopener">还车门店导航 ↗</a></section>
    </div>
    <div class="notice"><strong>行李容量必须确认</strong><p>${display(c.luggage)}。7座车型实际装载空间取决于第三排和行李尺寸。</p></div>
    <div class="rental-included"><h3>订单所含项目</h3><div><span>无限里程</span><span>3位额外驾驶人</span><span>ETC卡 ×1 · 已加购</span><span>雪地胎 ×1 · 已加购</span><span>RentalCover 保障</span><span>取消保障</span><span>无需押金</span></div><p class="muted">ETC、雪胎按门店库存确认，保险理赔按凭证与保单规则。</p></div>
    <div class="rental-location-grid"><section><h3>取车必备资料</h3><p>${display(c.licence)}</p><p>取还车正常营业时段：09:00–20:00 JST。</p><p>航班延误保留至取车日11:30，及时联系车行。</p></section><section><h3>保险与取消政策</h3><p>${display(c.insuranceDetails)}</p><p>${display(c.cancel)}</p><p class="muted">${display(c.feeNote)}</p></section></div>
    <details><summary>编辑车辆及预估全程费用</summary>
    <p>高速 ${c.tolls==null?'待核算':money(c.tolls,c.currency)} · 燃油 ${c.fuel==null?'待核算':money(c.fuel,c.currency)} · 停车 ${c.parking==null?'待核算':money(c.parking,c.currency)}</p>
    <div class="actions"><button data-edit>编辑订单／预算</button>${selected?'':`<button class="button" data-pick>纳入预算</button>`}<label>更换本机车辆照片<input type="file" accept="image/*"></label>${c.photo?'<button data-clear>恢复凭证车型图</button>':''}</div></details>
    <small>来源：Trip.com 确认邮件、Rental Voucher 及取车指南。</small>
  </article>`;
}

export function renderCars(ctx){
  const {app,cars,state,save,refresh,modal,upsert,money,convert,settings}=ctx;
  const active=cars.find(c=>c.selected);
  const card=(c,i)=>{
    const price=n=>n==null||n===''?'待确认':money(n,c.currency);
    const quote=n=>price(n)+(n!=null&&settings.currency!==c.currency?' ≈ '+money(convert(n,c.currency,settings.currency),settings.currency):'');
    const photo=/^data:image\/jpeg;base64,/.test(c.photo)?c.photo:'';
    return `<article class="panel cost-car ${c===active?'chosen':''}" data-index="${i}">
      <img src="${esc(photo||'images/car-768.webp')}" alt="${photo?'车辆照片':'自驾示意照片'}">
      <small>${photo?'本地车辆照片':'自驾示意图 · 实车照片待添加'}</small>
      <h3>${c===active?'已选 · ':''}${display(c.vehicle)}</h3>
      <p>${display(c.company)} · ${display(c.seats)} 座</p>
      <p>取车　${display(c.pickupDateTime)} · ${display(c.pickup)}<br>还车　${display(c.dropoffDateTime)} · ${display(c.dropoff)}</p>
      <p>${c.bookingConfirmed?'<span class="badge">订单已确认</span>':""} 租赁报价　<b>${quote(carQuote(c))}</b><br>全程成本　<b>${quote(carTotal(c))}</b></p>
      <div class="actions"><button class="button" data-pick>${active===c?'取消选择':'选用方案'}</button> <button class="linklike" data-edit>编辑方案</button><button data-move="-1" ${i===0?"disabled":""}>上移</button><button data-move="1" ${i===cars.length-1?"disabled":""}>下移</button></div>
      ${c.paymentParts?`<div class="panel"><h3>确认单付款明细</h3>${c.paymentParts.map(p=>`<p>${esc(p.label)} · ${money(p.amount,p.currency)}</p>`).join("")}<p>原报价合计 RM ${c.quoteTotal.toFixed(2)}（门店款参考 RM ${c.counterMYREstimate.toFixed(2)}）</p><p>实际预算按原始币种及手动汇率计算；其余高速、油费、停车独立填写。</p><p>${esc(c.feeNote)}</p><p>${esc(c.insuranceDetails)}</p><div class="actions">${c.paymentParts.map((part,i)=>`<label>${esc(part.label)} 状态 <select data-payment-part="${i}"><option value="confirmed" ${part.status==="confirmed"?"selected":""}>待核对付款</option><option value="paid" ${part.status==="paid"?"selected":""}>已付款</option></select></label>`).join("")}</div></div>`:""}
      <dl>${Object.entries(fees).map(([k,v])=>`<dt>${v}</dt><dd>${price(c[k])}</dd>`).join('')}</dl>
      <p>行李容量　${display(c.luggage)}<br>停车尺寸　${display(c.dimensions)}</p>
      <details><summary>门店、条件及车辆照片</summary>
      <dl>${Object.entries(info).slice(9).map(([k,v])=>`<dt>${v}</dt><dd>${/^https?:\/\//.test(c[k])?link(c[k],'打开链接'):display(c[k])}</dd>`).join('')}</dl>
      <label>添加本地照片<input type="file" accept="image/*"></label>
      ${photo?'<button class="linklike" data-clear>移除照片</button>':''}
      <button class="linklike" data-delete>删除方案</button></details>
    </article>`;
  };
  const booking=cars.find(c=>c.bookingConfirmed);
  const bookingIndex=booking?cars.indexOf(booking):-1;
  const bookedCard=booking?confirmedRental(booking,bookingIndex,ctx):'';
  app.innerHTML=`<div class="costs"><div class="section-head"><h2>租车与自驾</h2><button class="button secondary" id="new-car">新增方案</button></div>
    ${bookedCard}
    ${!booking?`<p>当前车辆　<b>${active?display(active.vehicle)+' · '+display(active.company):'尚未选择'}</b></p>`:''}
    <section class="panel" id="daily-drive"></section>
    <section class="panel" id="rental-check"><h3>取车前确认清单</h3>${['核实雪地胎库存与安装','核实 ETC 卡库存与收费','阅读 RentalCover 保障与理赔流程','每位司机持照满24个月及正确IDP','护照、驾照正本及主驾驶信用卡','确认四套住宿车位长宽高','向车行确认六人全部行李容量（凭证仅1个24寸）','确认接驳流程和返程航班时间'].map((text,i)=>`<label class="rental-check"><input type="checkbox" data-check-rental="${i}" ${state.rentalChecks?.[i]?'checked':''}> ${esc(text)}</label>`).join('')}</section>
    <details class="panel rental-alternatives" ${booking?'':'open'}><summary>其他租车方案与报价比较（${cars.filter(c=>c!==booking).length}）</summary><p>仅选中方案计入预算。未知费用请留空，避免重复录入。</p>
    <div class="cost-grid cars-grid">${cars.map((c,i)=>c!==booking?card(c,i):'').join('')}</div></details></div>`;
  drivingTools(ctx,active);
  app.querySelectorAll("[data-check-rental]").forEach(input=>input.onchange=()=>{(state.rentalChecks??={})[input.dataset.checkRental]=input.checked;save()});
  function edit(c){
    const fields=Object.entries(info).map(([key,label])=>({key,label,type:key==='seats'?'number':key.endsWith('DateTime')?'datetime-local':key==='quoteDate'?'date':'text'}));
    fields.push({key:'currency',label:'原币',options:['JPY','CNY','MYR']},{key:'status',label:'租赁付款状态',options:['unknown','estimate','confirmed','paid']},
      ...Object.entries(fees).map(([key,label])=>({key,label,type:'number'})));
    modal('租车方案',fields,c,x=>{
      for(const key of Object.keys(fees))x[key]=x[key]===''?null:Number(x[key]);
      if(x.dropoffDateTime&&x.pickupDateTime&&x.dropoffDateTime<=x.pickupDateTime){alert('还车时间应晚于取车时间');return edit(x)}
      upsert('cars',x);
    });
  }
  app.querySelector('#new-car').onclick=()=>edit({id:'car-'+Date.now(),currency:'JPY',selected:false,status:'estimate'});
  app.querySelectorAll('.cost-car').forEach(box=>{
    const c=cars[Number(box.dataset.index)];
    box.querySelector('[data-edit]').onclick=()=>edit(c);
    box.querySelectorAll('[data-payment-part]').forEach(s=>s.onchange=()=>upsert('cars',{...c,paymentParts:c.paymentParts.map((part,i)=>i===Number(s.dataset.paymentPart)?{...part,status:s.value}:part)}));
    box.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const order=cars.map(x=>x.id),i=order.indexOf(c.id),j=i+Number(b.dataset.move);if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];state.settings.carOrder=order;save();refresh()});
    const deleteButton=box.querySelector('[data-delete]');if(deleteButton)deleteButton.onclick=()=>{if(confirm('删除这项租车方案？'))upsert('cars',{...c,selected:false,_deleted:true})};
    const pickButton=box.querySelector('[data-pick]');if(pickButton)pickButton.onclick=()=>{
      for(const car of cars){
        const selected=car===c&&active!==c;
        const custom=state.custom.cars.find(x=>x.id===car.id);
        if(custom)custom.selected=selected;
        if(!custom||state.edits[car.id])state.edits[car.id]={...state.edits[car.id],selected};
      }
      save();refresh();
    };
    box.querySelector('[data-clear]')?.addEventListener('click',()=>upsert('cars',{...c,photo:''}));
    const photoInput=box.querySelector('input[type=file]');if(photoInput)photoInput.onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{const photo=await resizePhoto(file);if(box.isConnected)upsert('cars',{...c,photo})}catch{alert('无法读取照片，请换用 JPG 或 PNG。')}
    };
  });
}
