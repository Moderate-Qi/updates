'use strict';
const $=s=>document.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
const themeButton=$('.mode'), panel=$('#themes'), menu=$('.mobile'), nav=$('#nav');
function setMode(name,save=false){
  if(name==='system')delete document.documentElement.dataset.look;
  else document.documentElement.dataset.look=name;
  if(save)try{localStorage.setItem('mq.look',name)}catch{}
  for(const b of all('[data-theme]'))b.setAttribute('aria-checked',String(b.dataset.theme===name));
}
setMode(document.documentElement.dataset.look||'system');
function toggleTheme(open){
  panel.hidden=!open;
  themeButton.setAttribute('aria-expanded',String(open));
  if(open)panel.querySelector('[aria-checked=true]').focus({preventScroll:true});
}
function toggleMenu(open){
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
themeButton.onclick=()=>{toggleMenu(false);toggleTheme(panel.hidden)};
menu.onclick=()=>{toggleTheme(false);toggleMenu(!nav.classList.contains('open'))};
for(const b of all('[data-theme]')){
  b.onclick=()=>{setMode(b.dataset.theme,true);toggleTheme(false);themeButton.focus({preventScroll:true})};
}
panel.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  const options=all('button',panel);
  e.preventDefault();
  options[(options.indexOf(document.activeElement)+(e.key==='ArrowUp'?2:1))%3].focus();
};
document.addEventListener('click',e=>{
  if(!e.target.closest('.controls')){toggleTheme(false);toggleMenu(false)}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(!panel.hidden){toggleTheme(false);themeButton.focus()}
  if(nav.classList.contains('open')){toggleMenu(false);menu.focus()}
});
document.addEventListener('focusin',e=>{if(!e.target.closest('.controls'))toggleTheme(false);if(!e.target.closest('.bar'))toggleMenu(false)});
function route(){
  const id=decodeURIComponent(location.hash.substring(1));
  if(id.startsWith('v-')){
    const match=document.getElementById(id);
    if(match){match.open=true;requestAnimationFrame(()=>match.scrollIntoView({block:'start'}))}
  }
}
if($('#software')){
  let state;
  function current(){
    const here=$('#software').getBoundingClientRect().top<=innerHeight*.32?1:0;
    if(here===state)return; state=here;
    all('a',nav).forEach((b,i)=>i===here?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  }
  addEventListener('scroll',current,{passive:true});current();
}
addEventListener('hashchange',route);route();
const zone=$('[data-filter]');
if(zone){
  const kinds=all('button[data-category]',zone),search=$('input[type=search]');
  const entries=all('[data-kind]',zone),log=!!$('.entries');
  let kind='全部';
  function filter(){
    const clean=s=>s.toLowerCase().replace(/[ ._·-]/g,'');
    const q=search.value.trim().split(/\s+/).map(clean);
    let n=0;
    entries.forEach(e=>{
      const match=(kind==='全部'||e.dataset.kind===kind)&&q.every(t=>clean(e.dataset.keywords+' '+e.dataset.kind).includes(t));
      e.hidden=!match;
      if(match)n++;
    });
    if(!log){
      const visible=entries.filter(el=>!el.hidden);
      const wide=n<2?0:(n%3===1?4:n%3===2?2:0);
      visible.forEach((el,i)=>el.classList.toggle('wide',i<wide));
    }
    kinds.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===kind)));
    $('.count').textContent=n+(log?' 个版本':' 款软件');
    $('.empty').hidden=!!n;
    if(log){$('#expand').hidden=!n;refreshLabel()}
  }
  function shown(){return all('.logblock:not([hidden]) details')}
  function refreshLabel(){$('#expand').textContent=shown().every(d=>d.open)?'全部收起':'全部展开'}
  if(log){
    $('#expand').onclick=()=>{const target=shown().some(d=>!d.open);shown().forEach(d=>d.open=target);refreshLabel()};
    all('details').forEach(d=>d.addEventListener('toggle',refreshLabel));
    search.placeholder='搜索软件或版本';search.setAttribute('aria-label',search.placeholder);
  }
  kinds.forEach(b=>b.onclick=()=>{kind=b.dataset.category;filter()});
  search.oninput=filter;
  $('[data-reset]').onclick=()=>{kind='全部';search.value='';filter();search.focus()};
  window.addEventListener('pageshow',filter);
}
const radios=all('[name=variant]');
function choose(){
  if(!radios.length)return;
  const which=radios.find(r=>r.checked)?.value;
  $('.select-prompt').textContent=which===undefined?'请先选择当前系统底包':'已选底包，请核对下方文件名';
  all('[data-choice]').forEach(el=>el.hidden=el.dataset.choice!==which);
  $('.feedback').textContent='';
}
radios.forEach(r=>r.onchange=choose);addEventListener('pageshow',choose);
for(const b of all('[data-copy]'))b.onclick=async()=>{
  const message=$('.feedback');
  try{await navigator.clipboard.writeText(b.dataset.copy);message.textContent='已复制到剪贴板'}
  catch{
    const target=b.closest('.file')?.querySelector('code')||b;
    const selection=window.getSelection();
    selection.selectAllChildren(target);message.textContent='已选中文字，请手动复制';
  }
};
const viewer=$('.viewer');
for(const b of all('.screen'))b.onclick=()=>{
  const pic=b.querySelector('img'),big=viewer.querySelector('img');
  big.src=pic.src;big.alt=pic.alt;viewer.querySelector('p').textContent=pic.alt;viewer.showModal();
};
viewer.onclick=e=>{if(e.target===viewer||e.target.closest('button'))viewer.close()};

