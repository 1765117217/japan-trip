import { esc, mapsSearchUrl } from './helpers.js';
import { settlement } from './split.js';
import { carTotal, convertAmount } from './budget.js';

const defaults=['护照','驾驶执照原件','符合日本要求的 1949 年日内瓦公约纸本国际驾驶许可（IDP）','确认租车公司对每位驾驶员的证件要求','Visit Japan Web 入境资料（如适用）','ETC 卡及设备安排','住宿确认资料','冬季轮胎及保险范围'];
const money=n=>Number(n).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
export function renderDrivingTools(ctx){
 const {page,app,state,save,refresh,cars,stays,days,rates,travellers}=ctx;
 state.custom ||= {};state.settings ||= {};
 const selected=cars.find(c=>c.selected);
 if(page==='home'){
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const day=days.find(d=>d.date>=today), stay=stays.find(s=>s.status==='已预订'&&s.checkIn<=today&&s.checkOut>today);
  const card=document.createElement('section');card.className='panel drive-quick';
  card.innerHTML=`<h2>自驾快捷卡</h2><p><strong>${day?`${esc(day.date)} · ${esc(day.title)}`:'行程日期待查看'}</strong></p><p>当日已订住宿：${stay?esc(stay.name)+' · '+esc(stay.address):'待确认'}</p><p>租车：${selected?esc(selected.company):'尚未选择方案'}<br>取车：${esc(selected?.pickup||'待确认')}<br>还车：${esc(selected?.dropoff||'待确认')}</p>${stay?.address?`<a href="${mapsSearchUrl(stay.address)}" target="_blank" rel="noopener">打开住宿地图</a>`:''}<p class="meta">取还车时间、机场及住宿以确认资料为准。请由副驾驶操作。</p>`;
  app.querySelector('.hero')?.after(card);
 }
 if(page==='cars'){
  app.querySelectorAll('.car').forEach((card,i)=>{const car=cars[i];if(!car)return;const total=carTotal(car),currency=state.settings.currency||'MYR',p=document.createElement('p');p.className='meta';p.textContent=total==null?'界面币种预计总成本：待填写':`界面币种预计总成本：${currency} ${money(convertAmount(total,car.currency,currency,rates))}`;card.append(p)});
  const box=document.createElement('section');box.className='panel';box.style.margin='18px 0';
  if(!selected){box.innerHTML='<h2>取还车与导航资料</h2><p>先选择一个租车方案，再填写门店和机场信息。</p>';app.prepend(box);return}
  const c=selected;
  box.innerHTML=`<h2>取还车与导航资料</h2><p class="muted">当前方案：${esc(c.company)}。请核实全部信息；不要输入 ETC 卡号。</p><form class="form-grid" id="drive-car-form">${[['pickupTerminal','取车机场／航站楼'],['pickupHours','取车门店营业时间'],['dropoffTerminal','还车机场／航站楼'],['dropoffHours','还车门店营业时间'],['mapcode','门店 MapCode'],['phone','门店电话'],['pickupDateTime','取车日期时间（日本时间）'],['dropoffDateTime','还车日期时间（日本时间）']].map(([k,l])=>`<label>${l}<input name="${k}" ${k.endsWith('DateTime')?'type="datetime-local"':''} value="${esc(c[k]||'')}"></label>`).join('')}<div class="actions"><button class="button">保存门店资料</button></div></form><p>MapCode：${esc(c.mapcode||'待确认')}　电话：${esc(c.phone||'待确认')}</p>${c.mapcode?'<button class="linklike" type="button" id="copy-mapcode">复制 MapCode</button>':''}${c.address&&c.address!=='待填写'?`<a target="_blank" rel="noopener" href="${mapsSearchUrl(c.address)}">门店 Google Maps</a>`:''}<p class="notice">预算自动采用该方案的租金、高速、油费和停车；同分类的手动预算暂不计入，以免重复。未知费用保持待填写。保险与免责补偿请确认没有重叠。</p>`;
  app.prepend(box);box.querySelector('form').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if((state.custom.cars||[]).some(x=>x.id===c.id)){Object.assign(state.custom.cars.find(x=>x.id===c.id),data)}else state.edits[c.id]={...(state.edits[c.id]||{}),...data};save();refresh()};
  box.querySelector('#copy-mapcode')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(c.mapcode);alert('已复制 MapCode')}catch{alert('无法自动复制，请手动复制：'+c.mapcode)}});
 }
 if(page==='todo'){
  const checked=state.custom.drivingChecklist||{};const box=document.createElement('section');box.className='panel';box.style.margin='18px 0';box.innerHTML=`<h2>行前与自驾清单</h2><p class="muted">只记录勾选状态，不存放证件照片或证件号码。各驾驶员资格请向官方及租车公司核实。</p><div class="checklist">${defaults.map((x,i)=>`<label><input type="checkbox" data-check="${i}" ${checked[i]?'checked':''}> ${esc(x)}</label>`).join('')}</div><p><a href="https://www.japan.travel/en/plan/getting-around/cars/" target="_blank" rel="noopener">日本观光局：驾驶证件说明</a></p>`;app.prepend(box);box.querySelectorAll('[data-check]').forEach(input=>input.onchange=()=>{state.custom.drivingChecklist||={};state.custom.drivingChecklist[input.dataset.check]=input.checked;save()});
 }
 if(page==='budget'){
  app.querySelectorAll('[data-edit-expense^="sync-"]').forEach(b=>{b.disabled=true;b.textContent='租车方案同步'});
  const names=state.custom.splitMembers||Array.from({length:travellers},(_,i)=>`成员${i+1}`),records=state.custom.splitRecords||[];const box=document.createElement('section');box.className='panel';box.style.margin='20px 0';
  let result='';try{const out=settlement(records,names,rates);result=records.length?(out.transfers.length?out.transfers.map(t=>`<li>${esc(t.from)} → ${esc(t.to)}：MYR ${money(t.amount)}</li>`).join(''):'<li>各成员已结清。</li>'):'<li>尚无实际付款记录。</li>'}catch(e){result=`<li>${esc(e.message)}</li>`}
  box.innerHTML=`<h2>实际付款与分账</h2><p class="muted">独立于预算：这里只用于结算，不自动增加预算总额。使用网站固定汇率换算 MYR，金额有分币舍入。</p><form id="members-form"><label>成员姓名（用逗号分隔）<input name="members" value="${esc(names.join('，'))}" required></label> <button class="button">保存成员</button></form><form id="split-form" class="form-grid" style="margin-top:16px"><label>项目<input name="label" required></label><label>付款人<select name="payer">${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select></label><label>实际支付金额<input name="amount" type="number" min="0.01" step="0.01" required></label><label>原币<select name="currency"><option>MYR</option><option>JPY</option><option>CNY</option></select></label><label class="full">自定义分摊（可选，按成员顺序填原币金额，逗号分隔；留空则均摊）<input name="shares" placeholder="例如 100,100,100,100,100,100"></label><div class="actions"><button class="button">添加付款记录</button></div></form><h3>付款记录</h3>${records.map((r,i)=>`<p>${esc(r.label)} · ${esc(r.payer)} 支付 ${esc(r.currency)} ${money(r.amount)} <button class="linklike" data-remove-split="${i}">删除</button></p>`).join('')||'<p class="muted">尚无记录</p>'}<h3>结算清单（MYR）</h3><ul>${result}</ul>`;
  app.append(box);box.querySelector('#members-form').onsubmit=e=>{e.preventDefault();const list=new FormData(e.target).get('members').split(/[,，]/).map(x=>x.trim()).filter(Boolean);if(!list.length||new Set(list).size!==list.length){alert('成员姓名不能为空或重复');return}if(records.length&&list.join('\0')!==names.join('\0')){alert('已有付款记录，请先删除记录再修改成员，避免分摊变化。');return}state.custom.splitMembers=list;save();refresh()};
  box.querySelector('#split-form').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),r={label:f.label.trim(),payer:f.payer,amount:Number(f.amount),currency:f.currency};if(f.shares.trim()){const vals=f.shares.split(/[,，]/).map(x=>Number(x.trim()));if(vals.length!==names.length||vals.some(n=>!Number.isFinite(n)||n<0)){alert('请按成员顺序填写非负金额');return}r.shares=Object.fromEntries(names.map((n,i)=>[n,vals[i]]))}try{settlement([...records,r],names,rates)}catch(err){alert(err.message);return}state.custom.splitRecords=[...records,r];save();refresh()};
  box.querySelectorAll('[data-remove-split]').forEach(b=>b.onclick=()=>{if(confirm('删除这笔分账记录？')){state.custom.splitRecords=records.filter((_,i)=>i!==Number(b.dataset.removeSplit));save();refresh()}});
 }
}
