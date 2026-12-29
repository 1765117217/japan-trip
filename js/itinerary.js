import {esc,mapsSearchUrl} from './helpers.js';
import {dayUrl,external,renderMap} from './route-map.js';
import {flightDayMarkup} from './flight-centre.js';
import {dailyFoodAmount} from './costs.js';

const periods={morning:'早上',afternoon:'下午',evening:'晚上'};
const editFields={title:'当日主题',...periods,drive:'自驾提示',parking:'停车',backup:'备选方案'};
const editKey=(day,state)=>day.id+(day.planA&&state.plan!=='B'?'-A':day.planKobe&&state.osakaPlan==='kobe'?'-kobe':'');
const kinds={fixed:'固定预约',must:'必去景点',recommended:'推荐景点',optional:'可选活动',buffer:'交通与休整'};
export function planDays(days,state={}){
  return days.map(day=>{
    const plan=day.planA&&state.plan!=='B'?day.planA:day.planKobe&&state.osakaPlan==='kobe'?day.planKobe:null;
    const result={...day,...plan,...state.dayEdits?.[editKey(day,state)]};
    result.activities=(result.activities||[]).map(a=>({...a,completed:!!a.completed||!!state.completedActivities?.includes(a.id)}));
    if(day.weatherMode&&state.fujiOrder==='pagoda'){
      const rows=result.timeline||[];
      const first=rows.find(x=>x.text.includes('大石公园')),later=rows.find(x=>x.text.includes('忠灵塔'));
      if(first&&later)result.timeline=rows.map(row=>row===first?{...first,text:later.text}:row===later?{...later,text:first.text}:row===rows.find(x=>x.text.includes('前往富士吉田'))?{...row,text:'前往午餐区与河口湖北岸，停车缓冲'}:row);
      result.activities=[...result.activities].sort((a,b)=>Number(b.id==='spot-8-2')-Number(a.id==='spot-8-2')).map(a=>a.id==='spot-8-2'?{...a,period:'morning',description:'上午优先新仓山浅间公园，按能见度调整。'}:a.id==='spot-8-1'?{...a,period:'afternoon',description:'下午前往河口湖北岸、大石公园。'}:a);
      if(day.reverseLinks)result.routeLinks=day.reverseLinks;
      result.timeline=result.timeline.map(row=>row.time==='10:00–11:00'?{...row,text:'下山、取车，顺路可看本町通'}:row.time==='15:00–16:00'?{...row,text:'湖边散步、咖啡休息，不折返富士吉田'}:row);
      result.morning='先看新仓山浅间公园、忠灵塔；以能见度决定。';
      result.afternoon='转往河口湖北岸和大石公园，其他景点按时间取舍。';
    }
    return result;
  });
}
function stop(a,{state,todos,money}){
  const booking=todos.find(x=>x.id===a.appointmentId);
  const status=booking?.status||a.bookingStatus;
  const fav=state.activityFavorites?.includes(a.id);
  return `<details class="trip-stop">
    <summary><span class="priority priority-${esc(a.priority||"recommended")}">${kinds[a.priority]||kinds.recommended}</span> ${esc(a.name)} ${a.startTime?'· 建议 '+esc(a.startTime):''}
      ${status?'<b>'+esc(status)+'</b>':''}<span data-check>${a.completed?'已完成':'查看详情'}</span></summary>
    <div lang="ja">${esc(a.nameJP)}</div>
    <p>${esc(a.description)} ${a.optional?'（可选）':''}</p>
    <p>${a.duration?'建议停留 '+esc(a.duration)+' 分钟':'停留时间待定'} · 门票 ${a.ticketPrice==null?'待核实':money(a.ticketPrice,a.currency)}</p>
    ${a.notes?'<p>'+esc(a.notes)+'</p>':''}
    <div class="trip-actions">${external(a.googleMapsUrl,'Google Maps')}
      ${external(a.officialWebsite,'官方网站')||'<span>官网待核实</span>'}
      ${external(mapsSearchUrl(a.nameJP+' 周辺 レストラン'),'附近餐厅')}
      ${external(mapsSearchUrl(a.nameJP+' 周辺 駐車場'),'附近停车场')}
      <button data-activity="${esc(a.id)}" data-set="activityFavorites" aria-pressed="${!!fav}">${fav?'取消收藏':'添加到收藏'}</button>
      <button data-activity="${esc(a.id)}" data-set="completedActivities" aria-pressed="${a.completed}">${a.completed?'撤销完成':'标记已完成'}</button>
    </div></details>`;
}
function mealOptions(day,ctx){
  const {restaurants,state,money,save}=ctx;
  const labels={breakfast:'早餐',lunch:'午餐',dinner:'晚餐'};
  return Object.entries(labels).map(([meal,label])=>{
    const choices=(day.mealSuggestions?.[meal]||[]).map(id=>restaurants.find(r=>r.id===id)).filter(Boolean);
    const active=state.mealPicks?.[editKey(day,state)]?.[meal]||'';
    return `<details class="meal-options" ${active?'open':''}><summary>${label} · ${choices.length} 家备选</summary>
      ${choices.map((r,i)=>{
        const range=r[meal];
        const price=range?range.map(n=>n==null?'':money(n,r.currency||'JPY')).join('–').replace(/^–/,'≤'):'待报价';
        return `<div class="meal-option"><div><strong>${i===0?'★ ':''}${esc(r.zh||r.name)}</strong><br><small>${esc(r.name)} · ${esc(r.dishes)} · ${esc(price)}</small><br>${external(r.maps,'地图')} ${external(r.source,'来源')}</div><button data-choice="${esc(r.id)}" data-meal="${meal}" aria-pressed="${active===r.id}">${active===r.id?'已选':'选这家'}</button></div>`;
      }).join('')}</details>`;
  }).join('');
}
function flightAdvice(day,state,trip){
  const times={arrival:trip.flights?.outbound?.arrival,departure:trip.flights?.return?.departure,...state.flightTimes};
  const minutes=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
  const format=n=>String(Math.floor((n+1440)%1440/60)).padStart(2,'0')+':'+String((n+1440)%60).padStart(2,'0');
  if(day.id==='v2-d01'){
    if(!times.arrival)return '实际抵达时间待填写；10:30 取车，11:30 延误保留截止。';
    const arrival=minutes(times.arrival),end=arrival+120;
    return `实际抵达 ${esc(times.arrival)}，按通关和取车预留1–2小时，预计 ${format(arrival+60)}–${format(end)} 完成取车相关手续。${end>690?'存在超过11:30保留时间的风险，请提前联系车行。':end>630?'可能迟于10:30，请提前联系车行。':'继续预留接驳和实际排队时间。'}`;
  }
  if(day.id==='v2-d14'){
    if(!times.departure)return '实际起飞时间待填写；10:30门店还车。';
    const departure=minutes(times.departure),airport=departure-180;
    return `实际起飞 ${esc(times.departure)}，建议航班前3小时到航站楼（${format(airport)}${airport<0?'，前一天':''}）。${airport<690?'10:30还车及接驳可能来不及，需提前联系门店重新安排。':'请额外留出验车、接驳、停车及交通时间。'}`;
  }
  return '';
}
function side(day,ctx){
  const {stays,settings,state,todos,money,convert,restaurants}=ctx;
  const stay=stays.find(s=>s.segmentId===day.staySegment&&s.selected);
  const food=dailyFoodAmount(day,settings)*settings.travellers;
  const meals=(state.meals?.[day.id]||[]).map(id=>restaurants.find(r=>r.id===id)).filter(Boolean);
  const appts=todos.filter(x=>x.related===day.id);
  const car=ctx.cars?.find(c=>c.selected);
  const branch=day.id==='v2-d01'?car?.pickup:day.id==='v2-d14'?car?.dropoff:null;
  return `<aside>
    ${flightDayMarkup(ctx.trip,day)}<section><h3>当日预约</h3>${flightAdvice(day,state,ctx.trip)?`<p class="notice">${flightAdvice(day,state,ctx.trip)} <a href="#/home">补充真实航班时刻</a></p>`:""}
      ${appts.map(a=>`<p>${esc(a.item)} · <b>${esc(a.status)}</b>
      ${a.suggestedTime?'<br>建议 '+esc(a.suggestedTime)+' JST':''}
      ${a.datetime?'<br>预约记录 '+esc(a.datetime.replace('T',' '))+' JST':''}</p>`).join('')||'<p>暂无关联记录</p>'}
      <a href="#/todo">管理预约 →</a></section>
    <section><h3>三餐备选 · 人均参考价</h3>${mealOptions(day,ctx)}<p>早出发可提前买早餐；餐厅营业、排队及六人座位以当天为准。</p><h4>另外加入的餐厅</h4>
      ${meals.map(r=>`<div>${external(r.maps,r.zh||r.name)||esc(r.name)} <button data-remove-meal="${esc(r.id)}">移除</button></div>`).join('')}
      <a href="#/restaurants?city=${encodeURIComponent(day.city)}&day=${encodeURIComponent(day.id)}">选择${esc(day.city)}餐厅 →</a>
      <p>预计全团餐费 ${money(convert(food,'JPY'),settings.currency)}${settings.currency==='JPY'?'':' · '+money(food,'JPY')}<br>全天总费用待核实</p></section>
    <section><h3>自驾与住宿</h3><p>${esc(day.drive)} 预计车程${day.driveMinutes?' '+esc(day.driveMinutes)+' 分钟':'待导航确认'}。</p>
      ${branch?external(mapsSearchUrl(branch),'租车门店 · '+branch):''}
      <p>停车 · ${esc(day.parking)}</p>
      ${day.staySegment?`<a href="#/stays?stay=${encodeURIComponent(stay?.id||"")}">${esc(stay?.name||'选择住宿')} →</a><p>${esc(stay?.parking||'住宿停车待核实')}</p>`:'返程日 · 无住宿'}
      <a href="#/cars">自驾工具 →</a></section>
    <section><h3>备选方案</h3><p>${esc(day.backup)}</p></section>
  </aside>`;
}
export function renderItinerary(ctx){
  const {app,days,state,save,refresh}=ctx;
  const query=new URLSearchParams(location.hash.split('?')[1]);
  const cities=[...new Set(days.map(d=>d.city))];
  const city=cities.includes(query.get('city'))?query.get('city'):'';
  const filtered=days.filter(d=>!city||d.city===city);
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});
  const day=filtered.find(d=>d.id===query.get('day'))||filtered.find(d=>d.date===today)||filtered[0];
  const index=filtered.indexOf(day),overview=query.has('all');
  const link=d=>dayUrl(d)+(city?'&city='+encodeURIComponent(city):'');
  const number=d=>'D'+String(days.indexOf(d)+1).padStart(2,'0');
  const adjacent=(d,label)=>d?`<a href="${link(d)}">${label}</a>`:`<span aria-disabled="true">${label}</span>`;
  app.innerHTML=`<div class="trip-plan">
    <div class="trip-switch"><h1>旅游计划</h1><a href="${overview?link(day):link(day)+'&all=1'}">${overview?'单日详情':'全部行程概览'}</a></div>
    <div class="trip-scroll trip-cities">${['',...cities].map(c=>`<a aria-current="${city===c}" href="#/itinerary?city=${encodeURIComponent(c)}${overview?'&all=1':''}">${esc(c||'全部城市')}</a>`).join('')}</div>
    <div class="trip-scroll trip-dates">${filtered.map(d=>`<a href="${link(d)}" aria-current="${d===day}"><small>${number(d)} · ${d.date===today?'今天':esc(d.weekday)}</small>${esc(d.date.slice(5).replace('-','.'))}</a>`).join('')}</div>
    ${overview?`<div class="trip-grid">${filtered.map(d=>`<a href="${link(d)}"><img src="images/${esc(d.photoKey)}-768.webp" loading="lazy" alt=""><small>${number(d)} · ${esc(d.date)} · ${esc(d.city)}</small><strong>${esc(d.title)}</strong></a>`).join('')}</div>`:
    `<div class="trip-switch">${adjacent(filtered[index-1],'← 上一天')}<strong>${esc(day.city)}</strong>${adjacent(filtered[index+1],'下一天 →')}</div>
    <div class="trip-cover"><img src="images/${esc(day.photoKey)}-768.webp" alt="旅行氛围图">
      <div>${number(day)}　${esc(day.date)} · ${esc(day.weekday)}<h2>${esc(day.title)}</h2>${ctx.weather(day)}</div></div>
    ${day.planKobe?`<div class="trip-options"><button data-osaka="osaka" aria-pressed="${state.osakaPlan!=='kobe'}">大阪市区</button><button data-osaka="kobe" aria-pressed="${state.osakaPlan==='kobe'}">神户一日游</button></div>`:''}
    ${day.weatherMode?`<div class="trip-options"><button data-fuji="lake" aria-pressed="${state.fujiOrder!=='pagoda'}">湖边优先</button><button data-fuji="pagoda" aria-pressed="${state.fujiOrder==='pagoda'}">忠灵塔优先</button></div><p>依出发当天云量及能见度手动调整。</p>`:''}
    <nav class="day-tools" aria-label="当天导航"><a href="#/map?day=${encodeURIComponent(day.id)}">当日地图 →</a>${(day.routeLinks||[]).map(r=>external(r.url,r.label+' ↗')).join('')}<a href="#/restaurants">找餐厅 →</a></nav>
    <div class="trip-columns"><div>
      <div class="trip-switch"><h3>当天时间表</h3><button data-revise>编辑当天</button></div>
      <p class="muted">日本时间 JST · MYT 表示马来西亚时间</p><div class="hour-timeline">${(day.timeline||[]).map(row=>`<div><time>${esc(row.time)}</time><span class="priority priority-${esc(row.kind)}">${kinds[row.kind]||'建议'}</span><p>${esc(row.text)}</p></div>`).join('')}</div>
      <p class="muted">固定预约以确认单为准，其余为规划窗口。交通、排队、停车按实际情况调整。</p>
      ${Object.entries(periods).map(([k,label])=>`<section class="trip-period"><strong>${label}</strong><p>${esc(day[k])}</p>
      ${day.activities.filter(a=>a.period===k).map(a=>stop(a,ctx)).join('')}</section>`).join('')}
      <details class="trip-inline" ${matchMedia('(min-width:900px)').matches?'open':''}><summary>当日路线地图</summary>
      <a href="#/map?day=${encodeURIComponent(day.id)}">查看大图与补充地点 →</a><div data-map></div></details>
    <div class="trip-switch">${adjacent(filtered[index-1],"← 上一天")}<a href="#/itinerary?all=1">14 天总览</a>${adjacent(filtered[index+1],"下一天 →")}</div></div>${side(day,ctx)}</div>`}
  </div>`;
  for(const active of app.querySelectorAll('.trip-scroll [aria-current=true]')){
    const box=active.parentElement;
    box.scrollLeft=active.offsetLeft-(box.clientWidth-active.offsetWidth)/2;
  }
  if(overview)return;
  app.querySelector('[data-revise]').onclick=()=>ctx.modal('编辑 '+day.date,Object.entries(editFields).map(([key,label])=>({key,label,type:key==='title'?'text':'textarea',full:true})),day,values=>{
    state.dayEdits??={};
    state.dayEdits[editKey(day,state)]=Object.fromEntries(Object.keys(editFields).map(k=>[k,values[k]]));
    save();refresh();
  });
  app.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>{state.plan=b.dataset.plan;save();refresh()});
  app.querySelectorAll('[data-osaka]').forEach(b=>b.onclick=()=>{state.osakaPlan=b.dataset.osaka;save();refresh()});
  app.querySelectorAll('[data-fuji]').forEach(b=>b.onclick=()=>{state.fujiOrder=b.dataset.fuji;save();refresh()});
  app.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{
    const picks=(state.mealPicks??={})[editKey(day,state)]??={};
    if(picks[b.dataset.meal]===b.dataset.choice)delete picks[b.dataset.meal];else picks[b.dataset.meal]=b.dataset.choice;
    save();refresh();
  });
  app.querySelectorAll('[data-remove-meal]').forEach(b=>b.onclick=()=>{state.meals[day.id]=state.meals[day.id].filter(id=>id!==b.dataset.removeMeal);save();refresh()});
  app.querySelectorAll('[data-activity]').forEach(b=>b.onclick=()=>{
    const {activity,set}=b.dataset,ids=new Set(state[set]||[]),on=!ids.has(activity);
    if(on)ids.add(activity);else ids.delete(activity);
    state[set]=[...ids];save();b.setAttribute('aria-pressed',String(on));
    if(set==='completedActivities'){
      b.textContent=on?'撤销完成':'标记已完成';
      b.closest('details').querySelector('[data-check]').textContent=on?'已完成':'查看详情';
    }else b.textContent=on?'取消收藏':'添加到收藏';
  });
  renderMap({...ctx,app:app.querySelector('[data-map]'),embedded:day});
}
