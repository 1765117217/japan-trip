import {esc} from './helpers.js';
const paths={
 home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
 itinerary:'M5 5H21V21H3V5Z M7 3V7M17 3V7M3 10H21M7 15H12',
 map:'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21Z M9 3V18M15 6V21',
 restaurants:'M4 3V9Q7 14 10 9V3M7 3V21M19 21V3Q13 7 15 13H19',
 more:'M4 12H5M11 12H12M18 12H19',
 settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 5H11V9H7ZM13 15H17V19H13Z'
};
export const icon=id=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
export const pages={home:'首页',itinerary:'旅游计划',stays:'民宿',cars:'租车',restaurants:'餐厅',budget:'预算',flights:'机票',todo:'预约',map:'地图',settings:'旅行设置'};
export function navigation({page,settings,state,save,refresh}){
  const link=(id,mobile=false)=>`<a href="#/${id}" ${id===page?'aria-current="page"':''}>${mobile?icon(id):''}${mobile&&id==='itinerary'?'行程':pages[id]}</a>`;
  document.title=pages[page]+' · 日本六人冬季自驾之旅';
  document.body.dataset.page=page;
  document.querySelector('#mast').innerHTML=`<a class="brand" href="#/home"><img width="34" height="34" src="images/icon-192.png" alt="">JAPAN <b>2027</b></a>
  <nav id="topNav">${Object.keys(pages).filter(id=>!['map','settings'].includes(id)).map(id=>link(id)).join('')}</nav>
  <div class="actions"><select id="currency" aria-label="显示币种">${['MYR','CNY','JPY'].map(c=>`<option ${settings.currency===c?'selected':''}>${c}</option>`).join('')}</select><a aria-label="旅行设置" href="#/settings">${icon('settings')}</a></div>`;
  document.querySelector('#currency').onchange=e=>{state.settings.currency=e.target.value;save();refresh()};
  const bottom=document.querySelector('#bottomNav');
  bottom.innerHTML=['home','itinerary','map','restaurants'].map(id=>link(id,true)).join('')+`<button>${icon('more')}更多</button>`;
  bottom.querySelector('button').onclick=()=>{
    const sheet=dialog('更多');
    sheet.insertAdjacentHTML('beforeend',`<nav class="sheet">${['stays','cars','budget','flights','todo','settings'].map(id=>link(id)).join('')}<a href="#/settings?data=1">数据管理</a></nav>`);
    sheet.querySelector('nav').onclick=()=>sheet.close();
  };
}
function dialog(title){
  const d=document.createElement('dialog');
  d.innerHTML=`<div class="section-head"><h2>${esc(title)}</h2><button aria-label="关闭">×</button></div>`;
  d.querySelector('button').onclick=()=>d.close();
  d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();return d;
}
export function modal(title,fields,record,onSave){
  const d=dialog(title);
  const labels={person:'每人',group:'全团',unknown:'待核实',estimate:'估算',confirmed:'已确认',paid:'已支付'};
  const choices={currency:['JPY','MYR','CNY'],kind:['person','group']};
  d.insertAdjacentHTML('beforeend',`<form><div class="form-grid">${fields.map(f=>{
    const value=record[f.key]??'';
    const opts=f.options||choices[f.key];
    const input=opts?`<select>${[...new Set([...(value?[value]:[]),...opts])].map(v=>`<option value="${esc(v)}">${esc(labels[v]||v||'无关联')}</option>`).join('')}</select>`:
      f.type==='textarea'?`<textarea>${esc(value)}</textarea>`:`<input type="${f.type||'text'}" value="${esc(value)}" ${f.type==='number'?'min="0" step="any"':''}>`;
    return `<label class="${f.full?'full':''}">${esc(f.label)}${input.replace(/^(<\w+)/,`$1 name="${f.key}" ${f.required?'required':''}`)}</label>`;
  }).join('')}</div><button class="button" value="save">保存</button></form>`);
  d.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.target));
    d.close();onSave({...record,...values});
  };
}
export function money(amount,currency='JPY'){
  if(amount==null||amount===''||!Number.isFinite(+amount))return '待报价';
  return (currency==='MYR'?'RM':esc(currency))+' '+Number(amount).toLocaleString('en-US',{maximumFractionDigits:currency==='JPY'?0:2});
}
let timer;
export function toast(message){
  const t=document.querySelector('#toast');
  t.textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>t.textContent='',2200);
}
