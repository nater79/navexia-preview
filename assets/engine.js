/* Navexia site interactions: nav, reveals, copy buttons, Intelligence Engine demo. */
(function(){
  document.documentElement.classList.remove('no-js');
  var mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  function isReduced(){return mq.matches;}
  var reduce=isReduced();
  // mobile menu
  var nav=document.querySelector('.nav'), mb=document.querySelector('.menu-btn');
  if(mb){mb.addEventListener('click',function(){var o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o?'true':'false');});
    nav.querySelectorAll('a.l').forEach(function(a){a.addEventListener('click',function(){nav.classList.remove('open');mb.setAttribute('aria-expanded','false');});});}
  // reveals
  var rv=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window&&!reduce){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('seen');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});rv.forEach(function(el){io.observe(el);});}
  else rv.forEach(function(el){el.classList.add('seen');});
  // copy buttons
  document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){
    var v=b.getAttribute('data-copy'),done=function(){var o=b.textContent;b.textContent='Copied ✓';b.classList.add('done');setTimeout(function(){b.textContent=o;b.classList.remove('done');},1500);};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(done,done);}else{var t=document.createElement('textarea');t.value=v;document.body.appendChild(t);t.select();try{document.execCommand('copy');}catch(e){}t.remove();done();}
  });});

  // ---------- Intelligence Engine (illustrative, synthetic data only) ----------
  var S={
    solicitation:{label:'Solicitation Compliance Review',meta:['RFQ SYN-0001 · SAMPLE AGENCY','PAGE 1 OF 14'],title:'Request for Quote — Office Seating Replacement',
      lines:[['ok','<span class="k">Set-aside:</span> <b>Total SDVOSB set-aside</b>'],['ok','<span class="k">NAICS:</span> 337214 · size standard per solicitation'],['ok','<span class="k">Quotes due:</span> <b>Jan 15, 2027, 2:00 PM CT</b>'],['ok','<span class="k">Section L.4:</span> submit SF 1449, signed in Block 30'],['warn','<span class="k">Section L.7:</span> offerors must <b>disclose any use of AI tools</b> in preparing the quote'],['bad','<span class="k">Amendment 0001 acknowledgment:</span> <span class="gap">not signed</span>'],['ok','<span class="k">Section M:</span> lowest price technically acceptable']],
      fields:[['Solicitation','RFQ SYN-0001'],['Set-aside','SDVOSB','ok','match'],['Response due','Jan 15, 2027'],['Evaluation','LPTA'],['Required forms','3 of 4','bad','1 missing'],['AI-use clause','Section L.7','warn','found']],
      flags:[[5,'Amendment 0001 not acknowledged','The quote would be non-responsive. Signature block is blank on page 2.'],[4,'AI-use disclosure clause (L.7)','AI analysis pauses until a person reviews this clause.']],
      route:['Contracts lead','Human review required: sign Amendment 0001 and decide on the L.7 disclosure before pricing starts.',['Pricing analyst','Compliance reviewer','Contracts lead']]},
    grant:{label:'Grant & Intake Verification',meta:['APPLICATION SYN-2207 · SAMPLE COUNTY','PAGE 3 OF 9'],title:'Community Facilities Grant — Application',
      lines:[['ok','<span class="k">Applicant:</span> <b>Riverside Senior Center</b> (sample)'],['ok','<span class="k">Request type:</span> facility repair · Category B'],['ok','<span class="k">Received:</span> Dec 2, 2026'],['warn','<span class="k">Budget narrative total:</span> <b>$48,200</b>'],['bad','<span class="k">Budget form SF-424A total:</span> <b>$46,800</b>'],['bad','<span class="k">Letters of support:</span> 2 attached, 3 required'],['bad','<span class="k">Authorized signature, page 3:</span> <span class="gap">blank</span>']],
      fields:[['Applicant','Riverside Senior Center'],['Application type','Facility repair'],['Submission date','Dec 2, 2026'],['Budget totals','$1,400 apart','bad','mismatch'],['Attachments','2 of 3','bad','incomplete'],['Signature','Page 3','bad','missing']],
      flags:[[6,'Missing signature on page 3','The application cannot be accepted without an authorized signature.','Signature field · page 3'],[4,'Budget totals do not match','The narrative says $48,200. Form SF-424A says $46,800.']],
      route:['Grants program officer','Human review required: a deficiency notice listing 3 items is drafted. A person approves it before it is sent.',['Intake coordinator','Finance reviewer','Grants program officer']]},
    vendor:{label:'Vendor Packet Triage',meta:['VENDOR PACKET SYN-0415 · SAMPLE CITY','6 FILES'],title:'New Vendor Registration Packet',
      lines:[['ok','<span class="k">Vendor:</span> <b>Northgate Supply Co.</b> (sample)'],['ok','<span class="k">Form W-9:</span> signed and dated'],['warn','<span class="k">Certificate of insurance:</span> <b>expires Dec 23, 2026</b>'],['ok','<span class="k">Banking form:</span> account details present (masked)'],['ok','<span class="k">SAM.gov UEI:</span> listed'],['warn','<span class="k">Small business status:</span> self-reported, not verified'],['bad','<span class="k">Signed vendor terms:</span> <span class="gap">not included</span>']],
      fields:[['Vendor','Northgate Supply Co.'],['Form W-9','Received','ok','complete'],['Insurance','Dec 23, 2026','warn','expiring'],['Banking','Masked','ok','present'],['Business status','Self-reported','warn','verify'],['Vendor terms','Not included','bad','missing']],
      flags:[[6,'Signed vendor terms missing','The packet is incomplete. Request the signed terms page.'],[2,'Insurance expires Dec 23, 2026','Request a renewed certificate before the first purchase order.']],
      route:['Procurement — vendor setup','Set up the record and hold the first purchase order until the terms and insurance arrive.',['Accounts payable','Risk management','Procurement — vendor setup']]}
  };
  var eng=document.getElementById('engine-console'); if(!eng) return;
  var docEl=eng.querySelector('.doc'),fieldsEl=eng.querySelector('.fields'),flagsEl=eng.querySelector('.flags'),routeEl=eng.querySelector('.route'),stepsEl=eng.querySelector('.steps'),statusEl=eng.querySelector('.st-text'),led=eng.querySelector('.led'),runBtn=document.getElementById('run-demo'),resetBtn=document.getElementById('reset-demo');
  var flagStatus=document.getElementById('flag-status');
  var tabs=document.querySelectorAll('.tab'); var cur='solicitation', token=0, timers=[], running=false, autoSeen=false;
  function clear(){timers.forEach(clearTimeout);timers=[];}
  function later(fn,ms){if(isReduced()){fn();return;}timers.push(setTimeout(fn,ms));}
  function esc(s){return String(s).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c];});}
  function render(){
    var s=S[cur];
    docEl.innerHTML='<div class="dh"><span>'+s.meta[0]+'</span><span>'+s.meta[1]+'</span></div><p class="dt">'+s.title+'</p>'+s.lines.map(function(l,i){return '<div class="ln" id="ln-'+i+'" tabindex="-1">'+l[1]+'</div>';}).join('');
    fieldsEl.innerHTML=s.fields.map(function(f){return '<div class="field"><dt>'+esc(f[0])+'</dt><dd>'+esc(f[1])+(f[2]?' <span class="tag '+f[2]+'">'+(f[2]==='ok'?'✓ ':f[2]==='bad'?'✕ ':'! ')+esc(f[3])+'</span>':'')+'</dd></div>';}).join('');
    flagsEl.innerHTML=s.flags.map(function(f,i){return '<button type="button" class="flag" data-line="'+f[0]+'" data-label="'+esc(f[3]||'Flagged item')+'" aria-pressed="false" aria-controls="ln-'+f[0]+'" disabled inert><strong>'+esc(f[1])+'</strong>'+esc(f[2])+' <span class="mono go">Show in document →</span></button>';}).join('');
    if(flagStatus) flagStatus.textContent='';
    routeEl.setAttribute('inert','');
    routeEl.innerHTML='<div class="rt">Recommended routing</div><div class="rd">'+esc(s.route[0])+'</div><div class="rn">'+esc(s.route[1])+'</div><div class="ra"><button type="button" class="chip primary" data-act="confirm">Confirm routing</button><button type="button" class="chip" data-act="change">Change</button></div>';
    routeEl.classList.remove('in'); stepsEl.querySelectorAll('li').forEach(function(li){li.classList.remove('on');}); setFill(0);
    statusEl.textContent='Ready · '+s.label; led.classList.remove('on');
  }
  function setFill(n){var f=stepsEl.querySelector('.fill');var lis=stepsEl.querySelectorAll('li');if(!f)return; if(n<=0){f.style.height='0';return;} var li=lis[Math.min(n,lis.length)-1]; f.style.height=(li.offsetTop+8)+'px';}
  function step(n){var lis=stepsEl.querySelectorAll('li');lis.forEach(function(li,i){li.classList.toggle('on',i<n);});setFill(n);}
  function run(){
    clear(); render(); running=true; var my=++token; var s=S[cur]; var t=0; led.classList.add('on'); statusEl.textContent='Processing · '+s.label;
    runBtn.disabled=true;
    step(1);
    s.lines.forEach(function(l,i){later(function(){if(my!==token)return;var el=document.getElementById('ln-'+i);el.classList.add('scan');later(function(){el.classList.remove('scan');el.classList.add(l[0]);},260);},t+=230);});
    later(function(){step(2);},t+=250);
    eng.querySelectorAll('.field').forEach(function(f){later(function(){f.classList.add('in');},t+=200);});
    later(function(){step(3);},t+=220);
    eng.querySelectorAll('.flag').forEach(function(f){later(function(){if(my!==token)return;f.classList.add('in');f.disabled=false;f.removeAttribute('inert');},t+=260);});
    later(function(){if(my!==token)return;step(4);routeEl.classList.add('in');routeEl.removeAttribute('inert');statusEl.textContent='Complete · human review required';running=false;runBtn.disabled=false;runBtn.querySelector('span').textContent='Run again';},t+=380);
  }
  function select(key){cur=key;tabs.forEach(function(x){var on=x.getAttribute('data-s')===key;x.setAttribute('aria-selected',on?'true':'false');x.tabIndex=on?0:-1;});}
  // start(key): the one entry point for scenario selection + run. A run already in progress for the same scenario is never restarted or doubled.
  function start(key){autoSeen=true;if(running&&cur===key)return false;token++;clear();select(key);render();run();return true;}
  tabs.forEach(function(tb){tb.addEventListener('click',function(){start(tb.getAttribute('data-s'));});
    tb.addEventListener('keydown',function(e){var arr=[].slice.call(tabs),i=arr.indexOf(tb);if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();var n=arr[(i+(e.key==='ArrowRight'?1:arr.length-1))%arr.length];n.focus();n.click();}});});
  runBtn.addEventListener('click',function(){if(running)return;run();});
  resetBtn.addEventListener('click',function(){token++;clear();running=false;render();runBtn.disabled=false;runBtn.querySelector('span').textContent='Run workflow';});
  flagsEl.addEventListener('click',function(e){var b=e.target.closest('.flag');if(!b||b.disabled||!b.classList.contains('in'))return;var el=document.getElementById('ln-'+b.getAttribute('data-line'));if(!el)return;
    docEl.querySelectorAll('.ln.target').forEach(function(x){x.classList.remove('target');x.removeAttribute('data-label');});
    flagsEl.querySelectorAll('.flag').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
    el.setAttribute('data-label',b.getAttribute('data-label'));el.classList.add('target');
    el.scrollIntoView({block:'center',behavior:isReduced()?'auto':'smooth'});el.focus({preventScroll:true});
    if(flagStatus) flagStatus.textContent='Highlighted in the sample document: '+b.getAttribute('data-label')+'.';});
  // hero call to action: reuse the same select + run path as the tabs and Run button
  document.querySelectorAll('[data-demo-start]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();autoSeen=true;
    var tabsEl=document.querySelector('.tabs')||eng;tabsEl.scrollIntoView({block:'start',behavior:isReduced()?'auto':'smooth'});
    if(window.history&&history.replaceState)history.replaceState(null,'','#engine');
    start(a.getAttribute('data-demo-start'));
    var t=document.querySelector('.tab[data-s="'+a.getAttribute('data-demo-start')+'"]');if(t)t.focus({preventScroll:true});});});
  routeEl.addEventListener('click',function(e){var b=e.target.closest('[data-act]');if(!b||!routeEl.classList.contains('in'))return;var s=S[cur];var rd=routeEl.querySelector('.rd'),rn=routeEl.querySelector('.rn');
    if(b.getAttribute('data-act')==='confirm'){rn.textContent='Routed to '+rd.textContent+' (simulated). Nothing was sent.';statusEl.textContent='Routed · simulation';}
    else{var alts=s.route[2];var i=(alts.indexOf(rd.textContent)+1)%alts.length;rd.textContent=alts[i];rn.textContent='Routing changed by a person. The original recommendation is kept in the log.';}});
  render();
  if('IntersectionObserver' in window){new IntersectionObserver(function(es){if(es[0].isIntersecting&&!autoSeen){autoSeen=true;run();}},{threshold:0,rootMargin:'0px 0px -35% 0px'}).observe(eng);} else run();
})();
