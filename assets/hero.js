/* Navexia hero: living light over the optical-glass sculpture. Decorative only. */
(function(){
  var root=document.documentElement;
  var art=document.querySelector('.hero-art'); if(!art) return;
  var inner=art.querySelector('.art-inner'), cv=art.querySelector('canvas'), img=art.querySelector('img');
  var ctx=cv.getContext('2d');
  var W=1443,H=760;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params=new URLSearchParams(location.search); var frozen=params.has('t')?parseFloat(params.get('t')):null;
  // seeded random
  var seed=7; function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646;}
  function cubic(p0,p1,p2,p3,t){var u=1-t;return [u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]];}
  // strand geometry, in sculpture image pixels
  var OUT=[233.5,243,252.5,261.5,271.5,281,290.5,299,308];
  var strands=[];
  for(var i=0;i<OUT.length;i++){
    var s=i/(OUT.length-1), j=(rnd()-.5);
    var p0=[70+330*s+j*30,770], p1=[400+50*s+j*20,640-30*s], p2=[515+40*s,455-10*s], p3=[640+25*s,352-18*s+(s-.5)*20];
    var pts=[], segs=[];
    for(var k=0;k<=70;k++){pts.push(cubic(p0,p1,p2,p3,k/70));segs.push(0);}
    var bx=1298, by=OUT[i];
    for(var k2=1;k2<=40;k2++){var t=k2/40;var e=t*t*(3-2*t);pts.push([p3[0]+(bx-p3[0])*t,p3[1]+(by-p3[1])*e]);segs.push(1);}
    for(var k3=1;k3<=12;k3++){pts.push([bx+(1470-bx)*k3/12,by]);segs.push(2);}
    var L=[0];for(var q=1;q<pts.length;q++){var dx=pts[q][0]-pts[q-1][0],dy=pts[q][1]-pts[q-1][1];L.push(L[q-1]+Math.hypot(dx,dy));}
    strands.push({pts:pts,seg:segs,L:L,total:L[L.length-1],period:5.2+rnd()*2.6,phase:rnd()*6,speed:520+rnd()*120});
  }
  function at(st,d){ // point at distance d
    var L=st.L,lo=0,hi=L.length-1; if(d<=0)return [st.pts[0],st.seg[0]]; if(d>=st.total)return [st.pts[hi],st.seg[hi]];
    while(hi-lo>1){var m=(lo+hi)>>1; if(L[m]<d)lo=m; else hi=m;}
    var f=(d-L[lo])/(L[hi]-L[lo]); var a=st.pts[lo],b=st.pts[hi];
    return [[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],st.seg[hi]];
  }
  var COL=[[255,255,255],[150,255,240],[120,255,232]];
  var BAR=[[555,292],[1302,198],[1314,334],[598,428]];
  function sizeCanvas(){var r=art.getBoundingClientRect();var dpr=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(r.width*dpr));cv.height=Math.max(1,Math.round(r.height*dpr));}
  function draw(t){
    var sx=cv.width/W, sy=cv.height/H;
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(sx,0,0,sy,0,0);
    ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    var intro=Math.min(1,Math.max(0,(t-0.5)/1.2));
    // caustic sweep through the teal centre bar
    var cyc=6.5, ph=((t-0.9)%cyc+cyc)%cyc/2.2;
    if(t>0.9&&ph<1){
      var x=520+ph*860;
      ctx.save(); ctx.beginPath(); ctx.moveTo(BAR[0][0],BAR[0][1]); for(var b=1;b<4;b++)ctx.lineTo(BAR[b][0],BAR[b][1]); ctx.closePath(); ctx.clip();
      var g=ctx.createLinearGradient(x-120,0,x+120,0); var a=Math.sin(ph*Math.PI)*0.30;
      g.addColorStop(0,'rgba(160,255,240,0)'); g.addColorStop(.5,'rgba(190,255,245,'+a+')'); g.addColorStop(1,'rgba(160,255,240,0)');
      ctx.fillStyle=g; ctx.fillRect(x-120,150,240,320); ctx.restore();
    }
    // light pulses travelling along the strands
    for(var i=0;i<strands.length;i++){
      var st=strands[i]; var local=t-st.phase*0.35; if(local<0) continue;
      var cycT=local%st.period; var head=cycT*st.speed; if(head>st.total+200) continue;
      var trail=150;
      for(var k=0;k<14;k++){
        var d0=head-trail*k/14, d1=head-trail*(k+1)/14; if(d1<0||d0>st.total) continue;
        var A=at(st,d0),B=at(st,d1); var c=COL[A[1]];
        var fade=(1-k/14); var al=fade*fade*(A[1]===0?0.55:0.75)*intro;
        ctx.strokeStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+(al*0.22)+')'; ctx.lineWidth=7;
        ctx.beginPath(); ctx.moveTo(A[0][0],A[0][1]); ctx.lineTo(B[0][0],B[0][1]); ctx.stroke();
        ctx.strokeStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+al+')'; ctx.lineWidth=1.8;
        ctx.beginPath(); ctx.moveTo(A[0][0],A[0][1]); ctx.lineTo(B[0][0],B[0][1]); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='source-over';
  }
  // pointer tilt, frame-rate independent damping
  var tx=0,ty=0,cx=0,cy=0,fine=window.matchMedia('(pointer: fine)').matches;
  if(fine&&!reduce){window.addEventListener('pointermove',function(e){tx=(e.clientX/innerWidth-.5)*2;ty=(e.clientY/innerHeight-.5)*2;},{passive:true});}
  var start=performance.now(), last=start, running=false, visible=true, raf=0;
  function applyTilt(dt){var k=1-Math.exp(-dt/0.4*3);cx+=(tx-cx)*k;cy+=(ty-cy)*k;
    inner.style.transform='rotateY('+(cx*3).toFixed(3)+'deg) rotateX('+(-cy*2).toFixed(3)+'deg) translate3d('+(cx*-6).toFixed(2)+'px,'+(cy*-4).toFixed(2)+'px,0)';}
  function loop(now){var dt=Math.min(.05,(now-last)/1000);last=now;applyTilt(dt);draw((now-start)/1000);raf=running?requestAnimationFrame(loop):0;}
  function play(){if(running||reduce||frozen!==null)return;running=true;last=performance.now();raf=requestAnimationFrame(loop);}
  function pause(){running=false;if(raf)cancelAnimationFrame(raf);raf=0;}
  window.renderAt=function(t){pause();sizeCanvas();draw(t);};
  function boot(){
    sizeCanvas(); root.classList.add('ready');
    if(frozen!==null){draw(frozen);return;}
    if(reduce){ctx.clearRect(0,0,cv.width,cv.height);return;}
    play();
  }
  if('IntersectionObserver' in window){new IntersectionObserver(function(es){visible=es[0].isIntersecting;visible&&!document.hidden?play():pause();}).observe(art);}
  document.addEventListener('visibilitychange',function(){document.hidden?pause():(visible&&play());});
  window.addEventListener('resize',function(){sizeCanvas();if(!running)draw(frozen||3);});
  if(img.complete) boot(); else {img.addEventListener('load',boot);img.addEventListener('error',boot);}
})();
