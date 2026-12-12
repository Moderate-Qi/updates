// Snow follows a calm falling path. A damped offset stores only the push
// from the pointer, so a gust can subside without restarting any flakes.
(()=>{
  const stop=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const compact=matchMedia('(pointer: coarse)');
  const layer=document.createElement('canvas');
  layer.className='snowfall';
  layer.setAttribute('aria-hidden','true');
  const ctx=layer.getContext('2d');
  if(!ctx)return;
  const viewer=document.querySelector('.viewer');
  const tau=Math.PI*2,rand=Math.random,between=(a,b)=>a+(b-a)*rand();
  let width,height,radius,frame=0,timer=0,last=0,next=0,clock=0;
  let flakes=[],trail=[],path=[],pointer=null;
  let color,run=0,gap=0;
  const sprite=(size,paint)=>{
    const el=document.createElement('canvas');
    el.width=el.height=size;
    const g=el.getContext('2d');
    g.translate(size/2,size/2);
    paint(g);
    return el;
  };
  function bloom(rgb,core){
    return sprite(96,g=>{
      const fill=g.createRadialGradient(0,0,0,0,0,48);
      fill.addColorStop(0,core);
      fill.addColorStop(.18,'rgba('+rgb+',.82)');
      fill.addColorStop(.47,'rgba('+rgb+',.32)');
      fill.addColorStop(1,'rgba('+rgb+',0)');
      g.fillStyle=fill;g.fillRect(-48,-48,96,96);
    });
  }
  const hues=['15,199,255','132,103,255','253,114,203','255,165,84','32,222,186','69,130,255'];
  // Bake the bright core and soft outer trail into a single stamp.
  const colors=hues.map(rgb=>sprite(96,g=>{
    const glow=bloom(rgb,'rgb('+rgb+')');
    g.globalAlpha=.14;g.drawImage(glow,-48,-48);
    g.globalAlpha=.23;g.drawImage(glow,-10,-10,20,20);
  }));
  const spark=bloom('152,195,244','#fff');
  // An icy outline remains visible on white and the inner light on dark cards.
  const powder=sprite(64,g=>{
    const grad=g.createRadialGradient(0,0,0,0,0,32);
    grad.addColorStop(0,'#fff');
    grad.addColorStop(.18,'#f1fbff');
    grad.addColorStop(.34,'#458ad4');
    grad.addColorStop(.48,'#76b1f47a');
    grad.addColorStop(1,'#a6d9ff00');
    g.fillStyle=grad;g.fillRect(-32,-32,64,64);
  });
  const ice=sprite(64,g=>{
    g.beginPath();
    for(let i=0;i<6;i++){
      g.moveTo(0,0);g.lineTo(0,-25);
      g.moveTo(-7,-20);g.lineTo(0,-13);g.lineTo(7,-20);
      g.rotate(tau/6);
    }
    g.lineCap='round';g.lineJoin='round';
    g.strokeStyle='#2465b4';g.lineWidth=7.6;g.stroke();
    g.strokeStyle='#fff';g.lineWidth=3.6;g.stroke();
  });
  // A six-armed flake repeats every 60 degrees. Reuse one strip of rotations.
  const poses=18,tile=28,strip=document.createElement('canvas');
  strip.width=poses*tile;strip.height=tile;
  const atlas=strip.getContext('2d');
  atlas.imageSmoothingQuality='high';
  for(let i=0;i<poses;i++){
    atlas.save();
    atlas.translate((i+.5)*tile,tile/2);atlas.rotate(i*tau/(6*poses));
    atlas.drawImage(ice,-tile/2,-tile/2,tile,tile);atlas.restore();
  }
  const dust=sprite(14,g=>{g.imageSmoothingQuality='high';g.drawImage(powder,-7,-7,14,14)});
  function flake(i,n){
    const size=rand(),crystal=rand()<.3;
    return {x:rand()*width,y:(i+rand())/n*height,speed:14+size*27,
      size:crystal?12+size*8:5+size*7,crystal,phase:rand()*tau,
      angle:rand()*poses,spin:between(-10,10),alpha:crystal?between(.33,.52):between(.21,.41),
      side:rand()<.5?-1:1,margin:rand()*30,ox:0,oy:0,vx:0,vy:0};
  }
  function resetPointer(){pointer=null;path=[];gap=0;run=0}
  function resize(){
    const w=innerWidth,h=innerHeight;
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(920000/(w*h)));
    layer.width=Math.round(w*scale);layer.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.imageSmoothingQuality='low';
    for(const f of flakes){f.x*=w/width;f.y*=h/height}
    width=w;height=h;radius=Math.min(88,Math.max(48,w*.075));
    const count=Math.round(Math.min(590,w*h/(compact.matches?4050:3250)+25));
    flakes.length=Math.min(count,flakes.length);
    const kept=flakes.length;
    while(flakes.length<count)flakes.push(flake(flakes.length-kept,count-kept));
    trail=[];resetPointer();
  }
  // Sample by travel distance so the trail is continuous even on a fast sweep.
  function sweep(a,b,now){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(!d)return;
    for(;gap<d;gap+=12){
      if(run<=0){
        color=color==null?Math.floor(rand()*colors.length):
          (color+1+Math.floor(rand()*(colors.length-1)))%colors.length;
        run=between(60,127);
      }
      trail.push({x:a.x+dx*(gap/d),y:a.y+dy*(gap/d),time:now,color,
        spark:rand()<.24?between(-9,9):0});
      run-=12;
    }
    gap-=d;
    if(trail.length>115)trail.splice(0,trail.length-115);
    // Push along the normal to the actual segment, including between frames.
    const left=Math.min(0,dx)-radius,right=Math.max(0,dx)+radius;
    const top=Math.min(0,dy)-radius,bottom=Math.max(0,dy)+radius;
    for(const f of flakes){
      const x=f.x+f.ox-a.x,y=f.y+f.oy-a.y;
      if(x<left||x>right||y<top||y>bottom)continue;
      const t=Math.min(1,Math.max(0,(x*dx+y*dy)/(d*d)));
      const px=x-t*dx,py=y-t*dy;
      const dist=Math.hypot(px,py);
      if(dist>=radius)continue;
      const nx=dist?px/dist:-dy/d*f.side,ny=dist?py/dist:dx/d*f.side;
      const push=(radius-dist)*between(4,6)*Math.min(d/28,1);
      f.vx+=nx*push;f.vy+=ny*push;
      const clamp=Math.min(1,465/Math.hypot(f.vx,f.vy));
      f.vx*=clamp;f.vy*=clamp;
    }
  }
  function drawTrail(now){
    while(trail.length&&now-trail[0].time>840)trail.shift();
    for(const p of trail){
      const t=(now-p.time)/840;
      const light=Math.min(1,.4+10*t)*(1-t)**2;
      const r=42+31*t;
      ctx.globalAlpha=light;
      ctx.drawImage(colors[p.color],p.x-r,p.y-r,r*2,r*2);
      if(p.spark){
        ctx.globalAlpha=.88*light;
        ctx.drawImage(spark,p.x-4+p.spark*t,p.y-4+p.spark-21*t,8,8);
      }
    }
  }
  function fall(f,dt,windX){
    const wave=Math.sin(clock*.9+f.phase);
    f.x+=(windX+wave*13)*dt;
    f.y+=f.speed*dt;
    if(f.x>width+12)f.x=-12;
    if(f.x< -12)f.x=width+12;
    if(f.y>height+14){f.y=-14;f.x=rand()*width;f.vx=f.vy=f.ox=f.oy=0}
    if(f.vx||f.vy||f.ox||f.oy){
      f.vx-=(28*f.ox+9*f.vx)*dt;
      f.vy-=(28*f.oy+9*f.vy)*dt;
      f.ox+=f.vx*dt;f.oy+=f.vy*dt;
      if(Math.abs(f.ox)+Math.abs(f.oy)+Math.abs(f.vx)+Math.abs(f.vy)<.1)f.vx=f.vy=f.ox=f.oy=0;
    }
    let x=f.x+f.ox,y=f.y+f.oy;
    if(pointer){
      const dx=x-pointer.x,dy=y-pointer.y;
      const r2=dx*dx+dy*dy,edge=radius+f.margin+6*wave;
      if(r2<(edge+24)**2){
        const d=Math.sqrt(r2);
        const nx=d?dx/d:f.side,ny=d?dy/d:0;
        const strength=Math.min(1,1-(d-edge)/24);
        // A little tangential wind keeps the edge moving even at rest.
        const wind=f.side*(430+185*wave);
        f.vx+=strength*(nx*350-ny*wind)*dt;
        f.vy+=strength*(ny*350+nx*wind)*dt;
        if(d<edge){
          x=pointer.x+nx*edge;y=pointer.y+ny*edge;
          f.ox=x-f.x;f.oy=y-f.y;
          const inward=Math.min(0,f.vx*nx+f.vy*ny);
          f.vx-=inward*nx;f.vy-=inward*ny;
        }
      }
    }
    const s=f.size;
    ctx.globalAlpha=f.alpha*(.94+.06*wave);
    if(f.crystal){
      const pose=(Math.floor(f.angle+f.spin*clock)%poses+poses)%poses;
      ctx.drawImage(strip,pose*tile,0,tile,tile,x-s/2,y-s/2,s,s);
    }else ctx.drawImage(dust,x-s/2,y-s/2,s,s);
  }
  function wake(){
    timer=0;
    frame=requestAnimationFrame(paint);
  }
  function paint(now){
    if(now+.5<next){wake();return}
    // Pointer events never bypass the frame budget, even on a 144 Hz display.
    const interval=path.length?1000/40:trail.length?1000/24:1000/16;
    next=Math.max(next+interval,now+interval/2);
    const dt=Math.min(.075,(now-last)/1000);
    clock+=dt;last=now;
    for(const point of path){
      if(pointer)sweep(pointer,point,now);
      pointer=point;
    }
    path.length=0;
    ctx.clearRect(0,0,width,height);
    drawTrail(now);
    const windX=6+Math.sin(clock*.45)*5;
    for(const f of flakes)fall(f,dt,windX);
    // Let the browser sleep between slow snow frames. A mouse move wakes it early.
    if(!trail.length)timer=setTimeout(wake,Math.max(0,next-performance.now()-9));
    else wake();
  }
  function move(e){
    if(e.pointerType!=='mouse'||viewer.open){resetPointer();return}
    const x=e.clientX,y=e.clientY;
    // Retain bends in the path but coalesce tiny high-rate mouse movements.
    const a=path[path.length-2];
    if(a&&((x-a.x)**2+(y-a.y)**2<256||path.length>=4))path.pop();
    path.push({x,y});
    if(!trail.length)next=Math.min(next,last+1000/40);
    if(timer){clearTimeout(timer);wake()}
  }
  function sync(){
    clearTimeout(timer);timer=0;
    cancelAnimationFrame(frame);frame=0;
    resetPointer();trail=[];
    if(stop.matches||document.hidden||viewer.open){
      layer.remove();
      window.removeEventListener('pointermove',move);
      window.removeEventListener('resize',resize);
      return;
    }
    document.body.append(layer);resize();
    window.addEventListener('pointermove',move,{passive:true});
    window.addEventListener('resize',resize);
    next=last=performance.now();frame=requestAnimationFrame(paint);
  }
  stop.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(viewer,{attributes:true,attributeFilter:['open']});
  document.documentElement.addEventListener('pointerleave',resetPointer);
  window.addEventListener('pointercancel',resetPointer);
  window.addEventListener('blur',resetPointer);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')resetPointer()});
  sync();
})();
