/* 다인에듀 HR 프로그램 — 데이터 기반 개인 실습 도구 (기록은 각자 브라우저 localStorage 에만 저장)
   블록 예: {t:'tool', tool:'form', id:'c1-goal', title:'…', desc:'…', fields:[{k:'a',l:'질문',ph:'예시',ta:1}]}
   tool: form | rate | check | matrix | rank | table | tracker | timer | cascade | scripts | pledge | (PROGRAM.customTools) */
(function(){
'use strict';
const {$,$$,esc,store,chart,radarOpts,barOpts,toast,today,GRID,SERIES,funnelSVG,wheelSVG,P} = SK;

function frame(el,b,tag){
  el.className='tool';
  el.innerHTML=`<div class="tool-head"><span class="tag">${tag||'MY WORK'}</span><h3>${esc(b.title||'')}</h3><span class="saved hidden" style="margin-left:auto">✓ 저장됨</span></div>${b.desc?`<p class="small muted" style="margin-top:0">${b.desc}</p>`:''}<div class="tb"></div>`;
  return $('.tb',el);
}
function flash(el){ const s=$('.saved',el); if(!s) return; s.classList.remove('hidden'); clearTimeout(s._t); s._t=setTimeout(()=>s.classList.add('hidden'),1400); }
const K=b=>'tool_'+b.id;
function bind(root,key,onChange){
  const st=store.get(key,{});
  $$('[data-k]',root).forEach(i=>{
    const k=i.dataset.k;
    if(st[k]!=null){ if(i.type==='checkbox') i.checked=!!st[k]; else i.value=st[k]; }
    const out=i.type==='range'?root.querySelector(`[data-o="${k}"]`):null; if(out) out.textContent=i.value;
    const h=()=>{ const s=store.get(key,{}); s[k]= i.type==='checkbox'?i.checked:(i.type==='range'||i.type==='number'?+i.value:i.value); s._t=Date.now(); store.set(key,s); if(out) out.textContent=i.value; flash(root.closest('.tool')); onChange&&onChange(s); };
    i.addEventListener('input',h); if(i.tagName==='SELECT'||i.type==='checkbox') i.addEventListener('change',h);
  });
  onChange&&onChange(st); return st;
}
const fld=(k,label,ph,ta)=>`<div class="field"><label>${esc(label)}</label>${ta?`<textarea data-k="${k}" placeholder="${esc(ph||'')}"></textarea>`:`<input data-k="${k}" placeholder="${esc(ph||'')}">`}</div>`;
const rng=(k,label,min=0,max=10,v)=>`<div class="slrow"><span>${esc(label)}</span><input type="range" min="${min}" max="${max}" value="${v??Math.round((min+max)/2)}" data-k="${k}"><b data-o="${k}"></b></div>`;
function levelOf(levels,val){ let o=null; (levels||[]).forEach(l=>{ if(val>=l[0]) o=l; }); return o; }

const T={};

/* 서술형 워크시트 */
T.form=(el,b)=>{
  const body=frame(el,b);
  const f=b.fields.map(x=>fld(x.k,x.l,x.ph,x.ta)).join('');
  body.innerHTML=b.cols===2?`<div class="grid2">${f}</div>`:f;
  if(b.after) body.insertAdjacentHTML('beforeend',`<div class="callout small" style="margin-top:8px">${b.after}</div>`);
  bind(body,K(b));
};

/* 자기 평가 슬라이더 → 레이더/막대/바퀴 + 해석 */
T.rate=(el,b)=>{
  const body=frame(el,b,'SELF CHECK'), mx=b.max||10, pair=b.pair; if(b.items.some(t=>t.length>9)) body.classList.add('lk');
  const head=pair?`<div class="small muted" style="margin-bottom:6px">각 항목마다 <b>${esc(pair[0])}</b>와 <b>${esc(pair[1])}</b>를 표시하세요.</div>`:'';
  const rows=b.items.map((it,i)=> pair? `<div style="margin-bottom:6px"><b class="small">${esc(it)}</b>${rng('a'+i,pair[0],0,mx,Math.round(mx/2))}${rng('b'+i,pair[1],0,mx,Math.round(mx*0.8))}</div>` : rng('a'+i,it,0,mx,Math.round(mx/2))).join('');
  body.innerHTML=`<div class="grid2"><div>${head}${rows}</div><div><div class="chart" style="height:${b.chart==='wheel'?380:300}px">${b.chart==='wheel'?'<div class="wh"></div>':'<canvas></canvas>'}</div><div class="result-box small rr"></div></div></div>`;
  bind(body,K(b),s=>{
    const a=b.items.map((_,i)=>s['a'+i]??Math.round(mx/2)), bb=pair?b.items.map((_,i)=>s['b'+i]??Math.round(mx*0.8)):null;
    const short=b.items.map(t=>t.length>14?t.slice(0,13)+'…':t);
    if(b.chart==='wheel'){ $('.wh',body).innerHTML=wheelSVG(short,getComputedStyle(document.documentElement).getPropertyValue('--emo')||'#2e3360',a,mx); }
    else if(b.chart==='bar'){ const ds=[{label:pair?pair[0]:'나',data:a,backgroundColor:SERIES[0],borderRadius:4}]; if(pair) ds.push({label:pair[1],data:bb,backgroundColor:SERIES[1],borderRadius:4});
      chart($('canvas',body),{type:'bar',data:{labels:short,datasets:ds},options:barOpts({max:mx,horizontal:true,legend:!!pair})}); }
    else { const ds=[{label:pair?pair[0]:'나',data:a,borderColor:SERIES[0],backgroundColor:'rgba(42,120,214,.18)',borderWidth:2,pointRadius:3}]; if(pair) ds.push({label:pair[1],data:bb,borderColor:SERIES[1],backgroundColor:'rgba(235,104,52,.08)',borderDash:[5,4],borderWidth:2,pointRadius:3});
      chart($('canvas',body),{type:'radar',data:{labels:short,datasets:ds},options:radarOpts(mx,{plugins:{legend:{display:!!pair,position:'bottom'}}})}); }
    const avg=a.reduce((x,y)=>x+y,0)/a.length, pct=Math.round(avg/mx*100);
    const lo=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]).slice(0,2).map(x=>b.items[x[1]]);
    const hi=a.map((v,i)=>[v,i]).sort((x,y)=>y[0]-x[0]).slice(0,2).map(x=>b.items[x[1]]);
    const lv=levelOf(b.levels,pct);
    let gap=''; if(pair){ const g=b.items.map((t,i)=>[bb[i]-a[i],t]).sort((x,y)=>y[0]-x[0])[0]; if(g&&g[0]>0) gap=`<div>📈 가장 큰 격차: <b>${esc(g[1])}</b> (+${g[0]})</div>`; }
    $('.rr',body).innerHTML=`<div><span class="bigstat" style="font-size:1.6rem">${pct}%</span> <span class="muted">평균 ${avg.toFixed(1)} / ${mx}</span></div>${lv?`<div style="margin:4px 0"><b>${esc(lv[1])}</b> — ${esc(lv[2]||'')}</div>`:''}<div>${b.hi||'💪 강점'}: ${hi.map(esc).join(', ')}</div><div>${b.lo||'🎯 키울 곳'}: ${lo.map(esc).join(', ')}</div>${gap}`;
  });
};

