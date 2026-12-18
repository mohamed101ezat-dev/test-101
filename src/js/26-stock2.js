/* ========== 🧱 المخزن + 📋 الجرد بالمتر (v396/v397) ==========
   كل نوع زجاج (صنف مقطع) ليه رصيد بالمتر المربع:
   + فواتير الشراء (أسطرها) · − فواتير البيع (المقطع بأمتاره، والجاهز بمساحته من نوعه) · المرتجعات بالعكس
   والجرد بيحط الرصيد على اللي اتعدّ فعلًا (ألواح كاملة × مساحة كل مقاس)، وبعده الحساب يكمّل من جديد.
   الجرد بيتحفظ في S.stock كمستند {id,jd:1,ts,rows:[{iid,sz:[{w,h,c}],m2,exp?,p?}],first?,one?}
   (من غير iid فالمحرك القديم بيتجاهله) · one=1 يعني تعديل رصيد نوع واحد من صفحته (مش جرد كامل) */
var s2V='home',s2Id=null,jdV='home',jdE=null,jdId=null;
const S2REF=[321,225];
const s2Ord=i=>{const v=(i.inv||{}).ord;return v==null||v===''?1e6:+v};
const s2Types=()=>S.items.filter(i=>i.type==='mq'&&!(i.inv&&i.inv.hide)).sort((a,b)=>s2Ord(a)-s2Ord(b)||a.name.localeCompare(b.name,'ar'));
const s2Hidden=()=>S.items.filter(i=>i.type==='mq'&&i.inv&&i.inv.hide);
const s2Round=n=>Math.round(n*1e8)/1e8;
const s2A=(w,h)=>(+w>0&&+h>0)?s2Round(+w*+h/1e4):0;
const s2Dim=(w,h)=>[Math.max(+w||0,+h||0),Math.min(+w||0,+h||0)];
const s2Key=(w,h)=>s2Dim(w,h).join('×');
const s2Same=(w,h,z)=>s2Key(w,h)===s2Key(z.w,z.h);
const s2JdArea=o=>!o.one&&o.sz&&o.sz.length?s2Round(o.sz.reduce((a,z)=>a+s2A(z.w,z.h)*(+z.c||0),0)):(+o.m2||0);
const s2JdsAll=()=>S.stock.filter(x=>x&&x.jd).sort((a,b)=>a.ts-b.ts);
const s2Jds=()=>s2JdsAll().filter(x=>!x.one);
/* كل حركات كل نوع: شراء/مرتجع للمورد/بيع/مرتجع من عميل/جرد */
function s2Calc(){const T=s2Types(),byId=new Map(S.items.map(i=>[i.id,i])),byN=new Map(T.map(t=>[nkey(t.name),t])),E=new Map(T.map(t=>[t.id,[]]));
  const add=(t,o)=>{if(t&&E.has(t.id))E.get(t.id).push(o)};
  S.purchases.forEach(p=>{if(p.type!=='buy'||!p.ln||p.ob)return;const s=S.suppliers.find(y=>y.id===p.sid);p.ln.forEach(l=>{const t=(l.iid&&byId.get(l.iid))||byN.get(nkey(l.n));const m=s2Round(s2A(l.w,l.h)*(+l.q||0));if(m)add(t&&t.type==='mq'?t:byN.get(nkey(l.n)),{ts:p.ts,d:p.ret?-m:m,k:p.ret?'ret':'buy',w:+l.w,h:+l.h,c:+l.q,tx:(p.ret?'↩️ مرتجع ':'📥 ')+fq(l.q)+' لوح '+fq(l.w)+'×'+fq(l.h)+(s?' · '+s.name:''),pid:p.id})})});
  S.invoices.forEach(r=>{if(r.type==='pay')return;(r.rows||[]).forEach(x=>{let it=x.i&&byId.get(x.i),t=null,w=+x.w||0,h=+x.h||0,c=+x.c||0,m=0;
      if(it&&it.type==='rd'){t=skPar(it);w=w||+it.w||0;h=h||+it.h||0}
      else{t=it&&it.type==='mq'?it:byN.get(nkey(x.n));if(!t){const pi=byN.size&&S.items.find(i=>i.type==='rd'&&nkey(i.name)===nkey(String(x.n||'').replace(/\s*\d+(\.\d+)?\s*[×x*]\s*\d+(\.\d+)?\s*$/,'')));if(pi){t=skPar(pi);w=w||+pi.w||0;h=h||+pi.h||0}}}
      /* المخزن يتحرك بالمقاس الفعلي، مش التقريب المحاسبي في فاتورة البيع. */
      m=s2Round(s2A(w,h)*c||(+x.q>0?+x.q:0));if(t&&m)add(t,{ts:r.ts,d:x.rt?m:-m,k:x.rt?'rt':'sale',w,h,c,tx:(x.rt?'↩️ مرتجع من ':'🧾 ')+(r.cname||'')+' · '+(r.code||'#'+r.no),iv:r.id})})});
  s2JdsAll().forEach(j=>(j.rows||[]).forEach(o=>{const t=byId.get(o.iid);if(t)add(t,{ts:j.ts,k:'jd',one:!!j.one,set:s2JdArea({...o,one:!!j.one}),sz:j.one?[]:(o.sz||[]),exp:o.exp,tx:j.one?'✍️ تعديل الرصيد':'📋 جرد',jid:j.id})}));
  const R=new Map();T.forEach(t=>{const ev=E.get(t.id).sort((a,b)=>a.ts-b.ts||(a.k==='jd')-(b.k==='jd'));const lj=ev.filter(e=>e.k==='jd'&&!e.one).pop(),fj=ev.find(e=>e.k==='jd'),fb=ev.find(e=>e.k==='buy');
    const st=fj&&fb?Math.min(fj.ts,fb.ts):fj?fj.ts:fb?fb.ts:null;let bal=0;const used=[];
    if(st!=null)ev.forEach(e=>{if(e.ts<st)return;if(e.k==='jd'){bal=e.set;used.push({...e,bal});return}bal=s2Round(bal+e.d);used.push({...e,bal})});
    R.set(t.id,{t,tr:st!=null,bal:s2Round(bal),ev:used,lj,lots:s2Lots(used,bal,st!=null)})});return R}
