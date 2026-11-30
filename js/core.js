/* 다인에듀 HR 프로그램 공통 모듈 (SEVEN KEYS 엔진 일반화)
   저장소 · 실시간 라이브 룸(ntfy.sh) · 활동 렌더러 · 차트 · 도식 · 상단바/푸터
   콘텐츠는 js/program.js 의 PROGRAM / CHAPTERS 에서 읽습니다. */
(function(){
'use strict';
const P = window.PROGRAM || {};  // program.js 에서 var PROGRAM 으로 선언
const $ = (s,el=document)=>el.querySelector(s);
const $$ = (s,el=document)=>[...el.querySelectorAll(s)];
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SERIES = ['#2a78d6','#eb6834','#1baf7a','#eda100','#e87ba4','#008300','#6250d6','#e34948'];
const GRID = '#e1e0d9', AXIS = '#898781';
const PFX = (P.id||'hr')+'_';

/* 테마 */
(function theme(){ const r=document.documentElement.style;
  if(P.deep){ r.setProperty('--deep',P.deep); r.setProperty('--deep-2',P.deep2||P.deep); }
  if(P.accent){ r.setProperty('--accent',P.accent); }
  if(P.accentSoft){ r.setProperty('--accent-soft',P.accentSoft); }
})();

const store = {
  get(k,d){ try{ const v=localStorage.getItem(PFX+k); return v==null?d:JSON.parse(v);}catch(e){return d;} },
  set(k,v){ try{ localStorage.setItem(PFX+k,JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(PFX+k); }catch(e){} },
  keys(){ const o=[]; try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith(PFX)) o.push(k.slice(PFX.length)); } }catch(e){} return o; }
};
function uid(){ return Math.random().toString(36).slice(2,10); }
function today(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

/* 차트 */
const charts = new WeakMap();
function chart(canvas, cfg){
  if(!window.Chart || !canvas) return null;
  const old = charts.get(canvas); if(old) old.destroy();
  Chart.defaults.font.family = 'Pretendard, sans-serif';
  Chart.defaults.color = '#52514e';
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.legend.labels.boxHeight = 10;
  Chart.defaults.plugins.tooltip.backgroundColor = '#1c2036';
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = 300;
  const c = new Chart(canvas, cfg); charts.set(canvas,c); return c;
}
const gridOpt = {color:GRID, drawTicks:false};
function radarOpts(max=10, extra={}){
  return Object.assign({plugins:{legend:{display:false}},scales:{r:{min:0,max,ticks:{stepSize:max/5,backdropColor:'transparent',color:AXIS,font:{size:10}},grid:{color:GRID},angleLines:{color:GRID},pointLabels:{font:{size:12,weight:700},color:'#1c2036'}}}},extra);
}
function barOpts(o={}){
  const h=o.horizontal;
  const val={beginAtZero:true,grid:gridOpt,border:{display:false},ticks:{precision:0}};
  if(o.max!=null) val.max=o.max;
  const cat={grid:{display:false},border:{color:'#c3c2b7'},ticks:{font:{size:12,weight:600}}};
  return {indexAxis:h?'y':'x',plugins:{legend:{display:!!o.legend,position:'bottom'},tooltip:{callbacks:o.tip?{label:o.tip}:{}}},scales:h?{x:val,y:cat}:{y:val,x:cat}};
}
function toast(msg){ const t=document.createElement('div'); t.className='toast'; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }

/* ---------- 실시간 라이브 룸 (ntfy.sh + BroadcastChannel) ---------- */
const LIVE = {
  me: store.get('me', null) || (()=>{ const m={u:uid(),n:''}; store.set('me',m); return m; })(),
  room:'', msgs:[], seen:new Set(), subs:new Set(), es:null, bc:null, status:'off',
  topic(){ return 'dainedu-'+(P.topic||P.id||'hr')+'-'+this.room.toLowerCase(); },
  setRoom(code){ code=(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8); this.room=code; store.set('room',code); this.connect(); this.emit(); },
  setNick(n){ this.me.n=(n||'').trim().slice(0,16); store.set('me',this.me); this.emit(); },
  connect(){
    if(this.es){ this.es.close(); this.es=null; }
    if(this.bc){ this.bc.close(); this.bc=null; }
    this.msgs=[]; this.seen=new Set();
    if(!this.room){ this.status='off'; this.loadLocal(); return; }
    this.status='connecting';
    try{ this.bc=new BroadcastChannel(PFX+this.room); this.bc.onmessage=e=>this.add(e.data); }catch(e){}
    this.loadLocal();
    try{
      const es=new EventSource('https://ntfy.sh/'+this.topic()+'/sse?since=all');
      es.onopen=()=>{ this.status='live'; this.emit(); };
      es.onerror=()=>{ this.status= es.readyState===2?'offline':'connecting'; this.emit(); };
      es.onmessage=e=>{ try{ const j=JSON.parse(e.data); if(j.event && j.event!=='message') return; if(!j.message) return; this.add(JSON.parse(j.message)); }catch(err){} };
      this.es=es;
    }catch(e){ this.status='offline'; }
    this.emit();
  },
  localKey(){ return 'sent_'+(this.room||'_solo'); },
  loadLocal(){ (store.get(this.localKey(),[])||[]).forEach(m=>this.add(m,true)); },
  add(m,silent){ if(!m||!m.mid||this.seen.has(m.mid)) return; this.seen.add(m.mid); this.msgs.push(m); silent?this.emit():this.emit(m); },
  send(activity,value){
    const m={mid:uid()+Date.now().toString(36),a:activity,u:this.me.u,n:this.me.n||'익명',v:value,t:Date.now()};
    const mine=store.get(this.localKey(),[]); mine.push(m); store.set(this.localKey(),mine.slice(-400));
    this.add(m);
    if(this.room){
      try{ this.bc&&this.bc.postMessage(m); }catch(e){}
      fetch('https://ntfy.sh/'+this.topic(),{method:'POST',body:JSON.stringify(m)}).catch(()=>{ this.status='offline'; this.emit(); });
    }
    return m;
  },
  of(a){ return this.msgs.filter(m=>m.a===a); },
  latestPerUser(a){ const o=new Map(); this.of(a).sort((x,y)=>x.t-y.t).forEach(m=>o.set(m.u,m)); return [...o.values()]; },
  mine(a){ return this.latestPerUser(a).find(m=>m.u===this.me.u); },
  people(){ const o=new Map(); this.msgs.forEach(m=>o.set(m.u,m.n)); return o; },
  on(fn){ this.subs.add(fn); return ()=>this.subs.delete(fn); },
  emit(m){ this.subs.forEach(fn=>{ try{fn(m);}catch(e){console.error(e);} }); }
};

/* ---------- 라이브 활동 렌더러 ----------
   type: choice | multi | quiz | scale | sliders | scatter | text | zone */
function renderActivity(el, act, opts={}){
  const board=!!opts.board;
  el.classList.add('live');
  el.innerHTML=`<div class="live-head"><span class="tag">LIVE</span><span class="small muted">${esc(act.label||'함께 나누기')}</span><span class="cnt"></span></div>
    <div class="q">${esc(act.q)}</div>${act.hint&&!board?`<div class="small muted" style="margin:-6px 0 10px">${esc(act.hint)}</div>`:''}
    ${board?'':'<div class="input"></div>'}<div class="result"></div>`;
  const inp=$('.input',el), res=$('.result',el), cnt=$('.cnt',el);
  if(!board) buildInput(inp,act);
  const draw=()=>{
    const msgs=(act.type==='text'||act.type==='zone') ? LIVE.of(act.id).sort((a,b)=>a.t-b.t) : LIVE.latestPerUser(act.id);
    cnt.textContent=(LIVE.room?`방 ${LIVE.room} · `:'개인 모드 · ')+`응답 ${new Set(msgs.map(m=>m.u)).size}명`;
    drawResult(res,act,msgs,board);
  };
  draw(); const off=LIVE.on(m=>{ if(!el.isConnected){ off(); return; } if(!m||m.a===act.id) draw(); });
}
const sentNote='<span class="sent hidden">✓ 공유됨</span>';
function buildInput(inp,act){
  const mine=LIVE.mine(act.id);
  const shown=()=>{ const s=$('.sent',inp); if(s) s.classList.remove('hidden'); };
  if(act.type==='choice'||act.type==='quiz'){
    inp.innerHTML=`<div class="opts">${act.options.map((o,i)=>`<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
    const b=$$('.opt',inp); if(mine) b[mine.v]?.classList.add('sel');
    b.forEach(x=>x.onclick=()=>{ b.forEach(y=>y.classList.remove('sel')); x.classList.add('sel'); LIVE.send(act.id,+x.dataset.i); });
  } else if(act.type==='multi'){
    inp.innerHTML=`<div class="opts">${act.options.map((o,i)=>`<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="row" style="margin-top:10px"><button class="btn sm send">선택 공유하기</button>${sentNote}</div>`;
    const b=$$('.opt',inp); if(mine) mine.v.forEach(i=>b[i]?.classList.add('sel'));
    b.forEach(x=>x.onclick=()=>x.classList.toggle('sel'));
    $('.send',inp).onclick=()=>{ const v=b.filter(x=>x.classList.contains('sel')).map(x=>+x.dataset.i); if(!v.length) return toast('하나 이상 선택해 주세요'); LIVE.send(act.id,v); shown(); };
  } else if(act.type==='scale'){
    const mn=act.min??0,mx=act.max??10,v0=mine?mine.v:Math.round((mn+mx)/2);
    inp.innerHTML=`<div class="row"><span class="small">${esc(act.minLabel||mn)}</span><input type="range" min="${mn}" max="${mx}" value="${v0}" style="flex:1;min-width:140px"><span class="small">${esc(act.maxLabel||mx)}</span><b class="v" style="min-width:30px;text-align:center;font-size:1.3rem">${v0}</b><button class="btn sm send">공유</button>${sentNote}</div>`;
    const r=$('input',inp); r.oninput=()=>$('.v',inp).textContent=r.value;
    $('.send',inp).onclick=()=>{ LIVE.send(act.id,+r.value); shown(); };
  } else if(act.type==='sliders'){
    const labs=act.items, mx=act.max??10, v0=mine?mine.v:labs.map(()=>Math.round(mx/2));
    inp.innerHTML=labs.map((l,i)=>`<div class="slrow"><span>${esc(l)}</span><input type="range" min="0" max="${mx}" value="${v0[i]??0}" data-i="${i}"><b>${v0[i]??0}</b></div>`).join('')+`<div class="row" style="margin-top:8px"><button class="btn sm send">공유하기</button>${sentNote}</div>`;
    $$('input',inp).forEach(r=>r.oninput=()=>r.nextElementSibling.textContent=r.value);
    $('.send',inp).onclick=()=>{ LIVE.send(act.id,$$('input',inp).map(r=>+r.value)); shown(); };
  } else if(act.type==='scatter'){
    const v0=mine?mine.v:[5,5];
    inp.innerHTML=[act.x,act.y].map((l,i)=>`<div class="slrow"><span>${esc(l)}</span><input type="range" min="0" max="10" value="${v0[i]}"><b>${v0[i]}</b></div>`).join('')+`<div class="row" style="margin-top:8px"><button class="btn sm send">공유하기</button>${sentNote}</div>`;
    $$('input',inp).forEach(r=>r.oninput=()=>r.nextElementSibling.textContent=r.value);
    $('.send',inp).onclick=()=>{ LIVE.send(act.id,$$('input',inp).map(r=>+r.value)); shown(); };
  } else if(act.type==='text'){
    inp.innerHTML=`<div class="row"><input maxlength="${act.max||140}" placeholder="${esc(act.ph||'여기에 입력하세요')}" style="flex:1;min-width:200px"><button class="btn sm send">붙이기</button></div>`;
    const i=$('input',inp), go=()=>{ const v=i.value.trim(); if(!v) return; LIVE.send(act.id,v); i.value=''; };
    $('.send',inp).onclick=go; i.onkeydown=e=>{ if(e.key==='Enter') go(); };
  } else if(act.type==='zone'){
    inp.innerHTML=`<div class="row"><input maxlength="60" placeholder="${esc(act.ph||'항목')}" style="flex:1;min-width:180px"><select style="width:auto">${act.zones.map((z,i)=>`<option value="${i}">${esc(z)}</option>`).join('')}</select><button class="btn sm send">붙이기</button></div>`;
    const i=$('input',inp);
    $('.send',inp).onclick=()=>{ const v=i.value.trim(); if(!v) return; LIVE.send(act.id,{x:v,z:+$('select',inp).value}); i.value=''; };
  }
}
function empty(res,board){ res.innerHTML=`<div class="small muted">${board?'아직 응답이 없습니다. 수강생이 응답하면 바로 표시됩니다.':'첫 응답을 남겨 보세요. 같은 방 참여자의 응답이 실시간으로 여기에 모입니다.'}</div>`; }
const ZC=['#1baf7a','#2a78d6','#eda100','#e34948','#6250d6','#e87ba4'];
function drawResult(res,act,msgs,board){
  if(!msgs.length) return empty(res,board);
  const H=board?320:240;
  if(act.type==='choice'||act.type==='multi'||act.type==='quiz'){
    const counts=act.options.map(()=>0);
    msgs.forEach(m=>(Array.isArray(m.v)?m.v:[m.v]).forEach(i=>{ if(counts[i]!=null) counts[i]++; }));
    let extra='';
    if(act.type==='quiz'){ const ok=msgs.filter(m=>m.v===act.answer).length; extra=`<div class="row" style="margin-bottom:8px"><span class="bigstat">${Math.round(ok/msgs.length*100)}%</span><span>정답률 (${ok}/${msgs.length}) · 정답 <b>✓ ${esc(act.options[act.answer])}</b></span></div>${act.explain?`<div class="callout small" style="margin-bottom:8px">${esc(act.explain)}</div>`:''}`; }
    const colors=act.options.map((o,i)=> act.type==='quiz' ? (i===act.answer?'#0ca30c':'#c3c2b7') : (act.colors?act.colors[i]:SERIES[0]));
    res.innerHTML=extra+`<div style="height:${Math.max(130,act.options.length*(board?50:38)+30)}px"><canvas></canvas></div>`;
    chart($('canvas',res),{type:'bar',data:{labels:act.options.map(o=>o.length>34?o.slice(0,32)+'…':o),datasets:[{data:counts,backgroundColor:colors,borderRadius:4,barThickness:board?28:20}]},options:barOpts({horizontal:true,tip:c=>c.raw+'명'})});
  } else if(act.type==='scale'){
    const mn=act.min??0,mx=act.max??10,labels=[],counts=[];
    for(let i=mn;i<=mx;i++){ labels.push(String(i)); counts.push(0); }
    msgs.forEach(m=>counts[m.v-mn]++);
    const avg=msgs.reduce((s,m)=>s+m.v,0)/msgs.length, mine=LIVE.mine(act.id);
    res.innerHTML=`<div class="row"><span class="bigstat">${avg.toFixed(1)}</span><span class="muted">평균 (${msgs.length}명)${mine?` · 나: <b>${mine.v}</b>`:''}</span></div><div style="height:${H-60}px;margin-top:8px"><canvas></canvas></div>`;
    chart($('canvas',res),{type:'bar',data:{labels,datasets:[{data:counts,backgroundColor:labels.map(l=>mine&&+l===mine.v?'#1c2036':(act.color||'#6250d6')),borderRadius:4}]},options:barOpts({tip:c=>c.raw+'명'})});
  } else if(act.type==='sliders'){
    const labs=act.items, mx=act.max??10;
    const avg=labs.map((_,i)=>msgs.reduce((s,m)=>s+(m.v[i]||0),0)/msgs.length);
    const mine=LIVE.mine(act.id);
    if(act.chart==='bar'){
      res.innerHTML=`<div class="legend"><span><i style="background:#1c2036;border-radius:50%"></i>나</span><span>막대 = 참여자 평균 (${msgs.length}명)</span></div><div style="height:${H}px"><canvas></canvas></div>`;
      const ds=[{type:'bar',label:'평균',data:avg.map(v=>+v.toFixed(1)),backgroundColor:labs.map((_,i)=>SERIES[i%SERIES.length]),borderRadius:4,order:2}];
      if(mine) ds.push({type:'scatter',label:'나',data:mine.v.map((v,i)=>({x:labs[i],y:v})),backgroundColor:'#1c2036',borderColor:'#fff',borderWidth:2,pointRadius:6,order:1});
      chart($('canvas',res),{type:'bar',data:{labels:labs,datasets:ds},options:Object.assign(barOpts({max:mx}),{plugins:{legend:{display:false}}})});
    } else {
      res.innerHTML=`<div class="legend"><span><i style="background:#6250d6"></i>참여자 평균 (${msgs.length}명)</span>${mine?'<span><i style="background:#eb6834"></i>나</span>':''}</div><div style="height:${H+20}px"><canvas></canvas></div>`;
      const ds=[{label:'평균',data:avg.map(v=>+v.toFixed(1)),borderColor:'#6250d6',backgroundColor:'rgba(98,80,214,.18)',borderWidth:2,pointRadius:4,pointBackgroundColor:'#6250d6'}];
      if(mine) ds.push({label:'나',data:mine.v,borderColor:'#eb6834',backgroundColor:'rgba(235,104,52,.08)',borderWidth:2,borderDash:[5,4],pointRadius:4,pointBackgroundColor:'#eb6834'});
      chart($('canvas',res),{type:'radar',data:{labels:labs,datasets:ds},options:radarOpts(mx)});
    }
  } else if(act.type==='scatter'){
    const pts=msgs.map(m=>({x:m.v[0],y:m.v[1],n:m.n,me:m.u===LIVE.me.u}));
    res.innerHTML=`<div class="legend"><span><i style="background:#6250d6;border-radius:50%"></i>참여자</span><span><i style="background:#eb6834;border-radius:50%"></i>나</span>${act.quad?`<span class="muted">· ${esc(act.quad)}</span>`:''}</div><div style="height:${H+20}px"><canvas></canvas></div>`;
    chart($('canvas',res),{type:'scatter',data:{datasets:[{data:pts,backgroundColor:pts.map(p=>p.me?'#eb6834':'rgba(98,80,214,.75)'),borderColor:'#fff',borderWidth:2,pointRadius:board?9:7,pointHoverRadius:10}]},
      options:{plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.raw.n}: (${c.raw.x}, ${c.raw.y})`}}},scales:{x:{min:0,max:10,title:{display:true,text:act.x,font:{weight:700}},grid:{color:c=>c.tick.value===5?'#c3c2b7':GRID},ticks:{stepSize:1}},y:{min:0,max:10,title:{display:true,text:act.y,font:{weight:700}},grid:{color:c=>c.tick.value===5?'#c3c2b7':GRID},ticks:{stepSize:1}}}}});
  } else if(act.type==='text'){
    const list=msgs.slice(-(board?80:40)).reverse();
    res.innerHTML=`<div class="notes">${list.map(m=>`<div class="note" ${board?'style="font-size:1.05rem;max-width:320px"':''}>${esc(m.v)}<b>— ${esc(m.n)}</b></div>`).join('')}</div>`;
  } else if(act.type==='zone'){
    const by=act.zones.map((_,z)=>msgs.filter(m=>m.v&&m.v.z===z));
    res.innerHTML=`<div class="grid${Math.min(act.zones.length,3)}">${act.zones.map((z,i)=>`<div class="card flat" style="border-top:4px solid ${ZC[i%ZC.length]};padding:12px"><b class="small">${esc(z)} (${by[i].length})</b><div class="notes" style="margin-top:6px">${by[i].slice(-14).reverse().map(m=>`<div class="note">${esc(m.v.x)}<b>— ${esc(m.n)}</b></div>`).join('')}</div></div>`).join('')}</div>`;
  }
}