/* 체크리스트 → 점수 게이지 */
T.check=(el,b)=>{
  const body=frame(el,b,'CHECKLIST');
  body.innerHTML=b.items.map((it,i)=>`<label style="display:flex;gap:10px;align-items:flex-start;margin:6px 0;font-weight:500"><input type="checkbox" data-k="c${i}" style="margin-top:4px"> <span>${esc(it)}</span></label>`).join('')+`<div class="gauge" style="margin-top:10px"><span></span></div><div class="result-box small rr"></div>`;
  bind(body,K(b),s=>{ const n=b.items.filter((_,i)=>s['c'+i]).length, pct=Math.round(n/b.items.length*100);
    $('.gauge>span',body).style.width=pct+'%';
    const lv=levelOf(b.levels,n);
    $('.rr',body).innerHTML=`<b>${n} / ${b.items.length}개</b>${lv?` — <b>${esc(lv[1])}</b> ${esc(lv[2]||'')}`:''}`; });
};

/* 2×2 매트릭스 — 항목을 두 축으로 배치 */
T.matrix=(el,b)=>{
  const body=frame(el,b,'MATRIX'), key=K(b);
  const q=b.quads; // [좌상, 우상, 좌하, 우하]
  body.innerHTML=`<div class="row"><input class="nm" placeholder="${esc(b.ph||'항목 이름')}" style="flex:1;min-width:180px"></div>
   <div class="slrow"><span>${esc(b.x)}</span><input type="range" min="0" max="10" value="5" class="xx"><b class="xo">5</b></div>
   <div class="slrow"><span>${esc(b.y)}</span><input type="range" min="0" max="10" value="5" class="yy"><b class="yo">5</b></div>
   <button class="btn sm add">＋ 매트릭스에 놓기</button>
   <div class="grid2" style="margin-top:12px;align-items:start"><div class="chart" style="height:320px"><canvas></canvas></div><div class="mx-q"></div></div>`;
  const xx=$('.xx',body), yy=$('.yy',body); xx.oninput=()=>$('.xo',body).textContent=xx.value; yy.oninput=()=>$('.yo',body).textContent=yy.value;
  const quad=(x,y)=> y>=5 ? (x>=5?1:0) : (x>=5?3:2);
  const draw=()=>{ const st=store.get(key,{items:[]}), it=st.items||[];
    chart($('canvas',body),{type:'scatter',data:{datasets:[{data:it.map(o=>({x:o.x,y:o.y,n:o.n})),backgroundColor:it.map(o=>SERIES[quad(o.x,o.y)]),pointRadius:8,borderColor:'#fff',borderWidth:2}]},
      options:{plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>c.raw.n}}},scales:{x:{min:0,max:10,title:{display:true,text:b.x,font:{weight:700}},grid:{color:c=>c.tick.value===5?'#8a8c99':GRID}},y:{min:0,max:10,title:{display:true,text:b.y,font:{weight:700}},grid:{color:c=>c.tick.value===5?'#8a8c99':GRID}}}}});
    $('.mx-q',body).innerHTML=q.map((name,i)=>`<div><b>${esc(name)}</b>${it.map((o,j)=>[o,j]).filter(([o])=>quad(o.x,o.y)===i).map(([o,j])=>`<span class="chipx">${esc(o.n)}<button data-j="${j}" title="삭제">×</button></span>`).join('')||'<span class="tiny muted">—</span>'}</div>`).join('')+(b.after?`<div style="grid-column:1/-1;background:none;padding:0;min-height:0" class="small muted">${b.after}</div>`:'');
    $$('.mx-q button',body).forEach(x=>x.onclick=()=>{ const s=store.get(key,{items:[]}); s.items.splice(+x.dataset.j,1); store.set(key,s); draw(); });
  };
  $('.add',body).onclick=()=>{ const n=$('.nm',body).value.trim(); if(!n) return toast('항목 이름을 입력해 주세요'); const s=store.get(key,{items:[]}); s.items=s.items||[]; s.items.push({n,x:+xx.value,y:+yy.value}); s._t=Date.now(); store.set(key,s); $('.nm',body).value=''; flash(el); draw(); };
  draw();
};