/* سجل المقاسات: الشراء والمرتجع والجرد لهم مقاس محدد. بيع المقطع غير المطابق للوح
   كامل يقلل الأمتار إجمالاً، لكن لا نخمن المقاس اللي اتقص منه. الجرد يعيد تأكيد الألواح. */
function s2Lots(events,bal,tracked){const L=new Map();let unknown=false;
  const add=(w,h,c)=>{if(!(s2A(w,h)>0)||!c)return;const [l,b]=s2Dim(w,h),k=s2Key(w,h),z=L.get(k)||{w:l,h:b,c:0};z.c=s2Round(z.c+c);L.set(k,z)};
  events.forEach(e=>{if(e.k==='jd'){L.clear();unknown=!!e.one;for(const z of e.sz||[])add(z.w,z.h,+z.c||0);if(!e.sz?.length&&Math.abs(e.set)>1e-7)unknown=true;return}
    if(e.k==='buy'||e.k==='ret'){add(e.w,e.h,(e.k==='ret'?-1:1)*(+e.c||0));return}
    const z=L.get(s2Key(e.w,e.h));if(z&&e.c>0&&Math.abs(Math.abs(e.d)-s2A(e.w,e.h)*e.c)<1e-7){add(e.w,e.h,(e.k==='sale'?-1:1)*e.c)}else unknown=true});
  const sizes=[...L.values()].filter(z=>Math.abs(z.c)>1e-7).map(z=>({...z,m2:s2Round(s2A(z.w,z.h)*z.c)}));
  const un=s2Round(bal-sizes.reduce((a,z)=>a+z.m2,0));
  const exact=tracked&&!unknown&&Math.abs(un)<1e-7&&sizes.every(z=>z.c>=0&&Number.isInteger(z.c));
  return{sizes,un,exact,count:exact?sizes.reduce((a,z)=>a+z.c,0):null}}
/* نفس سجل المخزون الظاهر على الشاشة للتصدير، بدون خلط المتر مع القطعة أو تخمين الألواح. */
function s2ExportRows(R,ready){const out=[];for(const o of R.values()){
  const n=o.t.name;if(!o.tr){out.push([n,'زجاج','غير مجرود','','','','']);continue}
  const A=o.lots;if(A.sizes.length)A.sizes.forEach(z=>out.push([n,'زجاج',A.exact?'مقاس مؤكد':'مقاس قبل توزيع الصرف',z.w+'×'+z.h,z.m2,A.exact?z.c:'','']));
  if(Math.abs(A.un)>1e-7||!A.sizes.length)out.push([n,'زجاج',A.exact?'رصيد مؤكد':'حركة غير موزعة','',A.un,A.exact?0:'','']);
  else if(!A.exact)out.push([n,'زجاج','عدد الألواح يحتاج جرد','',0,'','']);
}
for(const o of ready.values())if(o.it&&o.it.type==='rd')out.push([o.it.name,'جاهز','رصيد القطع','','','',o.bal]);
return out}
const s2Count=o=>o.lots?.exact?fq(o.lots.count):'—';
/* سعر المتر: آخر مصدر كتبته بإيدك (جرد أو تعديل) لو أحدث من آخر شراء، وإلا متوسط سعر المشتريات */
function s2Cpm(t){let m=0,v=0,lp=0;const k=nkey(t.name);S.purchases.forEach(p=>{if(!p.ln||p.ret||p.ob)return;p.ln.forEach(l=>{if(l.iid===t.id||nkey(l.n)===k){const a=s2A(l.w,l.h)*(+l.q||0);if(!(a>0&&+l.p>0))return;m+=a;v+=a*(+l.p||0);if(p.ts>lp)lp=p.ts}})});
  let mp=null;s2JdsAll().forEach(j=>(j.rows||[]).forEach(o=>{if(o.iid===t.id&&+o.p>0&&(!mp||j.ts>=mp.ts))mp={ts:j.ts,p:+o.p}}));const inv=t.inv||{};if(+inv.cpm2>0&&(!mp||(+inv.cpm2t||0)>=mp.ts))mp={ts:+inv.cpm2t||0,p:+inv.cpm2};
  if(mp&&(mp.ts>=lp||m<=0))return mp.p;return m>0?v/m:0}