/* ---------- 도식 (SVG) ---------- */
function wrapText(t,max){ const words=String(t||'').split(/\s+/); const lines=[]; let cur='';
  words.forEach(w=>{ if((cur+' '+w).trim().length>max && cur){ lines.push(cur); cur=w; } else cur=(cur+' '+w).trim(); }); if(cur) lines.push(cur); return lines.slice(0,4); }
function boxText(x,y,lines,size=14,weight=600,fill='#1c2036'){ const lh=size*1.3, y0=y-(lines.length-1)*lh/2; return lines.map((l,i)=>`<text x="${x}" y="${y0+i*lh}" text-anchor="middle" dominant-baseline="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(l)}</text>`).join(''); }
function marker(id,color){ return `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="${color}"/></marker></defs>`; }
/* 순환(악순환/선순환) */
function cycleSVG(nodes,color,center){
  const n=nodes.length, W=640, H=n>4?470:430, cx=W/2, cy=H/2, rx=225, ry=n>4?165:150, mid='m'+uid();
  const pos=nodes.map((_,i)=>{ const a=-Math.PI/2+i*2*Math.PI/n; return [cx+rx*Math.cos(a), cy+ry*Math.sin(a)]; });
  let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">${marker(mid,color)}`;
  s+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-opacity=".25" stroke-width="2" stroke-dasharray="6 6"/>`;
  if(center) s+=boxText(cx,cy,wrapText(center,14),17,800,color);
  pos.forEach((p,i)=>{ const q=pos[(i+1)%n]; const dx=q[0]-p[0], dy=q[1]-p[1], L=Math.hypot(dx,dy), ux=dx/L, uy=dy/L, off=Math.min(78,L*0.33);
    s+=`<path d="M${p[0]+ux*off},${p[1]+uy*off} L${q[0]-ux*off},${q[1]-uy*off}" stroke="${color}" stroke-width="2.5" fill="none" marker-end="url(#${mid})"/>`; });
  pos.forEach((p,i)=>{ const nd=typeof nodes[i]==='string'?{h:nodes[i]}:nodes[i]; const lines=wrapText(nd.x||'',18); const bw=176, bh=34+lines.length*18;
    s+=`<rect x="${p[0]-bw/2}" y="${p[1]-bh/2}" width="${bw}" height="${bh}" rx="12" fill="#fff" stroke="${color}" stroke-width="2"/>`;
    s+=`<rect x="${p[0]-bw/2}" y="${p[1]-bh/2}" width="${bw}" height="22" rx="12" fill="${color}"/><rect x="${p[0]-bw/2}" y="${p[1]-bh/2+12}" width="${bw}" height="10" fill="${color}"/>`;
    s+=`<text x="${p[0]}" y="${p[1]-bh/2+12}" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="800" fill="#fff">${esc(nd.h)}</text>`;
    s+=boxText(p[0],p[1]+11,lines,12.5,600,'#1c2036'); });
  return s+'</svg>';
}
/* 깔때기/도미노 계단 (위가 넓고 아래가 좁음) */
function funnelSVG(levels,color,vals){
  const n=levels.length, W=640, rowH=54, H=n*rowH+20; let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  levels.forEach((l,i)=>{ const w1=600-i*(420/n), w2=600-(i+1)*(420/n), y=10+i*rowH, x1=(W-w1)/2, x2=(W-w2)/2;
    const op=(0.35+0.65*(i+1)/n).toFixed(2);
    s+=`<path d="M${x1},${y} L${x1+w1},${y} L${x2+w2},${y+rowH-4} L${x2},${y+rowH-4} Z" fill="${color}" fill-opacity="${op}"/>`;
    const v=vals&&vals[i]?' — '+vals[i]:''; const t=(l+v).length>46?(l+v).slice(0,45)+'…':(l+v);
    s+=`<text x="${W/2}" y="${y+rowH/2}" text-anchor="middle" dominant-baseline="middle" font-size="13.5" font-weight="700" fill="${i>n/2?'#fff':'#1c2036'}">${esc(t)}</text>`; });
  return s+'</svg>';
}
/* 2x2 매트릭스 */
function matrixSVG(q,xl,yl,color){
  const W=560,H=440; let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  const C=['#e1f5ed','#fdf3d9','#e5effb','#f3f2ee'];
  [[70,20],[310,20],[70,210],[310,210]].forEach((p,i)=>{ s+=`<rect x="${p[0]}" y="${p[1]}" width="236" height="186" rx="14" fill="${C[i]}" stroke="#fff" stroke-width="3"/>`;
    const it=q[i]||{}; s+=`<text x="${p[0]+118}" y="${p[1]+40}" text-anchor="middle" font-size="26">${esc(it.i||'')}</text>`+boxText(p[0]+118,p[1]+86,wrapText(it.h||'',14),15,800)+boxText(p[0]+118,p[1]+138,wrapText(it.x||'',22),11.5,500,'#52514e'); });
  s+=`<text x="300" y="${H-6}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#52514e">${esc(xl||'')} →</text><text x="18" y="210" text-anchor="middle" font-size="12.5" font-weight="700" fill="#52514e" transform="rotate(-90 18 210)">${esc(yl||'')} →</text>`;
  return s+'</svg>';
}
/* 가로 흐름 (단계) */
function flowSVG(steps,color){
  const n=steps.length, W=660, bw=Math.min(150,(W-20-(n-1)*22)/n), H=170, mid='f'+uid(); let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${marker(mid,color)}`;
  const tot=n*bw+(n-1)*22, x0=(W-tot)/2;
  steps.forEach((st,i)=>{ const it=typeof st==='string'?{h:st}:st, x=x0+i*(bw+22);
    s+=`<rect x="${x}" y="22" width="${bw}" height="124" rx="14" fill="#fff" stroke="${color}" stroke-width="2"/><circle cx="${x+bw/2}" cy="22" r="15" fill="${color}"/><text x="${x+bw/2}" y="23" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="800" fill="#fff">${i+1}</text>`;
    s+=(it.i?`<text x="${x+bw/2}" y="58" text-anchor="middle" font-size="22">${it.i}</text>`:'')+boxText(x+bw/2,it.i?92:72,wrapText(it.h,Math.max(6,Math.floor(bw/13))),13,800)+(it.x?boxText(x+bw/2,124,wrapText(it.x,Math.floor(bw/9)),10.5,500,'#52514e'):'');
    if(i<n-1) s+=`<path d="M${x+bw+3},84 L${x+bw+19},84" stroke="${color}" stroke-width="2.5" marker-end="url(#${mid})"/>`; });
  return s+'</svg>';
}
/* 바퀴 (N 영역) */
function wheelSVG(items,color,vals,max=10){
  const n=items.length, W=460, H=440, cx=230, cy=220, R=170; let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  s+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#faf9f5" stroke="${color}" stroke-width="2"/>`;
  for(let k=1;k<5;k++) s+=`<circle cx="${cx}" cy="${cy}" r="${R*k/5}" fill="none" stroke="${GRID}"/>`;
  items.forEach((t,i)=>{ const a0=-Math.PI/2+i*2*Math.PI/n, a1=a0+2*Math.PI/n;
    if(vals){ const r=R*Math.max(0,Math.min(max,vals[i]||0))/max; const large=0; s+=`<path d="M${cx},${cy} L${cx+r*Math.cos(a0)},${cy+r*Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx+r*Math.cos(a1)},${cy+r*Math.sin(a1)} Z" fill="${SERIES[i%SERIES.length]}" fill-opacity=".75"/>`; }
    s+=`<line x1="${cx}" y1="${cy}" x2="${cx+R*Math.cos(a0)}" y2="${cy+R*Math.sin(a0)}" stroke="#c3c2b7"/>`;
    const am=(a0+a1)/2, lx=cx+(R+0)*.78*Math.cos(am), ly=cy+(R+0)*.78*Math.sin(am);
    s+=boxText(lx,ly,wrapText(t,7),11.5,800,'#1c2036'); if(vals) s+=`<text x="${lx}" y="${ly+24}" text-anchor="middle" font-size="11" fill="#52514e">${vals[i]??0}</text>`; });
  return s+'</svg>';
}
/* 피라미드 */
function pyramidSVG(levels,color){
  const n=levels.length, W=600, H=n*62+20; let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  levels.forEach((l,i)=>{ const it=typeof l==='string'?{h:l}:l, top=10+i*62, wt=80+i*(440/n), wb=80+(i+1)*(440/n);
    s+=`<path d="M${(W-wt)/2},${top} L${(W+wt)/2},${top} L${(W+wb)/2},${top+58} L${(W-wb)/2},${top+58} Z" fill="${color}" fill-opacity="${(1-i*0.6/n).toFixed(2)}"/>`;
    s+=boxText(W/2,top+(it.x?22:30),[it.h],14,800,'#fff')+(it.x?boxText(W/2,top+42,[it.x],11,500,'#fff'):''); });
  return s+'</svg>';
}
function diagram(b,color){
  color=b.color||color||'#2e3360';
  if(b.id==='cycle') return cycleSVG(b.nodes,color,b.center);
  if(b.id==='funnel') return funnelSVG(b.levels,color);
  if(b.id==='matrix') return matrixSVG(b.q,b.xl,b.yl,color);
  if(b.id==='flow') return flowSVG(b.steps,color);
  if(b.id==='wheel') return wheelSVG(b.items,color,b.vals);
  if(b.id==='pyramid') return pyramidSVG(b.levels,color);
  return '';
}