/* 순위 매기기 — 항목 × 기준 점수 → 합계 정렬 */
T.rank=(el,b)=>{
  const body=frame(el,b,'RANKING'), n=b.rows||5, cr=b.criteria||['점수'];
  body.innerHTML=`<div class="rk-row tiny muted" style="--n:${cr.length}"><span>${esc(b.itemLabel||'항목')}</span>${cr.map(c=>`<span style="text-align:center">${esc(c)}</span>`).join('')}<span style="text-align:center">합계</span></div>`+
    Array.from({length:n},(_,i)=>`<div class="rk-row" style="--n:${cr.length}"><input data-k="n${i}" placeholder="${esc((b.ph&&b.ph[i])||'항목 '+(i+1))}">${cr.map((c,j)=>`<input type="number" min="0" max="${b.max||10}" data-k="s${i}_${j}" placeholder="0">`).join('')}<b class="tot" style="text-align:center">0</b></div>`).join('')+
    `<div class="chart" style="height:${n*34+50}px;margin-top:8px"><canvas></canvas></div><div class="result-box small rr"></div>`;
  bind(body,K(b),s=>{ const rows=[]; for(let i=0;i<n;i++){ const t=cr.reduce((a,_,j)=>a+(+s[`s${i}_${j}`]||0),0); $$('.tot',body)[i].textContent=t; if(s['n'+i]) rows.push([s['n'+i],t]); }
    rows.sort((a,c)=>c[1]-a[1]);
    chart($('canvas',body),{type:'bar',data:{labels:rows.map(r=>r[0]),datasets:[{data:rows.map(r=>r[1]),backgroundColor:rows.map((_,i)=>i===0?'#eb6834':'#2a78d6'),borderRadius:4}]},options:barOpts({horizontal:true})});
    $('.rr',body).innerHTML=rows.length?`🥇 1순위: <b>${esc(rows[0][0])}</b> (${rows[0][1]}점)${b.after?` — ${b.after}`:''}`:'항목과 점수를 입력하면 자동으로 순위가 매겨집니다.'; });
};