/* المقاسات المعروفة للنوع: من آخر جرد + المشتريات */
function s2Sizes(t){const k=nkey(t.name),Z=[],has=(w,h)=>Z.some(z=>s2Same(w,h,z));
  s2JdsAll().reverse().forEach(j=>(j.rows||[]).forEach(o=>{if(o.iid===t.id)(o.sz||[]).forEach(z=>{if(!has(z.w,z.h))Z.push({w:z.w,h:z.h})})}));
  S.purchases.filter(p=>p.ln).sort((a,b)=>b.ts-a.ts).forEach(p=>p.ln.forEach(l=>{if((l.iid===t.id||nkey(l.n)===k)&&!has(l.w,l.h))Z.push({w:l.w,h:l.h})}));return Z}
const s2ZN=z=>'<bdi dir="ltr">'+fq(z.w)+' × '+fq(z.h)+'</bdi>';
const s2Val=(m,p)=>p?f(rd2(m*p)):'—';
const s2SizeRows=(o,cpm)=>{if(!o.tr)return'';const a=o.lots||{sizes:[],un:0,exact:false};const line=(n,m,c)=>`<div class="s2r" style="font-size:12px;opacity:.91;padding-block:5px;margin-inline-start:10px;cursor:default"><span class="s2n" style="font-size:12px;font-weight:500">${n}</span><span class="num">${fq(m)}</span><span class="num">${c}</span><span class="num ws-owner">${cpm?f(cpm):'—'}</span><span class="num ws-owner">${s2Val(m,cpm)}</span></div>`;
return (!a.exact?'<small class="mute" style="display:block;margin:4px 10px">المقاسات حسب الشراء والجرد والصرف المطابق. بعد القص غير المحدد لا نعرف عدد الألواح الكاملة؛ اعمل جرد للتأكيد.</small>':'')+a.sizes.map(z=>line(s2ZN(z)+' سم',z.m2,a.exact?fq(z.c):'—')).join('')+(Math.abs(a.un)>1e-7?line('حركة غير موزّعة على المقاسات',a.un,'—'):'')};
const s2Mn=t=>+((t.inv||{}).mn2)||0;
function s2Go(v,id){s2V=v;s2Id=id||null;s2Draw();window.scrollTo(0,0);try{syncNav()}catch(e){}}
function jdGo(v){jdV=v;jdDraw();window.scrollTo(0,0);try{syncNav()}catch(e){}}

/* ---- صفحة المخزن: ليستة الأنواع بس، كل واحد بياناته واضحة وتدوس عليه تعدّله ---- */
let s2Q='',s2Filter='all',s2Data=[];
function s2Draw(){const b=$('sk2');if(!b)return;const R=s2Calc();if(s2V==='one'&&R.get(s2Id)){b.innerHTML=s2OneH(R.get(s2Id));return}s2V='home';s2Data=[...R.values()];
  b.innerHTML=`<div class="ws-stocktools"><label class="ws-search-label" for="s2Search">بحث بالاسم أو المقاس (سم)</label><div class="ws-stockbar"><input id="s2Search" type="search" placeholder="مثال: 321 × 225" autocomplete="off" value="${esc(s2Q)}"><button type="button" class="alt ws-owner ${pget('xlOn',true)?'':'hide'}" data-ws="stockexport">Excel</button></div><select id="s2Filter" aria-label="تصفية المخزن">${[['all','كل أنواع الزجاج'],['low','تحت الحد / نفد'],['neg','رصيد سالب'],['review','مقاسات تحتاج جرد'],...(wkOn()?[]:[['cost','بلا سعر شراء']]),['untracked','غير مجرود'],['ready','القطع الجاهزة']].map(([v,n])=>`<option value="${v}" ${v===s2Filter?'selected':''}>${n}</option>`).join('')}</select><small id="s2Shown" class="mute" aria-live="polite"></small></div><div id="s2Results"></div>`;
  $('s2Search').oninput=e=>{s2Q=e.target.value;s2RenderList()};$('s2Filter').onchange=e=>{s2Filter=e.target.value;s2RenderList()};s2RenderList()}