/* ---------- 상단바 · 방 참여 · 푸터 ---------- */
function chLabel(c){ return c.tag || (c.no===0?'서론':(c.last?'종합':`${c.no}장`)); }
function topbar(active){
  const bar=document.createElement('header'); bar.className='topbar';
  bar.innerHTML=`<div class="wrap">
    <a class="brand" href="index.html"><span class="logo" style="font-size:20px;display:grid;place-items:center">${P.logo||'🎯'}</span><span>${esc(P.name||'HR PROGRAM')}<small>${esc(P.ko||'')}</small></span></a>
    <nav class="topnav">
      <a href="index.html" class="${active==='home'?'on':''}">홈</a>
      <a href="lesson.html?ch=0" class="${active==='lesson'?'on':''}">챕터 실습</a>
      <a href="my.html" class="${active==='my'?'on':''}">${esc(P.myName||'나의 실천 노트')}</a>
      <a href="board.html" class="${active==='board'?'on':''}">강사 보드</a>
      <button class="roomchip off" id="roomchip"><span class="dot"></span><span class="lbl">방 참여</span></button>
    </nav></div>`;
  document.body.prepend(bar);
  const chip=$('#roomchip');
  const upd=()=>{ chip.classList.toggle('off',!LIVE.room); $('.dot',chip).classList.toggle('live',LIVE.status==='live'); $('.lbl',chip).textContent=LIVE.room?`${LIVE.room} · ${LIVE.me.n||'닉네임?'}`:'방 참여'; };
  LIVE.on(upd); upd(); chip.onclick=()=>joinModal();
}
function joinModal(force){
  const m=document.createElement('div'); m.className='modal';
  m.innerHTML=`<div class="box"><div class="kicker">LIVE ROOM</div><h2>실시간 수업 참여</h2>
   <p class="small muted">강사가 알려준 방 코드와 닉네임을 입력하면 투표·척도·포스트잇 응답이 같은 방 참여자들과 실시간으로 공유됩니다. 개인 워크시트는 공유되지 않고 내 브라우저에만 저장됩니다.</p>
   <label>방 코드</label><input id="jr" placeholder="예: ${esc((P.roomPrefix||'H')+'7A2B')}" value="${esc(LIVE.room)}" style="text-transform:uppercase;margin:4px 0 10px">
   <label>닉네임 (실명 대신 별명 권장)</label><input id="jn" placeholder="예: 후안샘" value="${esc(LIVE.me.n)}" maxlength="16" style="margin:4px 0 16px">
   <div class="row"><button class="btn" id="jok">참여하기</button><button class="btn ghost" id="jsolo">혼자 실습 (개인 모드)</button></div></div>`;
  document.body.appendChild(m);
  $('#jok',m).onclick=()=>{ const r=$('#jr',m).value.trim(), n=$('#jn',m).value.trim(); if(!r||!n) return toast('방 코드와 닉네임을 입력해 주세요'); LIVE.setNick(n); LIVE.setRoom(r); m.remove(); toast(`방 ${LIVE.room}에 참여했습니다`); };
  $('#jsolo',m).onclick=()=>{ LIVE.setNick($('#jn',m).value.trim()); LIVE.setRoom(''); m.remove(); };
  if(!force) m.onclick=e=>{ if(e.target===m) m.remove(); };
}
function initRoomFromURL(){
  const r=new URLSearchParams(location.search).get('room');
  if(r){ LIVE.room=r.toUpperCase(); store.set('room',LIVE.room); } else LIVE.room=store.get('room','')||'';
  LIVE.connect();
  if(r && !LIVE.me.n) setTimeout(()=>joinModal(true),300);
}
function footer(){ const f=document.createElement('div');
  f.innerHTML=`${P.safety?`<p class="safety">${P.safety}</p>`:''}<div class="footer">${esc(P.name||'')} · ${esc(P.ko||'')} — 다인에듀(다인원격평생교육직업학원) HR 프로그램 · 교재: <i>${esc(P.book||'')}</i>${P.author?` (${esc(P.author)})`:''} 의 구조와 개념을 바탕으로 수업용으로 재구성·요약</div>`;
  document.body.appendChild(f); }

window.SK={$,$$,esc,SERIES,GRID,AXIS,store,uid,today,chart,gridOpt,radarOpts,barOpts,toast,LIVE,renderActivity,topbar,joinModal,initRoomFromURL,footer,diagram,cycleSVG,funnelSVG,matrixSVG,flowSVG,wheelSVG,pyramidSVG,wrapText,boxText,chLabel,P};
})();
