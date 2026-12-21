import {esc} from './helpers.js';
export const tokyoDate=(now=new Date())=>new Date(now.getTime()+32400000).toISOString().slice(0,10);
const instant=t=>new Date(t+(t.length===10?'T00:00':'')+'+09:00');
const stamp=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
const clean=text=>String(text||'').replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,'\\n');
export function calendar(t){
  const start=t.datetime?.includes('T')?'DTSTART:'+stamp(instant(t.datetime)):'DTSTART;VALUE=DATE:'+(t.date||t.datetime).replaceAll('-','');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Japan Trip//2027//ZH','BEGIN:VEVENT','UID:'+clean(t.id)+'@japan-trip','DTSTAMP:'+stamp(new Date()),start,'SUMMARY:'+clean(t.item+' · '+t.status),'DESCRIPTION:'+clean(t.note),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function dual(t){
  if(!t||!Number.isFinite(+instant(t)))return '待确认';
  if(t.length===10)return t;
  const my=new Date(+instant(t)+28800000).toISOString().slice(0,16);
  return t.replace('T',' ')+' 日本 / '+my.replace('T',' ')+' 马来西亚';
}
export function remaining(t){
  const diff=+instant(t)-Date.now();
  if(!Number.isFinite(diff))return '';
  if(diff<=0)return '时间已到';
  return `还有 ${Math.floor(diff/86400000)} 天 ${Math.floor(diff/3600000)%24} 小时 ${Math.floor(diff/60000)%60} 分`;
}
const statuses=['待决定','待核实','待开售','待预约','已预约','已购买','已取消','待办','完成','放弃'];
export function renderBookings(ctx){
  const {app,todos,days,modal,upsert,settings,money,state,save,refresh}=ctx;
  function edit(t){
    const fields=[['item','事项'],['status','状态','',statuses],['date','活动日期','date'],['datetime','实际预约时间（日本）','datetime-local'],['suggestedTime','建议时段（日本）','time'],['people','人数','number'],['currency','币种','',['JPY','MYR','CNY']],['unitPrice','单人价格','number'],['totalPrice','整单总价（优先）','number'],['platform','预约平台'],['link','官网','url'],['saleTime','开售（日本）','datetime-local'],['deadline','截止（日本）','datetime-local'],['cancellation','取消规则'],['related','关联日期','',['',...days.map(d=>d.id)]],['note','备注','textarea']];
    modal('预约与待办',fields.map(([key,label,type,options])=>({key,label,type,options,required:key==='item'})),t,x=>upsert('todos',{...x,date:x.datetime?.slice(0,10)||x.date}));
  }
  app.innerHTML=`<div class="section-head"><h1>预约与待办</h1><button class="button" id="newBooking">新增事项</button></div><div class="grid">${todos.map((t,i)=>{
    const day=days.find(d=>d.id===t.related);
    const date=t.date||day?.date;
    const price=t.totalPrice!==''&&t.totalPrice!=null?t.totalPrice:t.unitPrice!==''&&t.unitPrice!=null?t.unitPrice*(t.people||settings.travellers):null;
    const active=!['已取消','完成','放弃','已购买','已预约'].includes(t.status);
    return `<article class="panel"><span class="badge">${esc(t.status)}</span><h2>${esc(t.item)}</h2>
    <p>${esc(t.datetime?dual(t.datetime):date||'日期待定')} ${day?`<a href="#/itinerary?day=${day.id}">查看行程</a>`:''}</p>
    ${!t.datetime&&date&&t.suggestedTime?`<p>建议时段 · ${dual(date+'T'+t.suggestedTime)}</p>`:''}
    <p>${esc(t.note)}</p>
    ${['saleTime','deadline'].map(k=>t[k]?`<p>${k==='saleTime'?'开售':'截止'} · ${dual(t[k])} ${active?`<strong data-until="${esc(t[k])}">${remaining(t[k])}</strong>`:''}</p>`:'').join('')}
    <details><summary>费用与预约规则</summary>${esc(t.people||settings.travellers)} 人 · 单人 ${money(t.unitPrice,t.currency)} · 合计 ${money(price,t.currency)}<p>平台 · ${esc(t.platform||'待确认')}　取消 · ${esc(t.cancellation||'待确认')}</p><p>门票费用请在预算中登记一次。</p></details>
    <div class="actions">${/^https?:\/\//i.test(t.link)?`<a href="${esc(t.link)}" target="_blank" rel="noopener">官网 ↗</a>`:''}
    <button data-edit="${i}">编辑</button>${date||t.datetime?`<button data-ics="${i}">加入日历</button>`:''}<button data-remove="${i}">删除</button></div></article>`;
  }).join('')}</div>`;
  app.querySelector('#newBooking').onclick=()=>edit({id:'todo-'+Date.now(),people:settings.travellers,status:'待决定',currency:'JPY'});
  app.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(todos[b.dataset.edit]));
  app.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
    const t=todos[b.dataset.remove];
    if(!confirm('删除 '+t.item+'？'))return;
    state.custom.todos=state.custom.todos.filter(row=>row.id!==t.id);
    state.edits[t.id]={_deleted:true};save();refresh();
  });
  app.querySelectorAll('[data-ics]').forEach(b=>b.onclick=()=>{
    const t=todos[b.dataset.ics];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([calendar({...t,date:t.date||days.find(d=>d.id===t.related)?.date})],{type:'text/calendar'}));
    a.download=t.item+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
}
