import {esc} from './helpers.js';
import {FLIGHT_VAULT_KEY,deriveFlightKey,openEnvelope,sealPassengers,saveSessionKey,readSessionKey,clearSessionKey,validatePassengers,groupPassengers,anonymousPassengers,validEnvelope} from './flight-vault.js';

let gatePromise, key=null, passengers=[],demo=false,pending=Promise.resolve(),loadPromise;
let direction='outbound',search='',onlyPending=false;
const legLabels={outbound:'去程',return:'返程'};
const getGate=()=>gatePromise??=fetch('data/flight-gate.json').then(r=>{if(!r.ok)throw Error('解锁资料无法读取');return r.json()}).catch(e=>{gatePromise=null;throw e});
const readSaved=()=>{const value=localStorage.getItem(FLIGHT_VAULT_KEY);return value?JSON.parse(value):null};
const download=(file,value)=>{
  const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
export function flightCountdown(flight,now=Date.now()){
  if(!flight.checkInOpen)return '航司开放时间待核实';
  const start=Date.parse(flight.checkInOpen),end=Date.parse(flight.checkInClose);
  if(now>=end)return '网上值机窗口已结束';
  if(now>=start)return '网上值机窗口已开放';
  const delta=Math.ceil((start-now)/60000);
  return '距离开放 '+Math.floor(delta/1440)+'天 '+Math.floor(delta/60)%24+'小时 '+delta%60+'分钟';
}
export function upcomingFlight(trip,now=Date.now()){
  const all=Object.values(trip.flights||{});
  return all.find(f=>Date.parse(f.departureISO)>now)||all[all.length-1];
}
const publicTicket=f=>`<article class="flight-ticket panel">
  <div class="flight-head"><span>${esc(f.airline)} · ${esc(f.number)}</span><span>${esc(f.date)} · 6人</span></div>
  <div class="flight-route"><div><b>${esc(f.from)}</b><strong>${esc(f.departure)}</strong><small>${esc(f.fromTerminal)}</small></div>
  <div class="flight-track"><span>✈</span><small>${esc(f.duration)}</small></div>
  <div><b>${esc(f.to)}</b><strong>${esc(f.arrival)}</strong><small>${esc(f.toTerminal)}</small></div></div>
  <div class="flight-foot">当地时间 · 托运行李 20kg／人 · 6件共120kg</div></article>`;
export function flightHomeMarkup(trip){
  const f=upcomingFlight(trip);
  if(!f)return '';
  return `<section class="panel flight-home"><div class="section-head"><h2>${Date.parse(f.departureISO)>Date.now()?'下一趟航班':'最后一趟航班'}</h2><a href="#/flights">机票与值机中心 ↗</a></div>${publicTicket(f)}</section>`;
}
export function flightDayMarkup(trip,day){
  if(!['v2-d01','v2-d14'].includes(day.id))return '';
  const f=trip.flights?.[day.id==='v2-d01'?'outbound':'return'];
  return f?`<section class="panel"><h3>当天航班</h3><p>${esc(f.airline)} · ${esc(f.number)} · ${esc(f.from)} ${esc(f.departure)} → ${esc(f.to)} ${esc(f.arrival)}</p><a href="#/flights?leg=${day.id==='v2-d01'?'outbound':'return'}">前往机票与值机中心 ↗</a></section>`:'';
}
function notify(root,text){const el=root.querySelector('[role=status]');if(el)el.textContent=text}
async function copy(value,root){
  if(!value)return;
  try{await navigator.clipboard.writeText(value);notify(root,'已复制');}
  catch{
    const input=document.createElement('textarea');input.value=value;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
    try{if(!document.execCommand('copy'))throw Error();notify(root,'已复制')}catch{notify(root,'复制受限，请长按内容手动复制')}finally{input.remove()}
  }
}
async function loadPrivate(){
  if(loadPromise)return loadPromise;
  loadPromise=(async()=>{
    const gate=await getGate();
    key=await readSessionKey(gate);
    if(key){
      const saved=readSaved();
      if(saved)passengers=validatePassengers(await openEnvelope(key,gate,saved,'passengers'));
    }
  })().catch(e=>{key=null;clearSessionKey();throw e});
  return loadPromise;
}
function savePrivate(next){
  const sessionKey=key;
  const snapshot=validatePassengers(next);
  pending=pending.catch(()=>{}).then(async()=>{
    const record=await sealPassengers(sessionKey,await getGate(),snapshot);
    localStorage.setItem(FLIGHT_VAULT_KEY,JSON.stringify(record));
    return record;
  });
  return pending;
}
export function renderFlights(ctx){
  const {app,trip}=ctx;
  const requested=new URLSearchParams(location.hash.split('?')[1]).get('leg');
  if(['outbound','return'].includes(requested))direction=requested;
  const f=trip.flights[direction];
  app.innerHTML=`<section class="flight-centre">
  <div class="flight-heading"><small>FLIGHT CENTRE · 2027</small><h1>机票与值机中心</h1><p>六人双程航班及本机私人值机管理</p></div>
  <div class="flight-tabs"><a href="#/flights?leg=outbound" aria-current="${direction==='outbound'}">去程 OD872</a><a href="#/flights?leg=return" aria-current="${direction==='return'}">返程 D7531</a></div>
  ${publicTicket(f)}
  <section class="panel flight-check"><h3>值机开放时间</h3>${direction==="outbound"?'<p class="notice">1月6日00:10起飞，建议1月5日21:10 MYT前抵达吉隆坡机场（提前3小时）。</p>':""}<strong data-flight-clock="${direction}">${esc(flightCountdown(f))}</strong><p>${esc(f.checkInNote)}</p><a href="${esc(f.ruleSource)}" target="_blank" rel="noopener noreferrer">航司规则及入口 ↗</a></section>
  <div id="privateFlight"><p>正在读取本机加密资料…</p></div></section>`;
  const mount=app.querySelector('#privateFlight');
  if(!globalThis.crypto?.subtle){mount.innerHTML='<div class="panel">需要 HTTPS 或 localhost 才能安全解锁。请通过支持 Web Crypto 的浏览器访问。</div>';return}
  loadPrivate().then(()=>{if(mount.isConnected)renderPrivate(mount,ctx,f)}).catch(()=>{if(mount.isConnected)mount.innerHTML='<div class="panel">读取失败，请刷新后重试。原加密资料仍保留。</div>'});
}
export function tickFlight(trip){
  document.querySelectorAll('[data-flight-clock]').forEach(el=>el.textContent=flightCountdown(trip.flights[el.dataset.flightClock]));
}
function renderPrivate(root,ctx,f){
  if(!key){
    root.innerHTML=`<article class="panel flight-lock"><span class="flight-lock-icon" aria-hidden="true">🔒</span><h2>解锁私人机票</h2><p>姓名、PNR及座位采用本机加密保存。</p>
      <form><label>解锁密码<input name="password" type="password" required autocomplete="current-password"></label><label class="flight-show"><input type="checkbox">显示密码</label><button class="button">解锁</button><p role="status" aria-live="polite"></p></form></article>`;
    const form=root.querySelector('form'),input=form.elements.password;
    form.querySelector('[type=checkbox]').onchange=e=>input.type=e.target.checked?'text':'password';
    form.onsubmit=async e=>{
      e.preventDefault();const btn=form.querySelector('button');btn.disabled=true;notify(root,'正在解锁…');
      try{
        const gate=await getGate(),candidate=await deriveFlightKey(input.value,gate);
        await openEnvelope(candidate,gate,gate,'gate');input.value='';
        const saved=readSaved();
        const data=saved?validatePassengers(await openEnvelope(candidate,gate,saved,'passengers')):[];
        key=candidate;passengers=data;demo=false;await saveSessionKey(key);
        if(root.isConnected)renderPrivate(root,ctx,f);
      }catch{input.value='';notify(root,'密码错误，或加密资料无法读取。');btn.disabled=false}
    };
    return;
  }
  const leg=direction, rows=passengers;
  const done=rows.filter(p=>p[leg+'CheckedIn']).length;
  const groups=groupPassengers(rows,leg);
  root.innerHTML=`<section class="panel flight-progress"><div class="section-head"><h2>六人值机进度</h2><button id="flightLock">锁定</button></div>
    <p>去程 ${rows.filter(p=>p.outboundCheckedIn).length}/6 · 返程 ${rows.filter(p=>p.returnCheckedIn).length}/6</p>
    <progress max="6" value="${done}"></progress><p>${legLabels[leg]} ${done}/6 已标记值机 · ${groups.filter(g=>g.ref).length} / ${leg==="outbound"?2:5} 个PNR已填写（目标分组）</p>
    <p class="muted">手动勾选仅用于团队管理。请在航空公司完成真实值机并核对登机牌。</p>
    ${demo?'<p class="notice">匿名示例：不对应真实机票；示例不会写入私人资料。</p>':''}
    <div class="actions"><button id="flightImport">导入私人JSON</button><input id="flightFile" hidden type="file" accept=".json,application/json">
    <button id="flightExport" ${!rows.length||demo?'disabled':''}>导出加密备份</button><button id="exampleImport">匿名示例</button>${demo?'<button id="restorePrivate">返回本机私人资料</button>':""}<button id="flightTemplate">下载匿名导入模板</button></div>
    <p role="status" aria-live="polite"></p>
    <label>搜索乘客<input id="flightSearch" type="search" value="${esc(search)}" placeholder="名字、姓氏或PNR"></label>
    <label class="flight-show"><input type="checkbox" id="flightPending" ${onlyPending?'checked':''}>只看待值机</label></section>
    <div id="flightGroups"></div>`;
  const list=root.querySelector('#flightGroups');
  function draw(){
    const needle=search.trim().toLowerCase();
    list.innerHTML=groups.map(group=>{
      const visible=group.passengers.filter(p=>(!onlyPending||!p[leg+'CheckedIn'])&&(!needle||[p.firstName,p.lastName,p[leg+'PNR']].some(v=>v.toLowerCase().includes(needle))));
      if(!visible.length)return '';
      return `<article class="panel flight-booking"><div class="flight-head"><h3>Booking Number · ${esc(group.ref||'待补充')}</h3><span>${group.passengers.length}人</span></div>
      <div class="actions"><button data-copy-pnr="${esc(group.ref)}" ${group.ref?'':'disabled'}>复制PNR</button><a class="button secondary" href="${esc(f.manageUrl)}" target="_blank" rel="noopener noreferrer">查看预订</a><a href="${esc(f.checkInUrl)}" target="_blank" rel="noopener noreferrer">官网值机 ↗</a></div>
      ${visible.map(p=>`<div class="flight-person" data-passenger="${esc(p.passengerId)}"><div><strong>${esc(p.lastName)} / ${esc(p.firstName)}</strong><small>托运行李 ${p[leg+'Baggage']} kg · 座位 ${esc(p[leg+'Seat']||'待填写')}</small></div><div class="actions"><button data-copy="lastName">复制姓氏</button><button data-copy="firstName">复制名字</button><button data-edit>编辑PNR／座位</button><button data-check aria-pressed="${p[leg+'CheckedIn']}">${p[leg+'CheckedIn']?'撤销已值机':'标记已值机'}</button></div></div>`).join('')}</article>`;
    }).join('')||'<p class="panel">暂无匹配的乘客。请导入私人资料或调整筛选。</p>';
  }
  draw();
  root.querySelector('#flightSearch').oninput=e=>{search=e.target.value;draw()};
  root.querySelector('#flightPending').onchange=e=>{onlyPending=e.target.checked;draw()};
  root.querySelector('#flightLock').onclick=()=>{key=null;passengers=[];demo=false;search='';onlyPending=false;clearSessionKey();renderPrivate(root,ctx,f)};
  root.querySelector('#flightImport').onclick=()=>root.querySelector('#flightFile').click();
  root.querySelector('#flightFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>1000000)throw Error('文件过大');
      const value=JSON.parse(await file.text());
      const incoming=validatePassengers(validEnvelope(value,'passengers')?await openEnvelope(key,await getGate(),value,'passengers'):value);
      if(passengers.length&&!demo&&!confirm('导入将替换机票资料及值机进度，是否继续？'))return;
      await savePrivate(incoming);passengers=incoming;demo=false;renderPrivate(root,ctx,f);notify(root,'已加密导入');
    }catch(error){notify(root,'导入失败：'+(error.name==='OperationError'?'文件密码或加密格式不匹配':error.message))}
    e.target.value='';
  };
  root.querySelector('#exampleImport').onclick=()=>{
    if(rows.length&&!demo&&!confirm('临时查看匿名示例？本机加密资料保持原样。'))return;
    passengers=anonymousPassengers();demo=true;renderPrivate(root,ctx,f);
  };
  root.querySelector('#restorePrivate')?.addEventListener('click',async()=>{
    try{const saved=readSaved();passengers=saved?validatePassengers(await openEnvelope(key,await getGate(),saved,'passengers')):[];demo=false;renderPrivate(root,ctx,f)}catch{notify(root,'加密资料读取失败')}
  });
  root.querySelector('#flightTemplate').onclick=()=>download('flight-passengers-anonymous-template.json',{passengers:anonymousPassengers()});
  root.querySelector('#flightExport').onclick=async()=>{
    try{download('flight-centre.encrypted.json',await savePrivate(passengers));notify(root,'加密备份已导出')}catch{notify(root,'导出失败')}
  };
  async function update(id,patch){
    const next=passengers.map(p=>p.passengerId===id?{...p,...patch}:p);
    try{const normalized=validatePassengers(next);if(!demo)await savePrivate(normalized);passengers=normalized;renderPrivate(root,ctx,f)}catch(e){notify(root,'保存失败：'+e.message)}
  }
  list.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.copyPnr!==undefined)return copy(b.dataset.copyPnr,root);
    const p=rows.find(x=>x.passengerId===b.closest('[data-passenger]')?.dataset.passenger);
    if(!p)return;
    if(b.dataset.copy)return copy(p[b.dataset.copy],root);
    if(b.hasAttribute('data-check'))return update(p.passengerId,{[leg+'CheckedIn']:!p[leg+'CheckedIn']});
    if(b.hasAttribute('data-edit')){
      const fields=[{key:leg+'PNR',label:'航空公司PNR（未知留空）'},{key:leg+'Seat',label:'座位号'}];
      ctx.modal('编辑乘客',fields,p,result=>update(p.passengerId,{[leg+'PNR']:result[leg+'PNR'],[leg+'Seat']:result[leg+'Seat']}));
    }
  };
}
