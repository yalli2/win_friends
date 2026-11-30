/* 다인에듀 HR 프로그램 — 챕터 페이지 렌더러 */
(function(){
const {$,$$,esc,store,renderActivity,topbar,initRoomFromURL,footer,diagram,chLabel,P} = SK;
topbar('lesson'); initRoomFromURL();
const p=new URLSearchParams(location.search);
let no=Math.max(0,Math.min(CHAPTERS.length-1,+(p.get('ch')||0)));
const ch=CHAPTERS[no];
document.title=`${chLabel(ch)} ${ch.title} · ${P.name}`;
const root=document.documentElement.style;
root.setProperty('--emo',ch.color||P.deep); root.setProperty('--emo-soft',ch.soft||'#eef0fb');
let sec=Math.max(0,Math.min(ch.sections.length-1,+(p.get('s')||store.get('sec_'+no,0))));
const app=$('#app');
app.innerHTML=`<div class="chhead"><div class="wrap">
  <div class="row" style="justify-content:space-between"><div class="kicker">${esc(chLabel(ch))} · ${esc(ch.en||P.name)}</div>
  <select id="chsel" style="width:auto;background:rgba(255,255,255,.95);padding:6px 10px;max-width:100%">${CHAPTERS.map((c,i)=>`<option value="${i}" ${i===no?'selected':''}>${esc(chLabel(c))} ${c.face||''} ${esc(c.title)}</option>`).join('')}</select></div>
  <h1>${ch.face||''} ${esc(ch.title)}</h1><div style="opacity:.92;font-weight:600">${esc(ch.sub||'')}</div>
  ${ch.goal?`<p style="opacity:.85;max-width:760px;margin:.6em 0 0" class="small">🎯 ${esc(ch.goal)}</p>`:''}</div></div>
  <div class="wrap"><div class="chnav" id="nav"></div><div id="body"></div><div class="sec-foot"><button class="btn ghost" id="prev">← 이전</button><button class="btn" id="next">다음 →</button></div></div>`;
$('#chsel').onchange=e=>location.href='lesson.html?ch='+e.target.value;
const nav=$('#nav');
nav.innerHTML=ch.sections.map((s,i)=>`<button data-i="${i}"><span class="n">${i+1}</span>${esc(s.title)}</button>`).join('');
$$('button',nav).forEach(b=>b.onclick=()=>go(+b.dataset.i));
function block(b){
  const d=document.createElement('div');
  if(b.t==='p'){ d.innerHTML=(b.h?`<h3 style="margin-top:22px">${esc(b.h)}</h3>`:'')+`<p>${b.x}</p>`; }
  else if(b.t==='key'){ d.className='keymsg'; d.textContent='🔑 '+b.x; }
  else if(b.t==='quote'){ d.className='quote-box'; d.innerHTML=b.x; }
  else if(b.t==='callout'){ d.className='callout small'; d.style.margin='12px 0'; d.innerHTML=b.x; }
  else if(b.t==='cards'){ d.className='blk-cards'; d.innerHTML=b.items.map(i=>`<div class="it"><div class="ic">${i.i||'•'}</div><h4>${esc(i.h)}</h4><p>${esc(i.x)}</p></div>`).join(''); }
  else if(b.t==='table'){ d.innerHTML=`<div style="overflow-x:auto"><table class="tbl"><tr>${b.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${b.rows.map(r=>`<tr>${r.map((c,i)=>`<td>${i===0?'<b>'+esc(c)+'</b>':esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`; }
  else if(b.t==='steps'){ d.innerHTML=(b.h?`<h3 style="margin-top:18px">${esc(b.h)}</h3>`:'')+`<ol class="steps">${b.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`; }
  else if(b.t==='qs'){ d.innerHTML=(b.h?`<h3 style="margin-top:18px">${esc(b.h)}</h3>`:'')+`<div class="qs">${b.items.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`; }
  else if(b.t==='case'){ d.className='case'; d.innerHTML=`<b>📖 ${esc(b.h)}</b><div>${esc(b.x)}</div>`; }
  else if(b.t==='diagram'){ d.className='diagram'; d.innerHTML=diagram(b,ch.color)+(b.cap?`<div class="cap">${esc(b.cap)}</div>`:''); }
  else if(b.t==='tool'){ const f=window.TOOLS[b.tool]; if(f) f(d,b); else d.textContent='[도구 없음: '+b.tool+']'; }
  else if(b.t==='live'){ renderActivity(d,b.act); }
  return d;
}
function go(i){
  sec=i; store.set('sec_'+no,i); const done=store.get('done',{}); done[no+'_'+i]=1; store.set('done',done);
  $$('button',nav).forEach((b,j)=>b.classList.toggle('on',j===i));
  const body=$('#body'); body.innerHTML='';
  const s=ch.sections[i]; const h=document.createElement('h2'); h.style.marginTop='24px'; h.textContent=`${i+1}. ${s.title}`; body.appendChild(h);
  s.blocks.forEach(b=>body.appendChild(block(b)));
  const prevCh=CHAPTERS[no-1], nextCh=CHAPTERS[no+1];
  $('#prev').style.visibility=(i===0&&no===0)?'hidden':'visible';
  $('#prev').textContent= i===0&&prevCh?`← ${chLabel(prevCh)} ${prevCh.title}`:'← 이전';
  $('#next').textContent= i===ch.sections.length-1 ? (nextCh?`다음: ${nextCh.face||''} ${nextCh.title} →`:'🏁 나의 실천 노트로') : '다음 →';
  const u=new URL(location); u.searchParams.set('ch',no); u.searchParams.set('s',i); history.replaceState(null,'',u);
  const btn=$$('button',nav)[i]; btn&&btn.scrollIntoView({inline:'center',block:'nearest'});
}
$('#prev').onclick=()=>{ if(sec>0){ go(sec-1); scrollTo(0,0); } else if(no>0) location.href=`lesson.html?ch=${no-1}&s=${CHAPTERS[no-1].sections.length-1}`; };
$('#next').onclick=()=>{ if(sec<ch.sections.length-1){ go(sec+1); scrollTo({top:document.querySelector('.chnav').offsetTop-58,behavior:'smooth'}); } else location.href= CHAPTERS[no+1]?`lesson.html?ch=${no+1}&s=0`:'my.html'; };
go(sec); footer();
})();
