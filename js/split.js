export function settlement(records, members, rates) {
  const names=members.map(n=>n.trim()).filter(Boolean);
  if(!names.length||new Set(names).size!==names.length) throw Error('成员名称不能为空或重复');
  const balances=Object.fromEntries(names.map(n=>[n,0]));
  for(const r of records){
    if(!names.includes(r.payer)||!rates[r.currency]||!Number.isFinite(Number(r.amount))||Number(r.amount)<=0) throw Error('请检查付款人、币种和金额');
    const cents=Math.round(Number(r.amount)*rates[r.currency]*100);
    let shares;
    if(r.shares){shares=Object.fromEntries(names.map(n=>[n,Math.round(Number(r.shares[n]||0)*rates[r.currency]*100)]));if(Object.values(shares).some(x=>x<0)||Math.abs(Object.values(shares).reduce((a,b)=>a+b,0)-cents)>1) throw Error('自定义分摊总额必须等于付款金额');shares[r.payer]+=cents-Object.values(shares).reduce((a,b)=>a+b,0)}
    else {const each=Math.floor(cents/names.length),remainder=cents-each*names.length;shares=Object.fromEntries(names.map((n,i)=>[n,each+(i<remainder?1:0)]))}
    balances[r.payer]+=cents;for(const n of names)balances[n]-=shares[n];
  }
  const debtors=names.filter(n=>balances[n]<0).map(n=>({name:n,cents:-balances[n]})),creditors=names.filter(n=>balances[n]>0).map(n=>({name:n,cents:balances[n]})),transfers=[];
  for(const d of debtors)for(const c of creditors){const v=Math.min(d.cents,c.cents);if(v>0){transfers.push({from:d.name,to:c.name,amount:v/100});d.cents-=v;c.cents-=v}}
  return {balances:Object.fromEntries(names.map(n=>[n,balances[n]/100])),transfers};
}
