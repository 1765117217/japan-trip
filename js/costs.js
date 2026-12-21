import {esc} from './helpers.js';
import {selectedCarBudget,selectedStayBudget,summarizeBudget} from './budget.js';
import {renderSplit} from './split.js';
export {renderCars} from './driving.js';

const statuses={paid:'已付款',confirmed:'已确认未付款',estimate:'预计费用',unknown:'待确认费用'};
const categories=['机票','住宿','租车','高速','燃油','停车','门票','餐饮','购物','其他'];
const driving=['租车','高速','燃油','停车'];
function mealSettings(ctx){
  const s=ctx.state.settings;
  return {
    foodDaily:s.foodDaily??ctx.expenses.find(x=>x.id==='food-default')?.amount??10000,
    foodDays:s.foodDays??ctx.days.length,
    foodArrival:s.foodArrival??1,
    foodDeparture:s.foodDeparture??1
  };
}
export function dailyFoodAmount(day,settings,base=10000){
  const override=settings.foodByDay?.[day.id];
  if(override!==undefined&&Number.isFinite(Number(override))&&Number(override)>=0)return Number(override);
  return Number(settings.foodDaily??base)*Number(day.id==='v2-d01'?settings.foodArrival??1:day.id==='v2-d14'?settings.foodDeparture??1:1);
}
export function expenseList(ctx){
  const {expenses,trip,cars,stays}=ctx;
  const {foodDaily,foodDays,foodArrival,foodDeparture}=mealSettings(ctx);
  const days=Math.max(0,foodDays-2)+Number(foodArrival)+Number(foodDeparture);
  const overrides=ctx.state.settings.foodByDay||{};
  const overrideDelta=ctx.days.reduce((sum,day)=>{
    if(overrides[day.id]===undefined)return sum;
    const baseline=dailyFoodAmount(day,{...ctx.state.settings,foodByDay:{}},foodDaily);
    return sum+dailyFoodAmount(day,ctx.state.settings,foodDaily)-baseline;
  },0);
  const rows=expenses.map(x=>x.id==='food-default'?{...x,amount:Object.keys(overrides).length?Math.max(0,foodDaily*days+overrideDelta):foodDaily,days:Object.keys(overrides).length?1:days,currency:'JPY',kind:'person'}:
    x.category==='油费'?{...x,category:'燃油'}:x);
  return selectedCarBudget(cars.find(c=>c.selected),selectedStayBudget(trip.staySegments,stays,rows));
}

