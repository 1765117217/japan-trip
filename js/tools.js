import {esc,daysInclusive,mapsSearchUrl} from './helpers.js';
import {readEditionBackup,downloadState,shareState} from './storage.js';
import {tokyoDate} from './booking.js';
const checklist=['护照','驾驶执照原件','国际驾驶许可（IDP）','向车行核实驾驶资格','Visit Japan Web','ETC 卡及设备','住宿确认资料','雪地胎与保险','签证（如适用）','机票','行李额度','租车文件','随身 Wi-Fi','充电器','门票','现金','银行卡'];
export function toolsMarkup({trip,state,rates}){
 const checked=state.custom.drivingChecklist||{};
 return `<section><h2>旅行工具</h2><div class="grid">
 <article class="panel"><h3>航班</h3><p>${esc(trip.flight.note)}</p><p>${esc(state.flightNote)}</p><p>实际抵达（JST）：${esc(state.flightTimes?.arrival||trip.flights?.outbound?.arrival||"待填写")} · 实际起飞（JST）：${esc(state.flightTimes?.departure||trip.flights?.return?.departure||"待填写")}</p><button id="editFlight">补充航班信息</button></article>
 <article class="panel"><h3>动漫圣地打卡</h3><a href="https://www.anitabi.cn/" target="_blank" rel="noopener">打开 Anitabi 动漫地图 ↗</a></article>
 </div><article class="panel"><h3>汇率计算器</h3><div class="fx">${['JPY','CNY','MYR'].map(c=>`<label>${c}<input data-fx="${c}" type="number" placeholder="输入金额" step="any" min="0" inputmode="decimal"></label>`).join('')}</div>
 <p class="muted">手动参考 · ${esc(rates.updated)}　<a href="#/settings">更新汇率</a></p></article>
 <details class="panel"><summary>行前清单 · <span id="progress"></span></summary><div class="checklist">${checklist.map((item,i)=>`<label><input type="checkbox" data-task="${i}" ${checked[i]?'checked':''}>${item}</label>`).join('')}</div></details>
 <details class="panel"><summary>紧急联系与就医</summary><div class="actions"><a href="tel:110">报警 110</a><a href="tel:119">救护与消防 119</a><a href="${mapsSearchUrl('近くの病院')}">附近医院 ↗</a><a href="https://www.japan.travel/en/plan/hotline/">日本政府观光局</a></div>
 <p>车行 · ${esc(state.contacts?.car||'待补充')}　保险 · ${esc(state.contacts?.insurance||'待补充')}</p><button id="contacts">填写本机联系方式</button></details></section>`;
}
export function wireTools({app,state,convert,save,refresh,modal,trip}){
 const inputs=app.querySelectorAll('[data-fx]');
 inputs.forEach(input=>input.oninput=()=>{
   for(const other of inputs)if(other!==input){
     const result=convert(input.value,input.dataset.fx,other.dataset.fx);
     other.value=result==null?'':result.toFixed(2);
   }
 });
 const tasks=app.querySelectorAll('[data-task]');
 const progress=()=>app.querySelector('#progress').textContent=[...tasks].filter(x=>x.checked).length+' / '+tasks.length;
 tasks.forEach(t=>t.onchange=()=>{(state.custom.drivingChecklist??={})[t.dataset.task]=t.checked;save();progress()});
 progress();
 app.querySelector('#contacts').onclick=()=>modal('本机联系方式',[{key:'car',label:'车行'},{key:'insurance',label:'保险'}],state.contacts||{},data=>{state.contacts=data;save();refresh()});
 app.querySelector('#editFlight').onclick=()=>modal('航班补充（日本当地时间）',[{key:'arrival',type:'time',label:'1月6日抵达成田时刻'},{key:'departure',type:'time',label:'1月19日关西机场起飞时刻'},{key:'note',type:'textarea',label:'返程航班号、航站楼和其他备注'}],{arrival:trip.flights?.outbound?.arrival,departure:trip.flights?.return?.departure,...state.flightTimes,note:state.flightNote},data=>{state.flightTimes={arrival:data.arrival,departure:data.departure};state.flightNote=data.note;save();refresh()});
}
export function renderSettings(ctx){
 const {app,state,settings:s,rates,save,refresh,reset,restore}=ctx;
 const backups=[state.winterBackup,readEditionBackup('japan-six-before-import'),readEditionBackup(),state.legacyBackup,readEditionBackup('japan-six-before-winter'),readEditionBackup('japan-six-before-confirmed-rental')];
 app.innerHTML=`<h1>旅行设置</h1><form class="panel" id="settingsForm">
 <div class="form-grid"><label>旅行人数<input name="travellers" required type="number" min="1" max="99" value="${+s.travellers}"></label>
 <label>首页背景<select name="bg"><option>富士山</option><option ${s.gradient?'selected':''}>深色渐变</option></select></label>
 <label>开始日期<input name="startDate" type="date" required value="${esc(s.startDate)}"></label>
 <label>结束日期<input name="endDate" type="date" required value="${esc(s.endDate)}"></label>
 ${['JPY','CNY'].map(k=>`<label>1 ${k} 折合 MYR<input name="${k}" type="number" step="any" min="0.00000001" required value="${+rates[k]}"></label>`).join('')}</div>
 <p>手动参考汇率 · ${esc(rates.updated)}。日期用于倒计时与餐饮预算，已排好的景点和房源日期独立保留。</p>
 <button class="button">保存设置</button></form>
 <section class="panel" id="data"><h2>数据管理</h2><p>修改只保存在当前浏览器。完整备份可能包含私人信息。分享版只含东京方案、收藏及用餐安排，导入后与本机收藏合并。</p>
 ${state.conflicts?.length?`<p>旧行程与新版冲突，已归档 ${esc(state.conflicts.join('、'))} 的编辑，可下载升级前资料。</p>`:''}
 <div class="actions"><button data-export>导出完整备份</button><button id="share">导出分享版</button><button id="import">导入 JSON</button><input type="file" hidden id="importFile" accept=".json"><button id="reset">恢复默认资料</button></div>
 ${backups.map((b,i)=>b?`<button data-old="${i}">下载${['升级前','导入前','改版前','历史','首次升级前','租车确认更新前'][i]}资料</button>`:'').join('')}
 <p>离线查看需首次联网加载。iPhone 可在 Safari 分享菜单中选择「添加到主屏幕」。</p></section>
 <details class="panel"><summary>历史资料与图片来源</summary><p>${esc(ctx.trip.historicalAppointments?.map(t=>t.item+' · '+t.status).join(' '))}</p><div id="sources"></div></details>`;
 const form=app.querySelector('form');
 form.onsubmit=e=>{
   e.preventDefault();const x=Object.fromEntries(new FormData(form));
   if(x.endDate<=x.startDate)return alert('结束日期应晚于开始日期。');
   const changed=+x.JPY!==+rates.JPY||+x.CNY!==+rates.CNY;
   state.settings={...state.settings,travellers:+x.travellers,startDate:x.startDate,endDate:x.endDate,gradient:x.bg==='深色渐变',
     rates:{...rates,JPY:+x.JPY,CNY:+x.CNY,updated:changed?new Date().toISOString():rates.updated}};
   if(x.startDate!==s.startDate||x.endDate!==s.endDate)state.settings.foodDays=daysInclusive(x.startDate,x.endDate);
   save();refresh();
 };
 app.querySelector('[data-export]').onclick=()=>downloadState(state);
 app.querySelector('#share').onclick=()=>downloadState(shareState(state));
 app.querySelectorAll('[data-old]').forEach(b=>b.onclick=()=>downloadState(backups[b.dataset.old]));
 app.querySelector('#reset').onclick=()=>{if(confirm('恢复默认资料会清除当前手册的本机编辑，确定继续？'))reset()};
 const file=app.querySelector('#importFile');
 app.querySelector('#import').onclick=()=>file.click();
 file.onchange=async()=>{
   if(!file.files[0])return;
   try{restore(JSON.parse(await file.files[0].text()))}catch(e){alert('导入失败 · '+e.message)}
   file.value='';
 };
 const sources=app.querySelector('#sources');
 fetch('images/sources.json').then(r=>r.json()).then(rows=>sources.innerHTML=rows.map(r=>`<p><a href="${esc(r.source)}">${esc(r.title)}</a> · ${esc(r.author)} · <a href="${esc(r.license)}">许可</a></p>`).join('')).catch(()=>sources.textContent='暂时无法加载');
 if(location.hash.includes('?data'))app.querySelector('#data').scrollIntoView();
}
export const weather=day=>`<span data-weather="${esc(day.id)}">天气 · 暂未开放预报</span>`;
const forecasts=new Map();
export function loadWeather({app,days}){
 app.querySelectorAll('[data-weather]').forEach(async el=>{
   const d=days.find(x=>x.id===el.dataset.weather);
   if(!d)return;
   const distance=daysInclusive(tokyoDate(),d.date)-1;
   if(distance<0){el.textContent='已过预报日期';return}
   if(distance>6)return;
   const point=d.activities?.find(p=>p.latitude&&p.longitude);
   if(!point)return;
   const query=new URLSearchParams({latitude:point.latitude,longitude:point.longitude,timezone:'Asia/Tokyo',start_date:d.date,end_date:d.date,daily:'temperature_2m_max,temperature_2m_min,rain_sum,snowfall_sum,precipitation_probability_max'});
   try{
     if(!forecasts.has(d.id))forecasts.set(d.id,fetch('https://api.open-meteo.com/v1/forecast?'+query).then(r=>r.json()));
     const {daily:v}=await forecasts.get(d.id);
     const val=(key,unit)=>v[key][0]==null?'暂无数据':v[key][0]+unit;
     el.innerHTML=`<a href="https://open-meteo.com/">Open-Meteo</a> · ${val('temperature_2m_min','°C')} 至 ${val('temperature_2m_max','°C')} · 降水概率 ${val('precipitation_probability_max','%')} · 雨 ${val('rain_sum','mm')} · 雪 ${val('snowfall_sum','cm')}`;
   }catch{forecasts.delete(d.id);el.textContent='暂时无法获取天气'}
 });
}
