const sources = await fetch('images/sources.json').then(r => r.json());
const app = document.querySelector('#app');
const scene = document.querySelector('.site-scene-image');
const sceneByPage = {home:'fuji',itinerary:'kamakura',restaurants:'restaurant',stays:'stay',cars:'car',budget:'budget',todo:'kyoto'};
function updateScene() {
  const active = document.querySelector('#topNav button.active')?.dataset.page || 'home';
  const id = sceneByPage[active] || 'fuji';
  const webp=new URL(`images/${id}-1920.webp`,document.baseURI).href, jpeg=new URL(`images/${id}-1920.jpg`,document.baseURI).href;
  const image = active === 'home' && localStorage.getItem('japan-photo-choice') === 'gradient' ? 'none' : `image-set(url("${webp}") type("image/webp"), url("${jpeg}") type("image/jpeg"))`;
  scene.style.setProperty('--scene-image', image);
  scene.style.setProperty('--scene-focus', id === 'kyoto' ? '50% 36%' : '50% 48%');
  scene.style.setProperty('--scene-mobile-focus', id === 'kyoto' ? '50% 36%' : '50% 48%');
}
const motion = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
let motionFrame;
document.addEventListener('pointermove', e => {
  if (!motion.matches || e.pointerType !== 'mouse') return;
  cancelAnimationFrame(motionFrame);
  motionFrame = requestAnimationFrame(() => {
    scene.style.setProperty('--scene-x', `${(e.clientX / innerWidth - .5) * -14}px`);
    scene.style.setProperty('--scene-y', `${(e.clientY / innerHeight - .5) * -10}px`);
  });
});
document.addEventListener('pointerout', e => { if (!e.relatedTarget) { scene.style.setProperty('--scene-x','0px'); scene.style.setProperty('--scene-y','0px'); } });
motion.addEventListener('change', () => { if (!motion.matches) { scene.style.setProperty('--scene-x','0px'); scene.style.setProperty('--scene-y','0px'); } });
function decorate() {
  updateScene();
  const hero = app.querySelector('.hero');
  if (hero && !hero.querySelector('.photo-bg')) {
    const bg = document.createElement('div'); bg.className='photo-bg';
    bg.innerHTML='<picture><source type="image/webp" srcset="images/fuji-768.webp 768w, images/fuji-1920.webp 1920w, images/fuji-2560.webp 2560w" sizes="100vw"><img src="images/fuji-1920.jpg" alt="" fetchpriority="high"></picture>';
    hero.prepend(bg);
    const choice=document.createElement('button'); choice.type='button'; choice.className='photo-choice'; choice.textContent='首页背景：富士山／深色渐变';
    choice.onclick=()=>{const off=hero.classList.toggle('no-photo'); localStorage.setItem('japan-photo-choice',off?'gradient':'fuji'); updateScene()};
    hero.append(choice); if(localStorage.getItem('japan-photo-choice')==='gradient')hero.classList.add('no-photo');
    if(matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches){let frame;hero.onpointermove=e=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--px',`${((e.clientX-r.left)/r.width-.5)*12}px`);hero.style.setProperty('--py',`${((e.clientY-r.top)/r.height-.5)*8}px`);hero.style.setProperty('--mx',`${e.clientX-r.left}px`);hero.style.setProperty('--my',`${e.clientY-r.top}px`)})};hero.onpointerleave=()=>{hero.style.setProperty('--px','0px');hero.style.setProperty('--py','0px')}}
  }
  app.querySelectorAll('.day-card').forEach(card=>{const id=card.dataset.photoKey||'fuji';if(card.querySelector('.card-image-wrap'))return;const wrap=document.createElement('div');wrap.className='card-image-wrap';const img=document.createElement('img');img.className=`city-photo ${id}`;img.loading='lazy';img.alt='日本旅行氛围照片';img.src=`images/${id}-768.webp`;const label=document.createElement('span');label.className='image-caption';label.textContent='旅行氛围示意图';wrap.append(img,label);card.prepend(wrap)});
  app.querySelectorAll('.restaurant').forEach(card=>{if(card.querySelector('.card-image-wrap'))return;const isUdon=/乌冬|天妇罗|天丼/.test(card.textContent);const wrap=document.createElement('div');wrap.className='card-image-wrap';const img=document.createElement('img');img.className='city-photo';img.loading='lazy';img.alt=isUdon?'日式乌冬与天妇罗示意照片':'日本餐厅氛围示意照片';img.src=`images/${isUdon?'udon':'restaurant'}-768.webp`;const label=document.createElement('span');label.className='image-caption';label.textContent=isUdon?'菜系示意图，非本店实拍':'餐厅氛围示意图，非本店实拍';wrap.append(img,label);card.prepend(wrap)});
  if(!app.querySelector('.photo-sources')){const el=document.createElement('details');el.className='photo-sources panel';el.innerHTML=`<summary>图片来源与许可</summary><p>以下照片仅用于旅行氛围，不代表实际住宿、餐厅或已拍摄的旅行。</p>${sources.map(s=>`<p><a href="${s.source}" target="_blank" rel="noopener">${s.title}</a> · ${s.author} · ${s.dimensions} · <a href="${s.license}" target="_blank" rel="noopener">许可</a></p>`).join('')}<p>原指定的东京、大阪、奈良、鸟居、上野餐厅及首页备选图未能下载。</p>`;app.append(el)}
}
new MutationObserver(()=>decorate()).observe(app,{childList:true,subtree:true});decorate();