function s2RenderList(){const b=$('s2Results');if(!b)return;const search=s2Q.trim();
  if(s2Filter==='ready'){const M=stkAll(),A=S.items.filter(i=>i.type==='rd'&&wsStockMatch(i.name,[{w:i.w,h:i.h}],search));$('s2Shown').textContent=A.length+' صنف جاهز · الرصيد بالقطعة فقط';b.innerHTML=A.length?'<div class="ws-ready-head"><b>الصنف / المقاس</b><b>القطع</b></div>'+A.map(i=>{const o=M.get(i.id);return `<div class="ws-ready-row"><span>${esc(i.name)}${+i.w>0&&+i.h>0?'<small>'+s2ZN({w:i.w,h:i.h})+' سم</small>':''}</span><b class="num">${o?fq(o.bal):'غير متابع'}</b></div>`}).join(''):'<div class="ws-empty">مفيش قطع جاهزة مطابقة للبحث.</div>';return}
  const A=s2Data.filter(o=>wsStockMatch(o.t.name,o.lots.sizes,search)&&wsStockFilter(o,s2Filter,s2Cpm(o.t),s2Mn(o.t)));
  $('s2Shown').textContent=A.length+' من '+s2Data.length+' نوع · المساحة بالمتر المربع';
  const rows=A.map(o=>{const t=o.t,cpm=s2Cpm(t),lw=o.tr&&o.bal<=Math.max(0,s2Mn(t)),ng=o.tr&&o.bal<0,v=o.tr&&cpm?rd2(o.bal*cpm):0;
    return`<div class="s2r${lw?' lw':''}" data-s2one="${esc(t.id)}" role="button" tabindex="0"><span class="s2n">${lw?'⚠️ ':''}${esc(t.name)}</span><span class="num${ng?' dn':''}">${o.tr?fq(o.bal):'—'}</span><span class="num">${s2Count(o)}</span><span class="num ws-owner">${cpm?f(cpm):'—'}</span><span class="num ws-owner">${v?f(v):'—'}</span></div>${s2SizeRows(o,wkOn()?0:cpm)}`}).join('');
  const tv=A.reduce((a,o)=>a+(o.tr&&s2Cpm(o.t)?o.bal*s2Cpm(o.t):0),0),tracked=A.filter(o=>o.tr);
  b.innerHTML=A.length?`<div class="s2hd"><span>النوع / المقاس</span><span>م²</span><span>لوح كامل</span><span class="ws-owner">سعر م</span><span class="ws-owner">القيمة</span></div>${rows}<div class="s2r s2ft"><span class="s2n">${A.length===s2Data.length?'الإجمالي':'إجمالي الظاهر'}</span><span class="num">${fq(tracked.reduce((a,o)=>a+o.bal,0))}</span><span class="num">${tracked.length&&tracked.every(o=>o.lots.exact)?fq(tracked.reduce((a,o)=>a+o.lots.count,0)):'—'}</span><span></span><span class="num ws-owner">${f(tv)}</span></div>`:'<div class="ws-empty">مفيش أنواع مطابقة للبحث أو التصفية.</div>';
  if(!search&&s2Filter==='all'){const H=s2Hidden();if(H.length)b.innerHTML+=`<details class="card spdt s2hid"><summary>مخفي من المخزن (${H.length})</summary>${H.map(t=>`<div class="purw"><span>${esc(t.name)}</span><button type="button" class="alt" data-s2show="${esc(t.id)}">↩️ رجّعه</button></div>`).join('')}</details>`}}