export function renderBudget(ctx){
  const {app,settings,trip,state,save,refresh,money,modal,upsert,cars}=ctx;
  const {currency,travellers}=settings,rates=ctx.rates??trip.rates;
  const rows=expenseList(ctx),sum=items=>summarizeBudget(items,currency,rates,travellers);
  const summary=sum(rows),fmt=n=>money(n,currency);
  const {total,paid,perPerson,missing}=summary;
  const limit=Number(state.settings.totalBudgetMYR??60000);
  const convertedLimit=ctx.convert(limit,"MYR",currency);
  const percent=n=>total?(100*n/total).toFixed(1):'—';
  const bar=(name,amount,base=total)=>`<div class="cost-bar"><span>${esc(name)}</span><b>${fmt(amount)}${base===total&&total?' · '+percent(amount)+'%':''}</b>
    <meter min="0" max="${base||1}" value="${amount}" aria-label="${esc(name)}"></meter></div>`;
  const cats=[...new Set([...categories,...rows.map(r=>r.category)])];
  const categoryChart=cats.map(cat=>{
    const part=sum(rows.filter(r=>r.category===cat));
    return part.total?bar(cat,part.total):'';
  }).join('');
  const meal=mealSettings(ctx);
  const manual=cats.filter(c=>c!=='住宿'&&!(cars.some(c=>c.selected)&&driving.includes(c)));
  const mealLabels={foodDaily:'每日每人（JPY）',foodDays:'行程天数（含首尾）',foodArrival:'抵达日系数',foodDeparture:'返程日系数'};
  function detail(r,i){
    const group=sum([r]);
    const action=r.id==='food-default'?'<button class="linklike" data-food>调整餐饮</button>':
      r.id.startsWith('sync-stay-')?'<a href="#/stays">住宿同步</a>':
      r.id.startsWith('sync-')?'<a href="#/cars">租车同步</a>':
      `<button class="linklike" data-edit-expense="${i}">编辑</button> ${state.custom.expenses.some(x=>x.id===r.id)?`<button class="linklike" data-delete-expense="${i}">删除</button>`:''}`;
    return `<div class="cost-row"><div><small>${esc(r.category)} · ${group.missing?'待确认费用':esc(statuses[r.status]||statuses.unknown)}</small>
      <br><b>${esc(r.label)}</b><br>${r.amount==null||r.amount===''?'金额待填':money(r.amount,r.currency)}
      ${r.kind==='person'?' × '+travellers+' 人':''}${Number(r.days)!==1&&r.days!=null?' × '+Number(Number(r.days).toFixed(3))+' 天':''}
      ${r.note&&r.id!=='food-default'?`<br><small>${esc(r.note)}</small>`:''}</div>
      <div><strong>${group.missing?'待确认':fmt(group.total)}</strong><br>${action}</div></div>`;
  }
  app.innerHTML=`<div class="costs">
    <div class="section-head"><h2>旅行预算 · ${esc(travellers)} 人</h2><button class="button" id="new-expense">新增费用</button></div>
    <p>${missing?'<b>'+missing+' 项缺少金额或汇率</b>，以下仅为已知小计。':'已填写全部金额，待确认项目仍可能变化。'} 住宿与选定车辆自动同步，门票金额需手动录入。</p>
    <form id="groupBudget" class="panel"><label>全团预算上限（MYR） <input name="limit" type="number" min="0" step="any" value="${esc(limit)}" required></label><button>更新预算</button><p>上限 ${fmt(convertedLimit)} · ${missing?"仍有待填项目，最终结余待确认":(total>convertedLimit?"超出预算 "+fmt(total-convertedLimit):"预计剩余 "+fmt(convertedLimit-total))}</p></form>
    <div class="cost-grid">
      <article class="panel"><small>全团已知小计</small><strong class="cost-value">${fmt(total)}</strong></article>
      <article class="panel"><small>人均已知费用</small><strong class="cost-value">${fmt(perPerson)}</strong></article>
      <article class="panel"><small>已付款比例</small><strong class="cost-value">${total?percent(paid)+'%':'—'}</strong></article>
    </div>
    <div class="cost-grid">
      <article class="panel"><h3>分类占比</h3>${categoryChart||'暂无已知费用'}</article>
      <article class="panel"><h3>预计与实际 · 全团</h3>${Object.entries(statuses).map(([key,label])=>bar(label,sum(rows.filter(r=>r.status===key)).total)).join('')}
      <h3>人均费用</h3>${bar('已付款',paid/travellers,perPerson)}${bar('其余已知费用',(total-paid)/travellers,perPerson)}
      <small>仅统计有金额的预算项目，AA 分账单独计算。</small></article>
    </div>
    <section class="panel"><h3>餐饮预算</h3><p>首尾两日可分别调整。1 为全天，0.5 为半天，0 为跳过。收藏餐厅不会增加预算。</p>
      <form id="foodForm" class="cost-grid">${Object.entries(mealLabels).map(([key,label])=>`<label>${label}<input type="number" name="${key}" min="${key==='foodDays'?2:0}" step="${key==='foodDays'?1:'any'}" value="${esc(meal[key])}" required></label>`).join('')}
      <button class="button">更新餐饮预算</button></form>
    </section>
    <section class="panel"><h3>逐日餐饮预算模拟器</h3><p>按天覆盖每人预算；空白沿用全局及首尾日系数。选择餐厅不会自动增加总额。</p>
      <form id="dailyFood"><div class="cost-grid">${ctx.days.map(day=>`<label>${esc(day.date.slice(5)+' · '+day.city)}（JPY／人）
      <input name="${esc(day.id)}" type="number" min="0" step="any" placeholder="${dailyFoodAmount(day,{...state.settings,foodByDay:{}},meal.foodDaily)}" value="${esc(state.settings.foodByDay?.[day.id]??'')}"></label>`).join('')}</div>
      <button class="button">保存每日预算</button></form>
      <p class="muted">全程餐饮预算以费用明细为准。</p></section>
    <section class="panel"><h3>费用明细</h3>${rows.map(detail).join('')}</section>
    <section class="panel" id="aa"></section>
  </div>`;
  app.querySelector('#groupBudget').onsubmit=e=>{e.preventDefault();state.settings.totalBudgetMYR=Number(new FormData(e.target).get('limit'));save();refresh()};
  app.querySelector('#dailyFood').onsubmit=e=>{
    e.preventDefault();
    state.settings.foodByDay=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v!=='').map(([key,v])=>[key,Number(v)]));
    save();refresh();
  };
  const form=app.querySelector('#foodForm');
  form.onsubmit=e=>{
    e.preventDefault();
    for(const [key,value] of new FormData(form))state.settings[key]=Number(value);
    save();refresh();
  };
  app.querySelector('[data-food]')?.addEventListener('click',()=>form.elements.foodDaily.focus());
  function edit(r){
    const fields=[
      {key:'category',label:'分类',options:manual},
      {key:'label',label:'项目',required:true},{key:'amount',label:'原始金额',type:'number'},
      {key:'currency',label:'币种',options:['MYR','JPY','CNY']},
      {key:'kind',label:'计价',options:['person','group']},
      {key:'status',label:'状态',options:Object.keys(statuses)},
      {key:'days',label:'计费天数（一次性填 1）',type:'number'},
      {key:'note',label:'说明',type:'textarea',full:true}
    ];
    modal('费用项目',fields,{days:1,...r},x=>{
      x.amount=x.amount===''?null:Number(x.amount);x.days=Number(x.days)||1;
      if(x.amount==null)x.status='unknown';
      if(!x.label.trim()){alert('请填写项目名称');return edit(x)}
      upsert('expenses',x);
    });
  }
  app.querySelector('#new-expense').onclick=()=>edit({id:'expense-'+Date.now(),category:'其他',label:'',currency,kind:'group',status:'estimate'});
  app.querySelectorAll('[data-edit-expense]').forEach(b=>b.onclick=()=>edit(rows[Number(b.dataset.editExpense)]));
  app.querySelectorAll('[data-delete-expense]').forEach(b=>b.onclick=()=>{
    if(confirm('删除这项费用？'))upsert('expenses',{...rows[Number(b.dataset.deleteExpense)],_deleted:true});
  });
  renderSplit(ctx,app.querySelector('#aa'));
}