/* 표 워크시트 */
T.table=(el,b)=>{
  const body=frame(el,b,'WORKSHEET'), n=b.rows||5;
  body.innerHTML=`<div style="overflow-x:auto"><table class="tbl"><tr>${b.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr>${Array.from({length:n},(_,i)=>`<tr>${b.cols.map((c,j)=>`<td style="padding:4px"><input data-k="r${i}c${j}" placeholder="${esc(i===0&&b.ph?b.ph[j]||'':'')}" style="min-width:110px"></td>`).join('')}</tr>`).join('')}</table></div>${b.after?`<div class="callout small" style="margin-top:8px">${b.after}</div>`:''}`;
  bind(body,K(b));
};

/* 습관 트래커 */
T.tracker=(el,b)=>{
  const body=frame(el,b,'TRACKER'), key=K(b), days=b.days||21, hs=b.habits||[];
  const editable=!hs.length, nH=editable?(b.n||3):hs.length;
  body.innerHTML=`${editable?`<div class="grid3">${Array.from({length:nH},(_,i)=>`<input data-k="h${i}" placeholder="${esc((b.ph&&b.ph[i])||'습관 '+(i+1))}">`).join('')}</div>`:''}
   <div class="trk" style="margin-top:10px"><table></table></div><div class="chart" style="height:${nH*36+50}px;margin-top:10px"><canvas></canvas></div><div class="small muted">칸을 누르면 ✓ 표시됩니다. 하루 1칸 = 1일차.</div>`;
  const draw=()=>{ const s=store.get(key,{}); const names=Array.from({length:nH},(_,i)=>editable?(s['h'+i]||`습관 ${i+1}`):hs[i]);
    $('table',body).innerHTML=`<tr><th class="hb">${esc(b.label||'실천 항목')}</th>${Array.from({length:days},(_,d)=>`<th>${d+1}</th>`).join('')}</tr>`+names.map((nm,i)=>`<tr><th class="hb">${esc(nm)}</th>${Array.from({length:days},(_,d)=>`<td data-i="${i}" data-d="${d}" class="${s[`g${i}_${d}`]?'on':''}">${s[`g${i}_${d}`]?'✓':''}</td>`).join('')}</tr>`).join('');
    $$('td',body).forEach(td=>td.onclick=()=>{ const st=store.get(key,{}); const k=`g${td.dataset.i}_${td.dataset.d}`; st[k]=!st[k]; st._t=Date.now(); store.set(key,st); flash(el); draw(); });
    const pct=names.map((_,i)=>Math.round(Array.from({length:days},(_,d)=>s[`g${i}_${d}`]?1:0).reduce((a,c)=>a+c,0)/days*100));
    chart($('canvas',body),{type:'bar',data:{labels:names,datasets:[{data:pct,backgroundColor:SERIES.slice(0,nH),borderRadius:4}]},options:barOpts({horizontal:true,max:100,tip:c=>c.raw+'% 달성'})});
  };
  if(editable) bind(body,key,()=>draw()); else draw();
};