/* ---- صفحة النوع: كلها قابلة للتعديل ---- */
function s2OneH(o){const t=o.t,ev=o.ev.slice().reverse().slice(0,60),cpm=s2Cpm(t);
  return`<div class="card s2one"><div class="puh"><button type="button" class="lnk" data-s2="back" aria-label="رجوع">→</button><b class="pun">${esc(t.name)}</b></div>
  ${o.tr?`<div class="s2sub">${o.lots.exact?fq(o.lots.count)+' لوح كامل':'عدد الألواح يحتاج جرد'}${cpm?' · قيمته '+f(o.bal*cpm):''}${o.lj?' · آخر جرد '+puDTx(Math.floor((Date.now()-o.lj.ts)/864e5)):''}</div>`:''}
  <div class="s2f"><input id="s2N" value="${esc(t.name)}" autocomplete="off" aria-label="اسم النوع"></div>
  <div class="s2g"><label>الرصيد م²<input id="s2B" inputmode="decimal" value="${o.tr?esc(String(o.bal)):''}" placeholder="0" autocomplete="off" aria-label="الرصيد بالمتر"></label><label>سعر المتر<input id="s2P" inputmode="decimal" value="${cpm?esc(String(rd2(cpm))):''}" placeholder="0" autocomplete="off" aria-label="سعر المتر"></label><label>تنبيه تحت<input id="s2M" inputmode="decimal" value="${s2Mn(t)||''}" placeholder="—" autocomplete="off" aria-label="نبّهني لما يقل عن"></label><button type="button" class="main" data-s2="save">✅</button></div><div class="info" id="s2Msg" aria-live="polite"></div></div>
  ${o.tr?`<div class="card"><div class="s2hd"><span>المقاس</span><span>م²</span><span>لوح</span><span>سعر م</span><span>القيمة</span></div>${s2SizeRows(o,cpm)}</div>`:''}
  ${ev.length?`<div class="card pul"><table class="xl"><tr><th>اليوم</th><th>الحركة</th><th>م²</th><th>الرصيد</th>${ev.some(e=>e.one)?'<th></th>':''}</tr>${ev.map(e=>`<tr${e.pid?` data-s2p="${esc(e.pid)}"`:''}><td class="num">${puDM(e.ts)}</td><td class="tn">${esc(e.tx)}${e.k==='jd'&&e.exp!=null&&!e.one?'<small class="mute">كان المفروض '+fq(e.exp)+'</small>':''}</td><td class="num ${e.k==='jd'?'':e.d<0?'dn':'ok'}">${e.k==='jd'?'=':e.d>0?'+'+fq(e.d):'−'+fq(-e.d)}</td><td class="num"><b>${fq(e.bal)}</b></td>${ev.some(z=>z.one)?`<td class="nw">${e.one?`<button type="button" class="xd" data-s2x="${esc(e.jid)}" aria-label="شيل التعديل">×</button>`:''}</td>`:''}</tr>`).join('')}</table></div>`:''}`}
function s2Save(){const t=S.items.find(i=>i.id===s2Id),m=$('s2Msg');if(!t)return;
  const n=$('s2N').value.trim();if(!n){m.textContent='اكتب الاسم';return}if(S.items.some(i=>i.id!==t.id&&i.type==='mq'&&nkey(i.name)===nkey(n))){m.textContent='في نوع بنفس الاسم';return}
  const R=s2Calc().get(t.id),bv=$('s2B').value.trim(),pv=rd2(nv($('s2P').value)),mn=rd2(nv($('s2M').value));
  if(n!==t.name){t.name=n;put('items',t)}
  const inv={};if(pv>0&&Math.abs(pv-rd2(s2Cpm(t)))>=.01){inv.cpm2=pv;inv.cpm2t=Date.now()}else if(!(pv>0)&&(t.inv||{}).cpm2){inv.cpm2='';inv.cpm2t=0}inv.mn2=mn>0?mn:'';skSet(t,inv);
  if(bv!==''){const b=s2Round(nv(bv));if(!R.tr||Math.abs(b-R.bal)>=1e-7){const j={id:uid(),jd:1,one:1,ts:Date.now(),rows:[{iid:t.id,sz:[],m2:b,...(R.tr?{exp:R.bal}:{})}]};S.stock.push(j);put('stock',j)}}
  s2Draw();toast('✅ اتحفظ')}

/* ---- صفحة الجرد ---- */
function jdDraw(){const b=$('jd');if(!b)return;if(jdV==='new'&&jdE){b.innerHTML=jdNewH();return}if(jdV==='view'){const j=S.stock.find(x=>x.id===jdId);if(j){b.innerHTML=jdViewH(j);return}}jdV='home';
  const J=s2Jds().reverse();
  b.innerHTML=`<div class="puact"><button type="button" class="main" data-jd="new">📝 ${jdE?'كمّل الجرد اللي بدأته':J.length?'جرد جديد':'جرد افتتاحي'}</button></div>
  ${J.length?`<div class="pudl">📋 آخر جرد ${puDTx(Math.floor((Date.now()-J[0].ts)/864e5))}</div>`:'<div class="card mute s2hint">أول جرد هو الافتتاحي: عدّ الألواح الكاملة من كل نوع ومقاس، والرقم ده يبقى رصيد المخزن. بعد كده كل جرد بيقارن اللي عدّيته باللي المفروض يكون.</div>'}
  ${J.map(j=>{const n=(j.rows||[]).length,df=rd2((j.rows||[]).reduce((a,o)=>a+(o.exp!=null?(+o.m2||0)-o.exp:0),0));return`<div class="purow sm" data-jdv="${esc(j.id)}" role="button" tabindex="0"><span class="num mute">${puDM(j.ts)}</span><span class="pun">${plN(n,'نوع')}</span>${j.first?'<small class="tag">افتتاحي</small>':`<b class="num ${Math.abs(df)<.01?'':df<0?'dn':'ok'}">${Math.abs(df)<.01?'✓':(df>0?'+':'−')+fq(Math.abs(df))+' م²'}</b>`}</div>`}).join('')}`}
