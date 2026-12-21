import {localStore,validateImport,migrateState} from './storage.js';
import {navigation,pages,money,modal,toast} from './ui.js';
import {applyStayPlan} from './stay-plan.js';
import {renderStayGallery} from './stay-gallery.js';
import {renderMap} from './route-map.js';
import {renderItinerary,planDays} from './itinerary.js';
import {renderRestaurants} from './restaurants.js';
import {renderCars,renderBudget,expenseList} from './costs.js';
import {summarizeBudget,convertAmount} from './budget.js';
import {renderBookings,remaining,tokyoDate} from './booking.js';
import {renderHome,updateClock} from './magazine.js';
import {renderSettings,weather,loadWeather} from './tools.js';
import {renderFlights,tickFlight} from './flight-centre.js';
import {animatePage,registerOffline} from './photos.js';

const app=document.querySelector('#app');
const files=['trip-2027','restaurants','stays-2027','cars','expenses','stays'];
async function read(name){
  const response=await fetch('data/'+name+'.json?rev=2027-04',{cache:'no-store'});
  if(!response.ok)throw Error(name+' · '+response.status);
  return response.json();
}
const [trip,restaurants,stays,cars,expenses,oldStays]=await Promise.all(files.map(read)).catch(error=>{
  app.textContent='资料加载失败，请联网后刷新。'+error.message;
  throw error;
});
const defaultRates=trip.rates;
let state=localStore.load();
if(!state.confirmedRentalMigration&&!state.readOnly){
  try{localStorage.setItem("japan-six-before-confirmed-rental",JSON.stringify(state))}catch{}
  const old=[...state.custom.cars,...cars.filter(c=>c.id!=='car-travel-confirmed')];
  for(const car of old){
    if(car.selected||state.edits[car.id]?.selected){
      if(state.custom.cars.some(c=>c.id===car.id))car.selected=false;
      state.edits[car.id]={...state.edits[car.id],selected:false};
    }
  }
  state.confirmedRentalMigration=true;
  localStore.save(state);
}
if(!state.flightScheduleConfirmed&&!state.readOnly&&trip.flights?.outbound&&trip.flights?.return){
  if(state.flightTimes)state.previousFlightTimes={...state.flightTimes};
  state.flightTimes={arrival:trip.flights.outbound.arrival,departure:trip.flights.return.departure};
  state.flightScheduleConfirmed=true;
  localStore.save(state);
}
let activeDate=tokyoDate();
function save(){
  const ok=localStore.save(state);
  toast(ok?'已保存到本机':'保存失败，请先导出资料');
  return ok;
}
function rows(base,key){
  const list=[...base,...(state.custom[key]||[])].map(x=>({...x,...state.edits[x.id]})).filter(x=>!x._deleted);
  if(key==='stays')return applyStayPlan(list,stays);
  if(key==='cars'&&Array.isArray(state.settings.carOrder)){
    const order=new Map(state.settings.carOrder.map((id,i)=>[id,i]));
    list.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
  }
  return list;
}
function upsert(key,record){
  const list=state.custom[key]??=[];
  const index=list.findIndex(x=>x.id===record.id);
  const base={cars,expenses,todos:trip.appointments,stays,days:trip.days}[key]||[];
  if(base.some(x=>x.id===record.id))state.edits[record.id]={...state.edits[record.id],...record};
  else if(index<0)list.push(record);
  else {list[index]=record;delete state.edits[record.id]}
  save();render();
}
function restore(value){
  const check=validateImport(value);
  if(!check.ok)throw Error(check.message);
  if(!confirm(value.share?'合并分享版收藏和用餐计划，并采用分享的东京方案？':'导入会替换本机资料，并备份当前记录。旧版行程冲突将归档。继续？'))return;
  const next=migrateState(value);
  const union=(a=[],b=[])=>[...new Set([...a,...b])];
  const result=value.share?{...state,plan:next.plan,osakaPlan:next.osakaPlan??state.osakaPlan,fujiOrder:next.fujiOrder??state.fujiOrder,mealPicks:{...state.mealPicks,...next.mealPicks},favourites:union(state.favourites,next.favourites),activityFavorites:union(state.activityFavorites,next.activityFavorites),meals:{...state.meals}}:next;
  if(value.share)for(const [id,ids] of Object.entries(next.meals))result.meals[id]=union(result.meals[id],ids);
  localStorage.setItem('japan-six-before-import',JSON.stringify(state));
  if(!localStore.save(result))return;
  state=result;render();toast('导入成功');
}
const views={home:renderHome,itinerary:renderItinerary,stays:renderStayGallery,cars:renderCars,restaurants:renderRestaurants,budget:renderBudget,todo:renderBookings,flights:renderFlights,map:renderMap,settings:renderSettings};
function render(){
  const route=location.hash.slice(2).split('?')[0];
  const page=Object.hasOwn(pages,route)?route:'home';
  const settings={travellers:trip.travellers,startDate:trip.startDate,endDate:trip.endDate,currency:'MYR',...state.settings};
  const rates=trip.rates={...defaultRates,...settings.rates,MYR:1};
  const ctx={app,page,trip,state,settings,rates,save,restore,modal,money,weather,refresh:render,upsert,
    convert:(amount,from,to=settings.currency)=>convertAmount(amount,from,to,rates),
    reset:()=>{localStorage.setItem("japan-six-before-import",JSON.stringify(state));state=localStore.reset();render()},
    saveStatus:(id,patch)=>upsert('stays',{id,...patch}),
    days:planDays(rows(trip.days,'days'),state),todos:rows(trip.appointments,'todos'),
    stays:rows([...stays,...oldStays.map(x=>({...x,historical:true,selected:false,id:'history-'+x.id}))],'stays'),
    cars:rows(cars,'cars'),expenses:rows(expenses,'expenses'),restaurants};
  ctx.summary=summarizeBudget(expenseList(ctx),settings.currency,rates,settings.travellers);
  navigation(ctx);
  app.replaceChildren();
  views[page](ctx);
  loadWeather(ctx);
  animatePage();
}
window.addEventListener('hashchange',()=>{
  if(location.hash==='#app'){app.focus();return}
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  window.scrollTo(0,0);render();
});
setInterval(()=>{
  const today=tokyoDate();
  if(today!==activeDate){activeDate=today;render()}
  updateClock();
  tickFlight(trip);
  document.querySelectorAll('[data-until]').forEach(el=>el.textContent=remaining(el.dataset.until));
},1000);
render();
registerOffline();
