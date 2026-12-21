import {convertAmount} from './budget.js';
import {esc} from './helpers.js';

const entries=(names,fn)=>Object.fromEntries(names.map(n=>[n,fn(n)]));
const cents=n=>Math.round(Number(n)*100);
export function settlement(records,members,rates,groups={}){
  const names=members.map(n=>n.trim());
  if(!names.length||names.includes('')||new Set(names).size!==names.length)throw Error('成员昵称不能为空或重复');
  const paid=entries(names,()=>0), due=entries(names,()=>0);
  for(const r of records){
    const amount=convertAmount(r.amount,r.currency,'MYR',rates);
    if(!names.includes(r.payer)||!['JPY','CNY','MYR'].includes(r.currency)||!(amount>0)||!Number.isSafeInteger(cents(amount)))throw Error('请检查付款人、币种和金额');
    const participants=r.participants??names;
    if(!participants.length||new Set(participants).size!==participants.length||participants.some(n=>!names.includes(n)))throw Error('请勾选参与分摊的成员');
    const weights=participants.map(n=>r.shares?cents(Object.hasOwn(r.shares,n)?r.shares[n]:0):1);
    const total=weights.reduce((a,b)=>a+b,0);
    if(!(total>0)||weights.some(x=>x<0)||r.shares&&total!==cents(r.amount))throw Error('自定义分摊总额必须等于付款金额');
    // Round once after conversion. Allocate remaining cents by largest fractional part.
    const shares=weights.map((w,i)=>({name:participants[i],raw:cents(amount)*w/total}));
    let remainder=cents(amount)-shares.reduce((sum,x)=>sum+Math.floor(x.raw),0);
    shares.sort((a,b)=>b.raw%1-a.raw%1);
    for(const x of shares)due[x.name]+=Math.floor(x.raw)+(remainder-- > 0 ? 1 : 0);
    paid[r.payer]+=cents(amount);
  }
  const balances=entries(names,n=>(paid[n]-due[n])/100);
  const units=new Map();
  for(const n of names){
    const key=Object.hasOwn(groups,n)&&groups[n]?'group:'+groups[n]:'person:'+n;
    if(!units.has(key))units.set(key,{members:[],net:0});
    const unit=units.get(key);
    unit.members.push(n);unit.net+=paid[n]-due[n];
    if(unit.members.length>2)throw Error('每组最多两名成员');
  }
  const accounts=[...units.values()].map(u=>({name:u.members.join(' ＋ '),net:u.net}));
  const debtors=accounts.filter(a=>a.net<0),creditors=accounts.filter(a=>a.net>0),transfers=[];
  while(debtors.length&&creditors.length){
    const d=debtors.sort((a,b)=>a.net-b.net)[0];
    const c=creditors.find(a=>a.net===-d.net)||creditors.sort((a,b)=>b.net-a.net)[0];
    const v=Math.min(-d.net,c.net);
    transfers.push({from:d.name,to:c.name,amount:v/100});d.net+=v;c.net-=v;
    if(!d.net)debtors.shift();
    if(!c.net)creditors.splice(creditors.indexOf(c),1);
  }
  return {balances,transfers,paid:entries(names,n=>paid[n]/100),due:entries(names,n=>due[n]/100)};
}