function jdStart(){const R=s2Calc(),first=!s2Jds().length;jdE={first,rows:s2Types().map(t=>{const o=R.get(t.id),Z=s2Sizes(t),cp=s2Cpm(t);if(!Z.length)Z.push({w:S2REF[0],h:S2REF[1]});return{iid:t.id,exp:o&&o.tr?o.bal:null,p:cp>0?String(rd2(cp)):'',sz:Z.map(z=>({w:z.w,h:z.h,c:'',p:cp>0?String(rd2(cp)):''}))}})};jdGo('new')}
const jdM2=r=>s2Round(r.sz.reduce((a,z)=>a+s2A(z.w,z.h)*(nv(z.c)||0),0));

const jdDone=r=>r.sz.some(z=>String(z.c).trim()!=='');
function jdNewH(){const e=jdE,T=new Map(S.items.map(i=>[i.id,i]));
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-jd="back" aria-label="رجوع">→</button><b>${e.editId?'✏️ تعديل جرد '+puDM(e.ts):'📝 '+(e.first?'جرد افتتاحي':'جرد')}</b><small class="mute">اكتب عدد الألواح الكاملة · اللي تسيبه فاضي مش هيتجرد</small></div></div>
  <div class="purw jdnew"><input id="jdNN" placeholder="➕ صنف جديد: اسمه (مثلًا 4م رمادي)" autocomplete="off" aria-label="اسم صنف جديد"><button type="button" class="alt" data-jd="addit">➕ ضيفه</button></div>
  <div class="jdhd"><span>طول</span><span>عرض</span><span>عدد</span><span>سعر المتر</span><span></span></div>
  <div id="jdL">${e.rows.map((r,i)=>{const t=T.get(r.iid);if(!t)return'';return`<div class="card jdt" data-r="${i}"><div class="jdh"><b>${esc(t.name)}</b><span class="jdx" id="jdx${i}">${jdLineTx(r)}</span><span class="jdac"><button type="button" class="xd" data-jdmv="${i}:-1" aria-label="فوق">⬆</button><button type="button" class="xd" data-jdmv="${i}:1" aria-label="تحت">⬇</button><button type="button" class="xd" data-jdhd="${i}" aria-label="شيله من الجرد والمخزن">🗑</button></span></div>
    ${r.sz.map((z,k)=>`<div class="jdz" data-k="${k}"><input class="jdl" inputmode="decimal" value="${z.w?esc(String(z.w)):''}" placeholder="321" autocomplete="off" aria-label="الطول سم"><input class="jdh2" inputmode="decimal" value="${z.h?esc(String(z.h)):''}" placeholder="225" autocomplete="off" aria-label="العرض سم"><input class="jdc" inputmode="decimal" value="${esc(z.c)}" placeholder="0" autocomplete="off" aria-label="عدد الألواح"><input class="jdpr" inputmode="decimal" value="${esc(z.p)}" placeholder="0" autocomplete="off" aria-label="سعر المتر"><button type="button" class="xd" data-jdzx="${i}:${k}" aria-label="شيل السطر">×</button></div>`).join('')}
    <button type="button" class="lnk jdadd" data-jdadd="${i}">➕ مقاس تاني لنفس النوع</button></div>`}).join('')}</div>
  <div class="card"><div class="purw"><button type="button" class="main" data-jd="save">✅ حفظ الجرد</button></div><div class="info" id="jdMsg" aria-live="polite"></div></div>`}
function jdLineTx(r){if(!jdDone(r)){if(r.exp==null)return'';return'<small class="mute">المفروض '+fq(r.exp)+' م²</small>'}const m=jdM2(r);if(r.exp==null)return'<b class="num">'+fq(m)+' م²</b>';const d=rd2(m-r.exp);return'<b class="num">'+fq(m)+' م²</b> <small class="'+(Math.abs(d)<.01?'mute':d<0?'dn':'ok')+'">'+(Math.abs(d)<.01?'✓ مظبوط':(d>0?'+':'−')+fq(Math.abs(d))+' م² عن المفروض')+'</small>'}
function jdSave(){const e=jdE,m=$('jdMsg'),rows=e.rows.filter(jdDone).map(r=>{const pz=r.sz.find(z=>nv(z.c)>0&&nv(z.p)>0)||r.sz.find(z=>nv(z.p)>0),p=pz?rd2(nv(pz.p)):0;return{iid:r.iid,sz:r.sz.filter(z=>nv(z.c)>0&&z.w>0&&z.h>0).map(z=>({w:z.w,h:z.h,c:rd2(nv(z.c))})),m2:jdM2(r),...(r.exp!=null?{exp:r.exp}:{}),...(p>0?{p}:{})}});
  if(!rows.length){m.textContent='اكتب عدد الألواح لنوع واحد على الأقل';return}
  const all=rows.concat(e.keep||[]);let j;if(e.editId&&(j=S.stock.find(x=>x.id===e.editId))){j.rows=all;put('stock',j)}else{j={id:uid(),jd:1,ts:Date.now(),rows:all,...(e.first?{first:1}:{})};S.stock.push(j);put('stock',j)}jdE=null;jdId=j.id;jdGo('view');toast((e.editId?'✅ اتعدّل الجرد · ':'✅ اتحفظ الجرد · ')+plN(rows.length,'نوع'))}
function jdViewH(j){const T=new Map(S.items.map(i=>[i.id,i]));
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-jd="back" aria-label="رجوع">→</button><b>📋 ${j.first?'جرد افتتاحي':'جرد'} ${puDM(j.ts)}</b></div>
  <table class="xl jdtb"><tr><th>النوع</th><th>اتعدّ</th><th>المفروض</th><th>الفرق</th></tr>${(j.rows||[]).map(o=>{const t=T.get(o.iid),d=o.exp!=null?rd2(o.m2-o.exp):null;return`<tr><td class="tn">${esc(t?t.name:'—')}<small class="mute">${(o.sz||[]).map(z=>fq(z.c)+' لوح '+s2ZN(z)).join(' · ')}</small></td><td class="num">${fq(o.m2)}</td><td class="num">${o.exp!=null?fq(o.exp):'—'}</td><td class="num ${d==null||Math.abs(d)<.01?'':d<0?'dn':'ok'}">${d==null?'—':Math.abs(d)<.01?'✓':(d>0?'+':'−')+fq(Math.abs(d))}</td></tr>`}).join('')}</table>
  <div class="purw"><button type="button" class="main" data-jd="edit">✏️ عدّل الجرد</button><button type="button" class="alt b-red" data-jd="del">🗑️ حذف</button></div></div>`}