// Keep the glow in viewport coordinates, including while the page scrolls.
function initPointerLight(){
  const enabled=matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const glow=document.createElement('div');
  glow.className='pointer-light';
  glow.setAttribute('aria-hidden','true');
  const cards='.product,.spot,.app-banner,.download,.logblock';
  let x,y,tx,ty,frame=0,last=0,next=0,active=false,rim,hovered;
  function hide(){
    active=false;
    cancelAnimationFrame(frame);
    frame=next=0;
    hovered=null;
    glow.classList.remove('lit');
    rim?.classList.remove('lit');
    rim=null;
  }
  function draw(now){
    frame=0;
    if(now+.5<next){schedule();return}
    next=Math.max(next+1000/40,now+1000/80);
    // A short, frame-rate independent glide, bounded even after a fast jump.
    const dx=tx-x,dy=ty-y,distance=Math.hypot(dx,dy);
    const lag=distance<0.5?0:Math.min(42/distance,Math.exp(-(now-last)/40));
    x=tx-dx*lag;
    y=ty-dy*lag;
    last=now;
    const card=hovered;
    const box=card?.getBoundingClientRect();
    if(card!==rim?.parentElement?.parentElement){
      rim?.classList.remove('lit');
      rim=card?.querySelector('.light-rim');
      if(card&&!rim){
        rim=document.createElement('span');
        rim.className='light-rim';
        rim.setAttribute('aria-hidden','true');
        const mask=document.createElement('span');mask.className='rim-mask';
        mask.append(rim);card.append(mask);
      }
    }
    if(rim){
      rim.style.transform='translate3d('+Math.round(x-box.left-185)+'px,'+Math.round(y-box.top-185)+'px,0)';
      rim.classList.add('lit');
    }
    glow.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    glow.classList.toggle('on-night',!!card?.classList.contains('uid'));
    glow.classList.add('lit');
    if(lag)frame=requestAnimationFrame(draw);
  }
  function schedule(){
    if(active&&!frame)frame=requestAnimationFrame(draw);
  }
  function move(e){
    if(e.pointerType!=='mouse'||viewer.open){if(active)hide();return}
    tx=e.clientX;
    ty=e.clientY;
    hovered=e.target.closest(cards);
    if(!active){x=tx;y=ty;active=true}
    schedule();
  }
  function reposition(){
    if(!active)return;
    hovered=document.elementFromPoint(tx,ty)?.closest(cards);
    schedule();
  }
  function configure(){
    hide();
    if(enabled.matches){
      document.body.append(glow);
      window.addEventListener('pointermove',move,{passive:true});
      window.addEventListener('scroll',reposition,{passive:true});
      window.addEventListener('resize',reposition);
    }else{
      glow.remove();
      window.removeEventListener('pointermove',move);
      window.removeEventListener('scroll',reposition);
      window.removeEventListener('resize',reposition);
    }
  }
  document.documentElement.addEventListener('pointerleave',hide);
  window.addEventListener('pointercancel',hide);
  window.addEventListener('blur',hide);
  document.addEventListener('visibilitychange',hide);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')hide()});
  enabled.addEventListener('change',configure);
  configure();
}
initPointerLight();
