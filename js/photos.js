const desktop=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const root=document.documentElement;
let frame;
function reset(){
  cancelAnimationFrame(frame);
  root.style.cssText='';
}
document.addEventListener('pointermove',e=>{
  if(!desktop.matches||e.pointerType!=='mouse')return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    root.style.setProperty('--mx',e.clientX+'px');
    root.style.setProperty('--my',e.clientY+'px');
    root.style.setProperty('--px',(0.5-e.clientX/innerWidth)*14+'px');
    root.style.setProperty('--py',(0.5-e.clientY/innerHeight)*10+'px');
  });
});
root.addEventListener('pointerleave',reset);
desktop.addEventListener('change',reset);
window.addEventListener('scroll',()=>document.body.classList.toggle('scrolled',scrollY>20),{passive:true});
const reveal=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
    e.target.classList.add('visible');reveal.unobserve(e.target);
  }
});
export function animatePage(){
  reveal.disconnect();
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const app=document.querySelector('#app');
  app.animate([{opacity:.72},{opacity:1}],{duration:240});
  app.querySelectorAll('.destination,.panel,.stay').forEach(el=>reveal.observe(el));
  const start=performance.now();
  const digits=app.querySelectorAll('[data-count]');
  function update(now){
    const progress=Math.min(1,(now-start)/520);
    digits.forEach(el=>el.textContent=Math.round((1-(1-progress)**3)*Number(el.dataset.count)));
    if(progress<1)requestAnimationFrame(update);
  }
  if(digits.length)requestAnimationFrame(update);
}
export async function registerOffline(){
  if(!('serviceWorker' in navigator))return;
  try{
    const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    function promptUpdate(){
      if(!reg.waiting||document.querySelector('#updateSite'))return;
      const b=document.createElement('button');b.id='updateSite';b.textContent='新版已就绪 · 点击更新';
      b.onclick=()=>{
        navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
        reg.waiting?.postMessage('activate');
      };
      document.body.append(b);
    }
    promptUpdate();
    reg.onupdatefound=()=>{
      const worker=reg.installing;
      worker.onstatechange=()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)setTimeout(promptUpdate,100)};
    };
  }catch{document.body.dataset.offline='unavailable'}
}
