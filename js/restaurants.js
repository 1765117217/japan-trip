import {esc, mapsSearchUrl} from './helpers.js';

const option=(v,text=v)=>`<option value="${esc(v)}">${esc(text)}</option>`;
const choices=(rows,key)=>[...new Set(rows.map(r=>r[key]))].map(x=>option(x)).join('');
const link=(url,text)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
const labels={breakfast:'早餐',lunch:'午餐',dinner:'晚餐'};

export function renderRestaurants({app,state,restaurants,days,save,convert}){
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const city=params.get('city')||'';
  const day=params.get('day')?.replace(/-d(\d)$/,'-d0$1');
  state.meals??={};
  app.innerHTML=`<section class="food">
    <div class="food-banner"><img src="images/restaurant-768.webp" alt="日本餐饮街巷氛围照片"><h1>今天吃什么？</h1></div>
    <form class="panel">
      <div class="food-fields">
        <input name="search" type="search" placeholder="搜店名、菜名或商圈" aria-label="搜店名、菜名或商圈">
        <select aria-label="城市" name="city">${option('','全部城市')}${choices(restaurants,'city')}</select>
        <select aria-label="商圈" name="area"></select>
        <select aria-label="料理类型" name="cuisine">${option('','全部料理')}${choices(restaurants,'cuisine')}</select>
        <select aria-label="餐次" name="meal">${option('','全部餐次')}${Object.entries(labels).map(([k,v])=>option(k,v)).join('')}</select>
        <select aria-label="人均预算" name="budget">${option('','人均预算')}${[1000,2000,3000,5000,10000].map(n=>option(n,'JPY '+n+' 以内')).join('')}</select>
        <select aria-label="价格排序" name="order">${option('','默认排序')}${option(1,'价格从低到高')}${option(-1,'价格从高到低')}</select>
      </div>
      <div class="food-row">${Object.entries({six:'适合六人',book:'可预约',park:'有停车场',fav:'我的收藏'}).map(([k,v])=>`<label><input type="checkbox" name="${k}">${v}</label>`).join('')}
      <button type="button" data-clear>清空筛选</button>
      ${link(mapsSearchUrl('restaurants near me'),'附近餐厅')}</div>
      <small class="muted">人均日元为食べログ参考区间，按所选餐次的区间上限筛选和排序，未选餐次时取最低上限。仅筛选已知信息。汇率随设置换算，收藏和行程均不计入预算。</small>
    </form>
    <div class="food-row">
      <label>加入哪天 <select name="day">${days.map(d=>option(d.id,d.date.slice(5)+' · '+d.city)).join('')}</select></label>
      <button class="pick">随机决定吃什么</button>
      <output aria-live="polite"></output>
    </div>
    <div class="food-list"></div>
  </section>`;
  const root=app.querySelector('.food'), form=root.querySelector('form'), f=form.elements;
  const when=root.querySelector('[name=day]'), list=root.querySelector('.food-list');
  const pick=root.querySelector('.pick'), count=root.querySelector('output');
  when.value=days.find(d=>d.id===day)?.id||days.find(d=>d.city===city)?.id||days[0]?.id;
  f.city.value=restaurants.find(r=>r.city===city || city && r.city.includes(city))?.city||(/富士/.test(city)?'河口湖':'');
  function areas(){
    f.area.innerHTML=option('','全部商圈')+choices(restaurants.filter(r=>!f.city.value||r.city===f.city.value),'area');
  }
  function price(r,key){
    const range=r[key];
    if(!range)return `<div>${labels[key]} · 待确认</div>`;
    const amount=currency=>range.map(x=>x==null?'':convert(x,'JPY',currency).toLocaleString('zh-CN',{maximumFractionDigits:2})).join('–').replace(/^–/,'≤');
    return `<div>${labels[key]} · <b>JPY ${range.join('–').replace(/^–/,'≤')}</b><small>MYR ${amount('MYR')} · CNY ${amount('CNY')}</small></div>`;
  }
  function card(r){
    const fav=state.favourites.includes(r.id), added=state.meals[when.value]?.includes(r.id);
    return `<article class="panel" data-id="${r.id}">
      <div class="food-row"><small>${esc(r.city)} · ${esc(r.area)} · ${esc(r.cuisine)}</small>
      <button data-fav aria-pressed="${fav}" aria-label="${fav?'取消收藏':'收藏'}${esc(r.name)}">${fav?'♥':'♡'}</button></div>
      <h3>${esc(r.zh)}</h3><span lang="ja">${esc(r.name)}</span>
      <p>推荐 · ${esc(r.dishes)}</p>
      ${r.priceNote?`<p class="muted">${esc(r.priceNote)}</p>`:""}<div class="food-price">${r.meals.includes('breakfast')?price(r,'breakfast'):''}${price(r,'lunch')}${price(r,'dinner')}</div>
      <details><summary>营业时间、预约与停车</summary>
        <p>营业 · ${esc(r.hours)}</p><p>预约 · ${esc(r.reservation)}</p>
        <p>六人 · ${esc(r.six)}　停车 · ${esc(r.parking)}</p>
        <small>查阅日期 · ${r.checked}</small>
        <div class="food-row">${r.website?link(r.website,'官网'):'官网待确认'} ${r.source?link(r.source,'资料来源'):'来源待确认'}</div>
      </details>
      <div class="food-row">${link(r.maps,'地图导航')}<button data-add aria-pressed="${!!added}">${added?'移出当天行程':'加入当天行程'}</button></div>
    </article>`;
  }
  function draw(random=false){
    const q=f.search.value.trim().toLowerCase(), meal=f.meal.value;
    function upper(r){return Math.min(...(meal?[meal]:r.meals).map(k=>r[k]?.[1]??Infinity))}
    let rows=restaurants.filter(r=>
      [r.zh,r.name,r.cuisine,r.area,r.dishes].join(' ').toLowerCase().includes(q)
      && ['city','area','cuisine'].every(k=>!f[k].value||r[k]===f[k].value)
      && (!meal||r.meals.includes(meal)) && (!f.budget.value||upper(r)<=Number(f.budget.value))
      && (!f.six.checked||r.six==='适合') && (!f.park.checked||r.parking.startsWith('有'))
      && (!f.book.checked||r.reservation.startsWith('可')) && (!f.fav.checked||state.favourites.includes(r.id)));
    if(f.order.value)rows.sort((a,b)=>Number(isFinite(upper(b)))-Number(isFinite(upper(a)))||(upper(a)-upper(b))*Number(f.order.value));
    pick.disabled=!rows.length;
    count.textContent=rows.length+' 家';
    if(random){
      rows=[rows[Math.floor(Math.random()*rows.length)]];
      count.innerHTML+=' 中选出 1 家 <button data-all>返回列表</button>';
    }
    list.innerHTML=rows.length?rows.map(card).join(''):'<p>没有匹配的餐厅。 <button data-clear>清空筛选</button></p>';
  }
  form.onsubmit=e=>e.preventDefault();
  form.oninput=e=>{if(e.target===f.city)areas();draw()};
  when.onchange=()=>draw();
  root.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn===pick)return draw(true);
    if(btn.hasAttribute('data-clear')){form.reset();areas();return draw()}
    if(btn.hasAttribute('data-all'))return draw();
    const article=btn.closest('article'), id=article.dataset.id;
    const ids=btn.hasAttribute('data-fav')?state.favourites:(state.meals[when.value]??=[]);
    if(ids.includes(id))ids.splice(ids.indexOf(id),1);else ids.push(id);
    save();
    if(f.fav.checked&&!state.favourites.includes(id))return draw();
    const open=article.querySelector('details').open;
    const key=btn.hasAttribute('data-fav')?'fav':'add';
    article.outerHTML=card(restaurants.find(r=>r.id===id));
    const next=list.querySelector('[data-id="'+id+'"]');
    next.querySelector('details').open=open;
    next.querySelector('[data-'+key+']').focus({preventScroll:true});
  };
  areas();draw();
}