export function splitCSV(records,names,result,groups={}){
  const lines=[['项目','付款人','原币','金额','参与成员','自定义分摊（原币）'],
    ...records.map(r=>[r.label,r.payer,r.currency,r.amount,(r.participants??names).join('、'),r.shares?JSON.stringify(r.shares):'']),
    [],['成员','合并组','垫付 RM','分摊 RM','净应收 RM（负数为应付）'],
    ...names.map(n=>[n,Object.hasOwn(groups,n)?groups[n]:'',result.paid[n],result.due[n],result.balances[n]]),
    [],['转出','收款','金额 RM'],...result.transfers.map(t=>[t.from,t.to,t.amount])];
  return '\ufeff'+lines.map(row=>row.map(v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

export function renderSplit(ctx,container){
  const {state,settings,save,refresh,money}=ctx, rates=ctx.rates??ctx.trip.rates;
  const custom=state.custom, names=custom.splitMembers??Array.from({length:settings.travellers||6},(_,i)=>'成员'+(i+1));
  const groups=custom.splitGroups??{},records=custom.splitRecords??[];
  const rm=n=>money(n,'MYR');
  let out,error;
  try{out=settlement(records,names,rates,groups)}catch(e){error=esc(e.message)}
  container.innerHTML=`<h2>AA 分账 · ${names.length} 人</h2>
  <p>按当前汇率折算为 RM。实付记录仅用于分账，不会重复加入预算。</p>
  <details><summary>修改昵称与情侣合并结算</summary>
    <form id="members-form" class="cost-grid">${names.map((n,i)=>`<div><label>成员 ${i+1}<input name="name" value="${esc(n)}" required maxlength="36"></label>
    <label>结算方式<select name="group">${['','A','B','C'].map(g=>`<option value="${g}" ${groups[n]===g?'selected':''}>${g?'情侣 '+g:'独立结算'}</option>`).join('')}</select></label></div>`).join('')}
    <button class="button">保存成员</button></form></details>
  <form id="split-form" class="cost-grid">
    <label>项目<input name="label" required></label>
    <label>付款人<select name="payer">${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select></label>
    <label>实际支付金额<input name="amount" type="number" min="0.01" step="0.01" required></label>
    <label>原币<select name="currency"><option>MYR</option><option>JPY</option><option>CNY</option></select></label>
    <fieldset class="cost-full"><legend>参与分摊</legend>${names.map(n=>`<label><input type="checkbox" name="participant" value="${esc(n)}" checked> ${esc(n)}</label>`).join('')}</fieldset>
    <label class="cost-full">自定义金额（可选，按成员排列顺序填写原币金额，用逗号分隔）<input name="shares" placeholder="留空均摊"></label>
    <button class="button">添加付款记录</button>
  </form>
  <h3>付款记录</h3>${records.map((r,i)=>`<p>${esc(r.label)} · ${esc(r.payer)} 支付 ${money(r.amount,r.currency)} · ${esc((r.participants??names).join('、'))} 分摊 <button data-remove-split="${i}" class="linklike">删除</button></p>`).join('')||'尚无付款记录'}
  <h3>个人明细</h3>${out?`<div class="cost-grid">${names.map(n=>`<div><b>${esc(n)} · ${out.balances[n]>=0?'应收':'应付'} ${rm(Math.abs(out.balances[n]))}</b><br>垫付 ${rm(out.paid[n])} · 分摊 ${rm(out.due[n])}</div>`).join('')}</div>
  <h3>合并后的转账方案</h3>${out.transfers.map(t=>`<p>${esc(t.from)} → ${esc(t.to)}　<b>${rm(t.amount)}</b></p>`).join('')||'<p>无需转账</p>'}
  <button class="button" id="split-csv">导出分账 CSV</button>`:error}`;
  function commit(changes){Object.assign(custom,changes);save();refresh()}
  container.querySelector('#members-form').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target), next=f.getAll('name').map(n=>n.trim()), pair=f.getAll('group');
    const rename=n=>next[names.indexOf(n)];
    const updated=records.map(r=>({...r,payer:rename(r.payer),participants:r.participants?.map(rename),shares:r.shares&&Object.fromEntries(Object.entries(r.shares).map(([n,v])=>[rename(n),v]))}));
    const nextGroups=Object.fromEntries(next.map((n,i)=>[n,pair[i]]));
    try{settlement(updated,next,rates,nextGroups)}catch(err){return alert(err.message)}
    commit({splitMembers:next,splitGroups:nextGroups,splitRecords:updated});
  };
  container.querySelector('#split-form').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target),participants=f.getAll('participant');
    const record={label:f.get('label').trim(),amount:Number(f.get('amount')),currency:f.get('currency'),payer:f.get('payer'),participants};
    if(f.get('shares').trim()){
      const values=f.get('shares').split(/[,，]/).map(Number);
      if(values.length!==participants.length)return alert('请为每位参与成员填写金额');
      record.shares=Object.fromEntries(participants.map((n,i)=>[n,values[i]]));
    }
    const updated=[...records,record];
    try{settlement(updated,names,rates,groups)}catch(err){return alert(err.message)}
    commit({splitRecords:updated});
  };
  container.querySelectorAll('[data-remove-split]').forEach(b=>b.onclick=()=>{
    if(confirm('删除这笔分账记录？'))commit({splitRecords:records.filter((_,i)=>i!==Number(b.dataset.removeSplit))});
  });
  container.querySelector('#split-csv')?.addEventListener('click',()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([splitCSV(records,names,out,groups)],{type:'text/csv;charset=utf-8'}));
    a.download='japan-aa.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
}