/* ---- ترتيب · إخفاء · صنف جديد · تعديل جرد محفوظ (v421) ---- */
function jdKeepScroll(f){const y=window.scrollY;f();jdDraw();window.scrollTo(0,y)}
function jdMove(i,dr){const j=i+dr,R=jdE.rows;if(j<0||j>=R.length)return;jdKeepScroll(()=>{[R[i],R[j]]=[R[j],R[i]];R.forEach((r,k)=>{const it=S.items.find(x=>x.id===r.iid);if(it&&s2Ord(it)!==k)skSet(it,{ord:k})})})}
function jdHide(i){const r=jdE.rows[i],t=r&&S.items.find(x=>x.id===r.iid);if(!t)return;skSet(t,{hide:1});jdKeepScroll(()=>jdE.rows.splice(i,1));toast('اتشال «'+t.name+'» من الجرد والمخزن (بيرجع من المخزن ← 🙈 مخفي)')}
function jdAddItem(){const inp=$('jdNN'),n=(inp.value||'').trim(),m=$('jdMsg');if(!n){inp.focus();return}
  let t=S.items.find(i=>i.type==='mq'&&nkey(i.name)===nkey(n));
  if(t&&!(t.inv&&t.inv.hide)){toast('الصنف ده موجود');return}
  if(t){skSet(t,{hide:''})}else{t={id:uid(),type:'mq',name:n,p:0,w:0,h:0};S.items.push(t);put('items',t);skSet(t,{ord:jdE.rows.length})}
  const Z=s2Sizes(t);if(!Z.length)Z.push({w:S2REF[0],h:S2REF[1]});
  if(!jdE.rows.some(r=>r.iid===t.id))jdE.rows.push({iid:t.id,exp:null,p:'',sz:Z.map(z=>({w:z.w,h:z.h,c:'',p:''}))});
  inp.value='';jdDraw();const cs=document.querySelectorAll('#jdL .jdt');const last=cs[cs.length-1];if(last){try{last.scrollIntoView({block:'center'})}catch(e){}const c=last.querySelector('.jdc');if(c)c.focus()}toast('✅ اتضاف «'+n+'» للأصناف والمخزن')}