/* 집중 타이머 + 세션 기록 */
T.timer=(el,b)=>{
  const body=frame(el,b,'FOCUS TIMER'), key=K(b), pre=b.presets||[25,50,90];
  body.innerHTML=`<div class="grid2"><div><div class="timer-face">${String(pre[0]).padStart(2,'0')}:00</div>
    <div class="row" style="justify-content:center">${pre.map(m=>`<button class="btn ghost sm pm" data-m="${m}">${m}분</button>`).join('')}</div>
    <input class="tn" placeholder="${esc(b.ph||'이번 세션의 단 하나의 과제')}" style="margin:10px 0">
    <div class="row" style="justify-content:center"><button class="btn st">▶ 시작</button><button class="btn ghost rs">■ 중지·기록</button></div></div>
    <div><div class="chart" style="height:230px"><canvas></canvas></div><div class="result-box small rr"></div></div></div>`;
  let sec=pre[0]*60, total=sec, iv=null, start=0;
  const face=$('.timer-face',body), show=()=>face.textContent=`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
  const log=(mins)=>{ if(mins<1) return; const s=store.get(key,{log:[]}); s.log=s.log||[]; s.log.push({d:today(),m:mins,t:$('.tn',body).value.trim()}); s._t=Date.now(); store.set(key,s); flash(el); draw(); toast(`${mins}분 세션을 기록했습니다`); };
  $$('.pm',body).forEach(x=>x.onclick=()=>{ if(iv) return; sec=total=+x.dataset.m*60; show(); });
  $('.st',body).onclick=()=>{ if(iv) return; start=Date.now(); iv=setInterval(()=>{ sec--; show(); if(sec<=0){ clearInterval(iv); iv=null; log(Math.round(total/60)); sec=total; show(); try{ new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=').play(); }catch(e){} } },1000); };
  $('.rs',body).onclick=()=>{ if(!iv) return; clearInterval(iv); iv=null; log(Math.round((total-sec)/60)); sec=total; show(); };
  const draw=()=>{ const s=store.get(key,{log:[]}), L=s.log||[]; const ds=[]; for(let i=13;i>=0;i--){ const d=new Date(Date.now()-i*864e5); ds.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')); }
    const v=ds.map(d=>L.filter(x=>x.d===d).reduce((a,x)=>a+x.m,0));
    chart($('canvas',body),{type:'bar',data:{labels:ds.map(d=>d.slice(5)),datasets:[{data:v,backgroundColor:'#2a78d6',borderRadius:4}]},options:barOpts({tip:c=>c.raw+'분'})});
    const tot=L.reduce((a,x)=>a+x.m,0); $('.rr',body).innerHTML=`누적 <b>${L.length}회 · ${Math.floor(tot/60)}시간 ${tot%60}분</b>${L.length?`<div class="tiny muted">최근: ${esc(L[L.length-1].t||'(과제 미입력)')} · ${L[L.length-1].m}분</div>`:''}`; };
  draw();
};

/* 목표 계단 (깔때기) */
T.cascade=(el,b)=>{
  const body=frame(el,b,'GOAL CASCADE');
  body.innerHTML=`<div class="grid2"><div>${b.levels.map((l,i)=>fld('l'+i,l.h,l.ph)).join('')}</div><div class="fv"></div></div>`;
  bind(body,K(b),s=>{ $('.fv',body).innerHTML=funnelSVG(b.levels.map(l=>l.h.replace(/\s*\(.*\)$/,'')),getComputedStyle(document.documentElement).getPropertyValue('--emo').trim()||'#2e3360',b.levels.map((_,i)=>s['l'+i]||'')); });
};

/* 상황 대응 스크립트 연습 */
T.scripts=(el,b)=>{
  const body=frame(el,b,'ROLE PLAY');
  body.innerHTML=`<div class="flip">${b.items.map((it,i)=>`<div class="fc"><b>🎬 ${esc(it.s)}</b>${fld('r'+i,'나라면 이렇게 말하겠다','',1)}<button class="btn ghost sm rv">모범 대응 보기</button><div class="ans">${it.bad?`<div class="bad small">✗ 피할 반응: ${esc(it.bad)}</div>`:''}<div class="good small">✓ 추천 대응: ${esc(it.good)}</div>${it.tip?`<div class="tiny muted">💡 ${esc(it.tip)}</div>`:''}</div></div>`).join('')}</div>`;
  $$('.rv',body).forEach(x=>x.onclick=()=>x.parentElement.classList.toggle('open'));
  bind(body,K(b));
};

/* 실천 다짐 */
T.pledge=(el,b)=>{
  const body=frame(el,b,'MY PLEDGE');
  body.innerHTML=(b.fields||[{k:'p1',l:'내가 앞으로 4주 동안 실천할 한 가지'},{k:'p2',l:'언제·어디서 할 것인가'},{k:'p3',l:'나를 도와줄 사람 / 확인 방법'}]).map(x=>fld(x.k,x.l,x.ph,x.ta)).join('')+`<div class="row"><a class="btn sm" href="my.html#cert">🎓 나의 실천 노트 · 수료증 보기</a></div>`;
  bind(body,K(b));
};


/* 리커트 자가진단 — 영역(group)별 문항 합계 → 영역 막대 + 총점 해석 */
T.likert=(el,b)=>{
  const body=frame(el,b,'ASSESSMENT'); body.classList.add('lk'); const mx=b.max||4, sc=b.scale||['전혀 아니다','가끔','보통','자주','항상'];
  body.innerHTML=`<div class="small muted" style="margin-bottom:8px">0 = ${esc(sc[0])} … ${mx} = ${esc(sc[sc.length-1])}</div>`+b.groups.map((g,gi)=>`<div style="margin:10px 0"><b>${esc(g.h)}</b>${g.items.map((it,i)=>rng(`g${gi}_${i}`,it,0,mx,0)).join('')}</div>`).join('')+`<div class="grid2" style="margin-top:10px"><div class="chart" style="height:${b.groups.length*44+60}px"><canvas></canvas></div><div class="result-box small rr"></div></div>`;
  bind(body,K(b),s=>{
    const tot=b.groups.map((g,gi)=>g.items.reduce((a,_,i)=>a+(+s[`g${gi}_${i}`]||0),0)), max=b.groups.map(g=>g.items.length*mx), all=tot.reduce((a,c)=>a+c,0), allMax=max.reduce((a,c)=>a+c,0);
    chart($('canvas',body),{type:'bar',data:{labels:b.groups.map(g=>g.short||g.h),datasets:[{data:tot.map((t,i)=>Math.round(t/max[i]*100)),backgroundColor:tot.map((t,i)=>{const p=t/max[i]; return p>=.75?'#d03b3b':p>=.5?'#eb6834':p>=.25?'#eda100':'#1baf7a';}),borderRadius:4}]},options:barOpts({horizontal:true,max:100,tip:c=>c.raw+'%'})});
    const band=(pct)=>levelOf(b.bands||[[0,'영향 적음'],[25,'일부 영향'],[50,'뚜렷한 영향'],[75,'큰 영향']],pct);
    const pct=Math.round(all/allMax*100), lv=levelOf(b.levels,pct);
    $('.rr',body).innerHTML=`<div><span class="bigstat" style="font-size:1.6rem">${all}</span> <span class="muted">/ ${allMax}점 (${pct}%)</span></div>${lv?`<div style="margin:4px 0"><b>${esc(lv[1])}</b> — ${esc(lv[2]||'')}</div>`:''}`+b.groups.map((g,i)=>{ const p=Math.round(tot[i]/max[i]*100), l=band(p); return `<div>${esc(g.short||g.h)}: <b>${tot[i]}/${max[i]}</b> · ${esc(l?l[1]:'')}</div>`; }).join('');
  });
};

window.TOOLS=Object.assign(T,(P.customTools||{}));
window.TOOLKIT={frame,flash,bind,fld,rng,K,levelOf};
})();