function jdEdit(){const j=S.stock.find(x=>x.id===jdId);if(!j)return;const R=s2Calc(),by=new Map((j.rows||[]).map(o=>[o.iid,o])),T=s2Types(),ids=new Set(T.map(t=>t.id));
  jdE={first:!!j.first,editId:j.id,ts:j.ts,keep:(j.rows||[]).filter(o=>!ids.has(o.iid)),rows:T.map(t=>{const o=by.get(t.id);const Z=s2Sizes(t);
    if(o){const sz=(o.sz||[]).map(z=>({w:z.w,h:z.h,c:String(z.c),p:o.p?String(o.p):''}));Z.forEach(z=>{if(!sz.some(q=>s2Same(z.w,z.h,q)))sz.push({w:z.w,h:z.h,c:'',p:o.p?String(o.p):''})});return{iid:t.id,exp:o.exp!=null?o.exp:null,p:o.p?String(o.p):'',sz}}
    if(!Z.length)Z.push({w:S2REF[0],h:S2REF[1]});const cp=s2Cpm(t);return{iid:t.id,exp:null,p:cp>0?String(rd2(cp)):'',sz:Z.map(z=>({w:z.w,h:z.h,c:'',p:cp>0?String(rd2(cp)):''}))}})};jdGo('new')}

/* ---- الأحداث ---- */
$('sk2').addEventListener('click',e=>{const sh=e.target.closest('[data-s2show]');if(sh){const t=S.items.find(i=>i.id===sh.dataset.s2show);if(t){skSet(t,{hide:''});s2Draw();toast('اتردّ «'+t.name+'» للمخزن')}return}const x=e.target.closest('[data-s2x]');
  if(x){const id=x.dataset.s2x;del('stock',id);s2Draw();toast('اتشال التعديل');return}
  const pr=e.target.closest('[data-s2p]');if(pr){const p=S.purchases.find(y=>y.id===pr.dataset.s2p);if(p&&p.ln){skHist.push('m:'+skM);skM='buy';skMainUI();puSid=p.sid;puEditInv(p)}return}
  const b=e.target.closest('[data-s2],[data-s2one]');if(!b)return;
  if(b.dataset.s2one)return s2Go('one',b.dataset.s2one);const k=b.dataset.s2;
  if(k==='back')return s2Go('home');
  if(k==='save')return s2Save()});
$('jd').addEventListener('click',e=>{const b=e.target.closest('[data-jd],[data-jdv],[data-jdadd],[data-jdzx],[data-jdmv],[data-jdhd]');if(!b)return;const d=b.dataset;
  if(d.jdv){jdId=d.jdv;return jdGo('view')}
  if(d.jdzx!=null){const[i,k]=d.jdzx.split(':').map(Number);jdE.rows[i].sz.splice(k,1);const y=window.scrollY;jdDraw();window.scrollTo(0,y);return}
  if(d.jdadd!=null){const i=+d.jdadd,p0=(jdE.rows[i].sz.find(z=>nv(z.p)>0)||{}).p||'';jdE.rows[i].sz.push({w:0,h:0,c:'',p:p0});const y=window.scrollY;jdDraw();window.scrollTo(0,y);const rr=document.querySelectorAll('#jdL [data-r="'+i+'"] .jdz'),n=rr[rr.length-1]&&rr[rr.length-1].querySelector('.jdl');if(n)n.focus();return}
  if(d.jdmv!=null){const[i,dr]=d.jdmv.split(':').map(Number);return jdMove(i,dr)}
  if(d.jdhd!=null){if(!ok2(b))return;return jdHide(+d.jdhd)}
  const k=d.jd;if(k==='addit')return jdAddItem();if(k==='edit')return jdEdit();if(k==='new')return jdE?jdGo('new'):jdStart();if(k==='back'){if(jdE&&jdE.editId)jdE=null;return jdGo('home')}if(k==='save')return jdSave();
  if(k==='del'){if(!ok2(b))return;del('stock',jdId);jdId=null;jdGo('home');toast('اتحذف الجرد');return}});
$('jd').addEventListener('input',e=>{const t=e.target;if(!jdE)return;const c=t.closest('.jdt');if(!c)return;const i=+c.dataset.r;
  const kk=t.closest('.jdz'),k=kk?+kk.dataset.k:-1,z=k>=0?jdE.rows[i].sz[k]:null;
  if(z&&(t.classList.contains('jdc')||t.classList.contains('jdl')||t.classList.contains('jdh2'))){if(t.classList.contains('jdc'))z.c=t.value;else if(t.classList.contains('jdl'))z.w=puCm(t.value);else z.h=puCm(t.value);const x=$('jdx'+i);if(x)x.innerHTML=jdLineTx(jdE.rows[i])}
  else if(z&&t.classList.contains('jdpr'))z.p=t.value});
