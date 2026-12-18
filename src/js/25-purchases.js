/* ========== 🛒 المشتريات والموردين (v395) ==========
   فاتورة الشراء بتتكتب من ورقة المورد: النوع · طول · عرض · عدد الألواح · سعر المتر ← البرنامج بيحسب مساحة اللوح وتمنه والإجمالي،
   ويقارنه بإجمالي ورقة المورد. البيانات في S.purchases (نفس الموردين وحساباتهم القديمة):
   {id,sid,ts,type:'buy'|'pay',amt,note,ln?:[{n,iid,w,h,q,p}],ref?,ret?,ob?,how?,pf?}  · الرصيد = مجموع الشراء − الدفعات (= اللي عليك)
   ret=مرتجع للمورد (مبلغه بالسالب) · ob=رصيد أول المدة · pf=دفعة اتعملت مع فاتورة الشراء */
var puV='home',puSid=null,puE=null,puP=null,puStack=[],puEdS=false;
const PUHOW=['كاش','فودافون كاش','انستا','تحويل بنكي','شيك'],PUD=864e5;
/* v415: كل طريقة دفع بالإيموجي بتاعها */
const payEmo=n=>{n=String(n||'');return /شيك/.test(n)?'📝':/بنك/.test(n)?'🏦':/انستا|insta/i.test(n)?'⚡':/فودافون|محفظ|اتصالات|اورنج|أورنج|wallet/i.test(n)?'📱':/كاش|نقد/.test(n)?'💵':'💳'};
const payNm=n=>payEmo(n)+' '+n;
const payImg=n=>{n=String(n||'');return /فودافون|محفظ|اتصالات|اورنج|أورنج/.test(n)?IMG_VODA:/انستا|إنستا|insta/i.test(n)?IMG_INSTA:/كاش|نقد/.test(n)?IMG_CASH:''};
const payIco=n=>{const u=payImg(n);return u?'<img class="pmi" src="'+u+'" alt="" draggable="false">':'<span class="pmi">'+payEmo(n)+'</span>'};
const puCm=(v,unit='cm')=>{v=nv(v);return Number.isFinite(v)&&v>0?v*(unit==='m'?100:1):0};
/* الأبعاد المخزنة بالسنتيمتر. الحساب بالدقة الكاملة والتقريب للعرض أو للمبلغ النهائي فقط. */
const puMath=(w,h,q,p)=>{const ar=w>0&&h>0?w*h/1e4:0;return{ar,sheet:ar*p,tot:ar*p*q,m2:ar*q}};
const puLn=l=>puMath(puCm(l.w),puCm(l.h),rd2(nv(l.q)),rd2(nv(l.p)));
const puStoredLn=l=>puMath(+l.w||0,+l.h||0,+l.q||0,+l.p||0);
const puLT=e=>rd2(e.ln.reduce((a,l)=>a+puLn(l).tot,0));
const puStoredTotal=L=>rd2(L.reduce((a,l)=>a+puStoredLn(l).tot,0));
/* الفواتير القديمة تفضل بمبلغها الدفتري الأصلي لحد ما المستخدم يراجعها ويحفظ تعديلها. */
const puBookLn=(l,x)=>{const a=puStoredLn(l);return x&&x.calcV===2?a:{...a,tot:rd2(rd2(rd2(a.ar)*l.p)*l.q)}};
const puLineHas=l=>['n','w','h','q','p'].some(k=>String(l[k]??'').trim()!=='');
const puSum=e=>e.ln.some(puLineHas)?puLT(e):rd2(nv(e.amt||0));
const puNewLn=()=>({n:'',w:'',h:'',q:'',p:''});
const puSup=id=>S.suppliers.find(s=>s.id===id)||null;
const puOf=sid=>S.purchases.filter(x=>x.sid===sid).sort((a,b)=>a.ts-b.ts||(a.type==='pay')-(b.type==='pay'));
const puBal=sid=>rd2(S.purchases.filter(x=>x.sid===sid).reduce((a,x)=>a+(x.type==='pay'?-1:1)*(+x.amt||0),0));
/* بقالي كام يوم ما دفعتش: من آخر دفعة، ولو مفيش دفعات من أول شراء */
function puDays(sid){if(puBal(sid)<=0)return null;const l=puOf(sid),p=l.filter(x=>x.type==='pay').pop(),b=l.find(x=>x.type!=='pay');const t=p?p.ts:b?b.ts:0;return t?Math.max(0,Math.floor((Date.now()-t)/PUD)):null}
const puDTx=d=>d==null?'':d===0?'النهارده':d===1?'من يوم':d===2?'من يومين':'من '+d+' يوم';
const puDate=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const puTs=(v,old)=>{if(!v)return old||Date.now();if(old&&puDate(old)===v)return old;if(v===puDate(Date.now()))return Date.now();return new Date(v+'T12:00:00').getTime()};
const puDM=t=>{const d=new Date(t);return d.getDate()+'/'+(d.getMonth()+1)};
const puSupOpts=sel=>'<option value="">اختار المورد</option>'+S.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,'ar')).map(s=>`<option value="${esc(s.id)}"${s.id===sel?' selected':''}>${esc(s.name)}</option>`).join('');
const puHows=on=>{let a=[];try{a=PYM('inv').map(m=>m.n)}catch(e){a=PUHOW.slice()}if(!a.length)a=PUHOW.slice();if(on&&!a.includes(on))a.unshift(on);return a};
const puCash=h=>/^(كاش|نقدي)$/.test(String(h||''));
const puDefHow=()=>{try{return(PYM('inv')[0]||{}).n||'نقدي'}catch(e){return'نقدي'}};
const puHowChips=on=>puHows(on).map(h=>`<button type="button" data-puh="${esc(h)}"${h===on?' class="on"':''}>${payIco(h)} ${esc(h)}</button>`).join('');
function puGo(v){puStack.push([puV,puSid]);puV=v;puDraw();window.scrollTo(0,0);try{syncNav()}catch(e){}}
function puPop(){const p=puStack.pop();if(p){puV=p[0];puSid=p[1]}else{puV='home';puSid=null}puE=null;puP=null;puDraw()}
function puBack(){if(puStack.length)puPop();else{puV='home';puSid=null;puDraw()}try{syncNav()}catch(e){}}

function puDraw(){const b=$('pu');if(!b)return;if(puV==='inv'&&puE)b.innerHTML=puInvH();else if(puV==='pay'&&puP)b.innerHTML=puPayH();else if(puV==='sup'&&puSup(puSid))b.innerHTML=puSupH(puSup(puSid));else if(puV==='rep')b.innerHTML=puRepH();else if(puV==='owed')b.innerHTML=puOwedH();else if(puV==='month')b.innerHTML=puMonthH();else{puV='home';b.innerHTML=puHomeH()}}

/* ---- الصفحة الرئيسية: الموردين + آخر الفواتير ---- */
function puHomeH(){const now=new Date(),m0=new Date(now.getFullYear(),now.getMonth(),1).getTime();
  const tot=supTot(),mo=puIn(m0,new Date(now.getFullYear(),now.getMonth()+1,1).getTime()).buy,credit=supCredit();
  const sups=S.suppliers.map(s=>({s,b:puBal(s.id),d:puDays(s.id)})).sort((a,b)=>(b.b>0)-(a.b>0)||b.b-a.b||a.s.name.localeCompare(b.s.name,'ar'));
  const last=S.purchases.filter(x=>x.type==='buy'&&!x.ob&&!x.owe&&puSup(x.sid)).sort((a,b)=>b.ts-a.ts).slice(0,8);
  return`<div class="puk"><button type="button" data-pu="owed"><small>🚚 عليك للموردين ›</small><b class="num${tot>0?' dn':''}">${f(tot)}</b></button><button type="button" data-pu="month"><small>🛒 صافي شراء الشهر ›</small><b class="num">${f(mo)}</b></button></div>
  ${credit>0?`<div class="card mute">لك عند الموردين: <b class="num ok">${f(credit)}</b> ج</div>`:''}
  <div class="puact"><button type="button" class="main" data-pu="new">📥 فاتورة شراء</button><button type="button" class="alt" data-pu="pay">💵 دفعة</button><button type="button" class="alt" data-pu="addsup">➕ مورد</button><button type="button" class="alt" data-pu="rep" aria-label="تقرير المشتريات">📊</button></div>
  <div class="card puadd" id="puAdd" hidden><div class="purw"><input id="puNS" placeholder="اسم المورد" autocomplete="off" aria-label="اسم المورد"><input id="puNP" inputmode="tel" placeholder="تليفون" autocomplete="off" aria-label="التليفون"><button type="button" class="main" data-pu="savesup">✅</button></div><div class="info" id="puAM"></div></div>
  <div class="pusec">🚚 الموردين</div>
  ${sups.length?sups.map(({s,b,d})=>`<div class="purow" data-pusup="${esc(s.id)}" role="button" tabindex="0"><span class="pun">${esc(s.name)}</span>${d!=null?`<span class="pud${d>=7?' red':''}">⏰ ${puDTx(d)}</span>`:''}<b class="num${b>0?' dn':b<0?' ok':''}">${b?(b>0?'عليك ':'ليك ')+f(Math.abs(b)):'✓'}</b></div>`).join(''):'<div class="card mute">مفيش موردين لسه. دوس «➕ مورد».</div>'}
  ${last.length?`<div class="pusec">🧾 آخر فواتير الشراء</div>`+last.map(x=>{const s=puSup(x.sid);return`<div class="purow sm" data-puinv="${esc(x.id)}" role="button" tabindex="0"><span class="num mute">${puDM(x.ts)}</span><span class="pun">${esc(s?s.name:'—')}${x.ret?' <small class="tag rt">↩ مرتجع</small>':''}${x.ref?' <small class="mute">#'+esc(x.ref)+'</small>':''}</span><b class="num">${f(+x.amt||0)}</b></div>`}).join(''):''}`}

/* ---- عليك للموردين: الموردين اللي ليهم فلوس عندك ---- */
function puOwedH(){const l=S.suppliers.map(s=>({s,b:puBal(s.id),d:puDays(s.id)})).filter(o=>o.b>0).sort((a,b)=>b.b-a.b),tot=rd2(l.reduce((a,o)=>a+o.b,0));
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b>🚚 عليك للموردين</b><span class="pub"><b class="num dn">${f(tot)}</b></span></div></div>
  ${l.length?l.map(({s,b,d})=>`<div class="purow" data-pusup="${esc(s.id)}" role="button" tabindex="0"><span class="pun">${esc(s.name)}</span>${d!=null?`<span class="pud${d>=7?' red':''}">⏰ ${puDTx(d)}</span>`:''}<b class="num dn">${f(b)}</b></div>`).join(''):'<div class="card mute">مفيش حاجة عليك لأي مورد ✅</div>'}`}
/* ---- اشتريت الشهر ده: فواتير الشراء ---- */
function puMonthH(){const m0=new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime(),l=S.purchases.filter(x=>x.type==='buy'&&!x.ob&&!x.owe&&x.ts>=m0&&x.ts<new Date(new Date().getFullYear(),new Date().getMonth()+1,1).getTime()&&puSup(x.sid)).sort((a,b)=>b.ts-a.ts),tot=rd2(l.reduce((a,x)=>a+(+x.amt||0),0));
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b>🛒 اشتريت الشهر ده</b><span class="pub"><b class="num">${f(tot)}</b></span></div></div>
  ${l.length?l.map(x=>{const s=puSup(x.sid);return`<div class="purow sm" data-puinv="${esc(x.id)}" role="button" tabindex="0"><span class="num mute">${puDM(x.ts)}</span><span class="pun">${esc(s.name)}${x.ret?' <small class="tag rt">↩ مرتجع</small>':''}${x.ref?' <small class="mute">#'+esc(x.ref)+'</small>':''}${x.ln?'<small class="mute"> · '+esc(x.ln.map(q=>q.n).join('، '))+'</small>':''}</span><b class="num">${f(+x.amt||0)}</b></div>`}).join(''):'<div class="card mute">مفيش مشتريات الشهر ده.</div>'}`}

/* ---- صفحة المورد: حسابه + كشف ---- */
function puRowH(x,v,pay,run,d){const nm=pay?(x.how?payIco(x.how)+' '+esc('دفعة · '+x.how+(x.to?' على '+x.to:'')):'💵 دفعة'):esc(x.ob?'رصيد من قبل':x.owe?'➕ عليّا':x.ret?'↩️ مرتجع':'🧾 فاتورة'+(x.ref?' #'+x.ref:''));
  const st=d?(d.rem<=.005?'<span class="puok2">✅ مدفوعة</span>':'<span class="pubad2">⏳ باقي '+f(d.rem)+'</span>'):'';
  const sub=(x.note&&!x.ln?'<small class="mute">'+esc(x.note)+'</small>':'')+(x.ln?'<small class="mute">'+esc(x.ln.map(q=>q.n+' ×'+fq(q.q)).join('، '))+'</small>':'');
  const first=(puSelOn&&d?`<label class="pusel"><input type="checkbox" data-psel="${esc(x.id)}"${puSel.has(x.id)?' checked':''} aria-label="اختار الفاتورة"></label>`:'')+(d?`<button type="button" class="puex" data-puex="${esc(x.id)}" aria-label="تفاصيل الفاتورة">◂</button>`:'');
  const main=`<tr data-pue="${esc(x.id)}"><td class="num pud0">${first}${puDM(x.ts)}</td><td class="tn">${nm}${st?'<small class="stl">'+st+'</small>':''}${sub}</td><td class="num ${(pay?-v:v)<0?'ok':'dn'}">${(pay?-v:v)<0?'−':'+'}${f(Math.abs(v))}</td><td class="num"><b>${f(run)}</b></td></tr>`;
  if(!d)return main;
  const det=`<tr class="puxr" data-px="${esc(x.id)}" hidden><td colspan="4">${x.ln?`<div class="puivl">${x.ln.map(l=>`<div><span>${esc(fq(l.q)+' لوح '+l.n+' '+fq(l.w)+'×'+fq(l.h))}</span><span class="num">${f(puBookLn(l,x).tot)}</span></div>`).join('')}</div>`:''}${d.al.length?`<div class="puival">${d.al.map(a=>{const p=a.p||{};return`<div><span>${p.type==='pay'&&p.how?payIco(p.how)+' ':''}${esc(puAlName(p))} <small class="mute">${p.ts?puDM(p.ts):''}</small>${a.cr?' <small class="punote">↪ من رصيدك عنده</small>':a.sp?' <small class="punote">↪ باقي دفعة '+(p.ts?puDM(p.ts):'')+'</small>':''}</span><span class="num ok">−${f(a.amt)}</span></div>`}).join('')}</div>`:'<div class="puival"><div><span class="mute">لسه ما اتدفعش منها حاجة</span></div></div>'}<div class="puivt"><span>${d.rem<=.005?'✅ اتدفعت كلها':'الباقي'}</span><b class="num ${d.rem<=.005?'ok':'dn'}">${d.rem<=.005?'':f(d.rem)}</b></div></td></tr>`;
  return main+det}
function puSupH(s){const AL=puAlloc(s.id),DM=new Map(AL.D.map(d=>[d.x.id,d]));const b=puBal(s.id),d=puDays(s.id),l=puOf(s.id),tel=typeof spTel==='function'?spTel(s.phone):'',wa=s.phone?waNum(s.phone):'';let run=0;
  const rows=l.map(x=>{const v=+x.amt||0,pay=x.type==='pay';run=rd2(run+(pay?-v:v));return{x,v,pay,run}}).reverse();
  const ob=S.purchases.find(x=>x.sid===s.id&&x.ob);
  return`<div class="card pus"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b class="pun">${esc(s.name)}</b><button type="button" class="xd" data-pu="edsup" aria-label="تعديل المورد">✏️</button><span class="pub"><small>${b<0?'ليك عنده':'عليك'}</small><b class="num${b>0?' dn':b<0?' ok':''}">${f(Math.abs(b))}</b></span></div>
  ${d!=null?`<div class="pudl${d>=7?' red':''}">⏰ ${l.some(x=>x.type==='pay')?'آخر دفعة':'ما دفعتش'} ${puDTx(d)}</div>`:''}${AL.pool>.005?`<div class="pudl ok">💰 ليّا عنده ${f(AL.pool)}</div>`:''}<div class="puact"><button type="button" class="main" data-pu="new">📥 فاتورة</button><button type="button" class="alt" data-pu="pay">💵 دفعة</button><button type="button" class="alt" data-pu="ret" aria-label="مرتجع للمورد">↩️</button><button type="button" class="alt" data-pu="send" aria-label="مشاركة فواتير للمورد"><i class="ic-share"></i></button>${tel?`<a class="alt" href="tel:${esc(tel)}">📞</a>`:''}${wa?`<a class="alt" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" aria-label="واتساب المورد"><i class="wai"></i></a>`:''}</div></div>
  <div class="card pued" ${puEdS?'':'hidden'}><div class="purw"><input id="puEN" value="${esc(s.name)}" placeholder="الاسم" autocomplete="off" aria-label="اسم المورد"><input id="puEP" inputmode="tel" value="${esc(s.phone||'')}" placeholder="تليفون" autocomplete="off" aria-label="التليفون"></div>
    <div class="purw"><span class="mute">عليّا له من قبل</span><input id="puOB" inputmode="decimal" value="${ob?esc(ob.amt):''}" placeholder="0" autocomplete="off" aria-label="رصيد أول المدة"></div>
    <div class="purw"><button type="button" class="main" data-pu="savedsup">✅ حفظ</button><button type="button" class="alt b-red" data-pu="delsup">🗑️ حذف المورد</button></div><div class="info" id="puEM"></div></div>
  ${puSelOn?puSelBar():''}
  <div class="card pul">${puStmtH(rows,DM)}</div>`}


/* ---- 🧾 توزيع الدفعات على الفواتير (v418): الحساب القديم الأول، بعدين أقدم فاتورة، والزيادة بتبقى «ليّا عنده» وبتتخصم من الفاتورة الجاية ----
   عرض بس: مبيغيّرش أي رقم. الرصيد الإجمالي هو هو */
function puAlloc(sid){return finAllocSupplier(puOf(sid))}
const puAlName=p=>!p?'دفعة':p.type==='pay'?'دفعة':'↩️ مرتجع';
/* ---- فاتورة شراء / مرتجع ---- */
function puNewInv(sid,ret){puE={id:null,sid:sid||'',date:puDate(Date.now()),due:'',ref:'',ret:!!ret,ln:[puNewLn()],amt:'',paper:'',paid:'',how:puDefHow(),note:'',ts:0};puGo('inv')}
function puEditInv(x){const pp=S.purchases.find(y=>y.pf===x.id&&y.type==='pay');puE={id:x.id,sid:x.sid,date:puDate(x.ts),due:x.due?puDate(x.due):'',ref:x.ref||'',ret:!!x.ret,oldAmt:Math.abs(+x.amt||0),amt:(x.ln&&x.ln.length)?'':String(Math.abs(+x.amt||0)),ln:(x.ln||[]).map(l=>({n:l.n,w:String(l.w),h:String(l.h),q:String(l.q),p:String(l.p)})),paper:x.paper!=null?String(x.paper):'',paid:pp?String(pp.amt):'',how:pp&&pp.how||puDefHow(),to:pp&&pp.to||'',note:x.note||'',ts:x.ts};if(!puE.ln.length)puE.ln.push(puNewLn());puGo('inv')}
function puInvH(){const e=puE,names=S.items.filter(i=>i.type==='mq').map(i=>i.name),tot=puSum(e),m2=rd2(e.ln.reduce((a,l)=>a+puLn(l).m2,0));
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b>${e.ret?'↩️ مرتجع للمورد':'📥 فاتورة شراء'}${e.id?' <small class="mute">(تعديل)</small>':''}</b></div>
  <div class="purw"><select id="puS" aria-label="المورد">${puSupOpts(e.sid)}</select><input type="date" id="puD" value="${esc(e.date)}" aria-label="التاريخ"><input id="puR" value="${esc(e.ref)}" placeholder="رقم فاتورته" autocomplete="off" aria-label="رقم فاتورة المورد"></div>
  ${e.ret?'':`<div class="purw"><label for="puDue">تاريخ الاستحقاق (اختياري)</label><input type="date" id="puDue" value="${esc(e.due||'')}"></div>`}
  <datalist id="puNames">${names.map(n=>'<option value="'+esc(n)+'">').join('')}</datalist>
  <div class="puhd"><span>النوع</span><span>طول سم</span><span>عرض سم</span><span>عدد</span><span>سعر/م</span><span>القيمة</span><span></span></div>
  <div id="puLns">${e.ln.map((l,i)=>puLnH(l,i)).join('')}</div>
  <button type="button" class="alt puplus" data-pu="addln">➕ سطر</button></div>
  <div class="card putot"><div class="purw"><span>الإجمالي <small class="mute" id="puM2">${m2?fq(m2)+' م²':''}</small></span><b class="num" id="puT">${f(tot)}</b></div>
  <div class="purw"><span>💰 المبلغ <small class="mute">(بدون إضافة للمخزن)</small></span><input id="puAmt" inputmode="decimal" value="${esc(e.amt||'')}" placeholder="0" autocomplete="off" aria-label="مبلغ الفاتورة"${e.ln.some(puLineHas)?' disabled':''}></div>
  <div class="purw"><span>📄 إجمالي ورقة المورد</span><input id="puPaper" inputmode="decimal" value="${esc(e.paper)}" placeholder="اختياري" autocomplete="off" aria-label="إجمالي ورقة المورد"></div><div id="puChk">${puChkH()}</div>
  ${e.ret?'':`<div class="purw"><span>💵 دفعت دلوقتي</span><input id="puPd" inputmode="decimal" value="${esc(e.paid)}" placeholder="0" autocomplete="off" aria-label="المدفوع"><button type="button" class="alt" data-pu="paidall">كله</button></div><div class="spc puhow">${puHowChips(e.how)}</div><input id="puTo" dir="ltr" inputmode="tel" value="${esc(e.to||'')}"${puCash(e.how)?' hidden':''} placeholder="حوّلت على رقم (اختياري)" autocomplete="off" aria-label="حوّلت على رقم">`}
  <input id="puNote" value="${esc(e.note)}" placeholder="ملاحظة (اختياري)" autocomplete="off" aria-label="ملاحظة">
  <div class="purw"><button type="button" class="main" data-pu="saveinv">✅ حفظ</button>${e.id?'<button type="button" class="alt" data-pu="sendone">📤 ابعتها</button><button type="button" class="alt b-red" data-pu="delinv">🗑️ حذف</button>':''}</div><div class="info" id="puMsg" aria-live="polite"></div></div>`}
const puLnH=(l,i)=>{const x=puLn(l);return`<div class="puln" data-i="${i}"><input class="pN" list="puNames" value="${esc(l.n)}" placeholder="4م مراية" autocomplete="off" aria-label="النوع"><input class="pW" inputmode="decimal" value="${esc(l.w)}" placeholder="321" autocomplete="off" aria-label="الطول بالسنتيمتر"><input class="pH" inputmode="decimal" value="${esc(l.h)}" placeholder="225" autocomplete="off" aria-label="العرض بالسنتيمتر"><input class="pQ" inputmode="decimal" value="${esc(l.q)}" placeholder="0" autocomplete="off" aria-label="عدد الألواح"><input class="pP" inputmode="decimal" value="${esc(l.p)}" placeholder="0" autocomplete="off" aria-label="سعر المتر"><b class="num pV">${x.tot?f(x.tot):''}</b><button type="button" class="xd" data-pux="${i}" aria-label="شيل السطر">×</button><small class="mute pS">${x.ar?'اللوح '+fq(x.ar)+' م²'+(x.sheet?' · '+f(x.sheet)+' ج':''):''}</small></div>`};
function puChkH(){const e=puE,pp=nv(e.paper),t=puSum(e),chg=e.id&&e.oldAmt!=null&&Math.abs(rd2(t-e.oldAmt))>=.01?`<div class="pubad">⚠️ المبلغ المحفوظ ${f(e.oldAmt)}، بعد الحساب الجديد ${f(t)} (فرق ${f(rd2(t-e.oldAmt))}). لن يتغير حساب المورد إلا عند حفظ التعديل.</div>`:'';if(!(pp>0)||!(t>0))return chg;const d=rd2(pp-t);return chg+(Math.abs(d)<.01?'<div class="puok">✅ مطابقة لورقة المورد</div>':`<div class="pubad">⚠️ فرق ${f(Math.abs(d))} ج — ${d>0?'الورقة أكتر':'الورقة أقل'}</div>`)}
function puLiveTot(){const e=puE,t=$('puT');{const a=$('puAmt');if(a){const lt=e.ln.some(puLineHas);a.disabled=lt;if(lt)a.value=''}}if(t)t.textContent=f(puSum(e));const m=$('puM2');if(m){const v=rd2(e.ln.reduce((a,l)=>a+puLn(l).m2,0));m.textContent=v?fq(v)+' م²':''}const c=$('puChk');if(c)c.innerHTML=puChkH()}
function puSaveInv(){const e=puE,m=$('puMsg'),s=puSup(e.sid);if(!s){m.textContent='اختار المورد';return}
  const L=e.ln.filter(puLineHas).map(l=>({n:String(l.n||'').trim(),w:puCm(l.w),h:puCm(l.h),q:rd2(nv(l.q)),p:rd2(nv(l.p)),priceText:String(l.p??'').trim()}));
  const amtOnly=!L.length,amtV=rd2(nv(e.amt));if(amtOnly&&!(amtV>0&&Number.isFinite(amtV))){m.textContent='اكتب المبلغ أو سطر واحد على الأقل';return}
  const bad=amtOnly?null:L.find(l=>!l.n||!(l.q>0&&Number.isFinite(l.q))||!(l.w>0&&l.h>0)||!Number.isFinite(l.p)||l.p<0||!l.priceText||!Number.isFinite(parseFloat(toEn(l.priceText))));if(bad){m.textContent=!bad.n?'اكتب النوع في كل سطر':!(bad.q>0&&Number.isFinite(bad.q))?'اكتب عدد الألواح لـ«'+bad.n+'»':!(bad.w>0&&bad.h>0)?'اكتب الطول والعرض بالسنتيمتر لـ«'+bad.n+'»':'اكتب سعر متر صحيح لـ«'+bad.n+'» (صفر لو مجاني فعلاً)';return}
  const due=e.ret||!e.due?null:new Date(e.due+'T12:00:00').getTime();if(due!==null&&(!Number.isFinite(due)||e.due<e.date)){m.textContent='الاستحقاق لا يسبق تاريخ الفاتورة';return}
  if(!e.ret&&(!Number.isFinite(nv(e.paid))||nv(e.paid)<0)){m.textContent='اكتب مبلغ مدفوع صحيح وغير سالب';return}
  L.forEach(l=>delete l.priceText);
  L.forEach(l=>{let it=S.items.find(i=>i.type==='mq'&&nkey(i.name)===nkey(l.n));if(!it){it={id:uid(),type:'mq',name:l.n,p:0,w:0,h:0};S.items.push(it);put('items',it)}l.iid=it.id;l.n=it.name});
  const tot=amtOnly?amtV:puStoredTotal(L),ts=puTs(e.date,e.ts),paper=nv(e.paper);
  let x=e.id&&S.purchases.find(y=>y.id===e.id);if(!x){x={id:uid()};S.purchases.push(x)}
  Object.assign(x,{sid:s.id,ts,type:'buy',amt:e.ret?-tot:tot,note:e.note.trim()});if(due!==null)x.due=due;else delete x.due;if(amtOnly){delete x.ln;delete x.calcV}else{x.ln=L;x.calcV=2}if(e.ref.trim())x.ref=e.ref.trim();else delete x.ref;if(e.ret)x.ret=1;else delete x.ret;if(Number.isFinite(paper)&&paper>0)x.paper=paper;else delete x.paper;put('purchases',x);
  const pd=e.ret?0:rd2(nv(e.paid));let pp=S.purchases.find(y=>y.pf===x.id&&y.type==='pay');
  if(pd>0){if(!pp){pp={id:uid(),pf:x.id};S.purchases.push(pp)}Object.assign(pp,{sid:s.id,ts:ts+1,type:'pay',amt:pd,how:e.how||puDefHow(),note:'مع فاتورة الشراء'});{const tv=!puCash(e.how)&&e.to?String(e.to).trim():'';if(tv)pp.to=tv;else delete pp.to}put('purchases',pp)}else if(pp)del('purchases',pp.id);
  const was=e.id;puSid=s.id;puE=null;{const tp=puStack[puStack.length-1];if(tp&&tp[0]==='sup')puStack.pop()}puV='sup';puDraw();window.scrollTo(0,0);try{syncNav()}catch(e){}toast((was?'✅ اتعدّلت ':'✅ اتسجّلت ')+(x.ret?'المرتجع':'الفاتورة')+' · '+f(tot)+(pd>0?' · دفعت '+f(pd):'')+' · عليك '+f(puBal(s.id)))}

/* ---- دفعة للمورد ---- */
function puNewPay(sid,x){puP=x?{id:x.id,sid:x.sid,amt:String(x.amt),how:x.how||puDefHow(),to:x.to||'',date:puDate(x.ts),note:x.note||'',ts:x.ts,buy:x.type!=='pay',owe:!!x.owe}:{id:null,sid:sid||'',amt:'',how:puDefHow(),date:puDate(Date.now()),note:'',ts:0};puGo('pay')}
function puPayH(){const p=puP,b=p.sid?puBal(p.sid):0;
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b>${p.buy?(p.owe?'➕ مبلغ عليّا':'🧾 مبلغ شراء'):'💵 دفعة للمورد'}${p.id?' <small class="mute">(تعديل)</small>':''}</b></div>
  <div class="purw"><select id="puS" aria-label="المورد">${puSupOpts(p.sid)}</select><input type="date" id="puD" value="${esc(p.date)}" aria-label="التاريخ"></div>
  <div class="purw"><input id="puA" inputmode="decimal" value="${esc(p.amt)}" placeholder="المبلغ" autocomplete="off" aria-label="المبلغ">${!p.buy&&b>0?`<button type="button" class="alt" data-pu="payall">كله ${f(b)}</button>`:''}</div>
  ${p.buy?'':`<div class="spc puhow">${puHowChips(p.how)}</div><input id="puTo" dir="ltr" inputmode="tel" value="${esc(p.to||'')}"${puCash(p.how)?' hidden':''} placeholder="حوّلت على رقم (اختياري)" autocomplete="off" aria-label="حوّلت على رقم">`}
  <input id="puNote" value="${esc(p.note)}" placeholder="ملاحظة (اختياري)" autocomplete="off" aria-label="ملاحظة">
  <div class="purw"><button type="button" class="main" data-pu="savepay">✅ حفظ</button>${p.id?'<button type="button" class="alt" data-pu="sendone">📤 ابعتها</button><button type="button" class="alt b-red" data-pu="delpay">🗑️ حذف</button>':''}</div><div class="info" id="puMsg" aria-live="polite"></div></div>`}
function puSavePay(){const p=puP,m=$('puMsg'),s=puSup(p.sid),a=rd2(nv(p.amt));if(!s){m.textContent='اختار المورد';return}if(!(a>0)){m.textContent='اكتب المبلغ';return}
  let x=p.id&&S.purchases.find(y=>y.id===p.id);if(!x){x={id:uid(),type:'pay'};S.purchases.push(x)}
  Object.assign(x,{sid:s.id,ts:puTs(p.date,p.ts),amt:a,note:p.note.trim()});if(x.type==='pay'){x.how=p.how||puDefHow();const tv=!puCash(x.how)&&p.to?String(p.to).trim():'';if(tv)x.to=tv;else delete x.to}put('purchases',x);
  puSid=s.id;puP=null;{const tp=puStack[puStack.length-1];if(tp&&tp[0]==='sup')puStack.pop()}puV='sup';puDraw();window.scrollTo(0,0);try{syncNav()}catch(e){}toast('✅ اتسجّل · عليك '+f(puBal(s.id)))}


/* ---- 📤 كشف حساب للمورد: الحساب القديم + الحركات + الرصيد، كرسالة واتساب على رقمه أو كصورة (v414) ---- */
var puSM='last';
const puLnTx=(l,x)=>fq(l.q)+' لوح '+l.n+' '+fq(l.w)+'×'+fq(l.h)+' × '+f(l.p)+' = '+f(puBookLn(l,x).tot);
const puMvName=x=>x.type==='pay'?(x.how?payEmo(x.how)+' دفعة '+x.how+(x.to?' على '+x.to:''):'💵 دفعة'):x.ob?'رصيد من قبل':x.owe?'➕ مبلغ عليّا':x.ret?'↩️ مرتجع':'🧾 فاتورة'+(x.ref?' #'+x.ref:'');
const puDMY=t=>{const d=new Date(t);return d.getDate()+'/'+(d.getMonth()+1)+'/'+d.getFullYear()};
/* بيرجّع: الرصيد قبل، الحركات، الرصيد بعد. one=حركة واحدة بس */
function puStmt(sid,mode,from,one){const l=puOf(sid);let a=0,i0=0,i1=l.length;
  if(one){i0=l.findIndex(x=>x.id===one);if(i0<0)return null;i1=i0+1}
  else if(mode==='last'){let k=-1;l.forEach((x,i)=>{if(x.type==='buy'&&!x.ob)k=i});i0=k<0?0:k}
  else if(mode==='date'&&from){const j=l.findIndex(x=>x.ts>=from);i0=j<0?l.length:j}
  l.slice(0,i0).forEach(x=>a=rd2(a+(x.type==='pay'?-1:1)*(+x.amt||0)));
  const mv=l.slice(i0,i1);let b=a;mv.forEach(x=>b=rd2(b+(x.type==='pay'?-1:1)*(+x.amt||0)));return{prev:a,mv,bal:b}}
function puStmtTx(s,st){const shop=lsv('shop','');let t='*كشف حساب'+(shop?' · '+shop:'')+'*\n👤 '+s.name+'\n📅 '+puDMY(Date.now())+'\n';
  if(st.prev||st.mv.length>1)t+='\nرصيد سابق: *'+f(st.prev)+'*\n';
  st.mv.forEach(x=>{const v=+x.amt||0;t+='\n'+puMvName(x)+' · '+puDMY(x.ts)+'\n'+(x.type==='pay'?'− ':'+ ')+f(Math.abs(v));if(x.ln)t+='\n'+x.ln.map(l=>'   ▫️ '+puLnTx(l,x)).join('\n');if(x.note&&!x.ln)t+='\n   ('+x.note+')';t+='\n'});
  return t+'\n━━━━━━━━\n*'+(st.bal<0?'ليّا عندك: ':'الرصيد اللي عليّا: ')+f(Math.abs(st.bal))+'*'}
function puStmtSpec(s,st){const rows=st.mv.map(x=>[(x.type==='pay'&&payImg(x.how)?'دفعة '+x.how+(x.to?' على '+x.to:''):puMvName(x))+' · '+puDMY(x.ts),(x.type==='pay'?'− ':'+ ')+f(Math.abs(+x.amt||0)),x.ln?x.ln.map(l=>fq(l.q)+' لوح '+l.n+' '+fq(l.w)+'×'+fq(l.h)).join('، '):(x.note||''),x.type==='pay'?'#15803d':'',x.type==='pay'?payImg(x.how):'']);
  return{title:'📋 كشف حساب',sub:s.name+' · '+puDMY(Date.now()),kpi:[['رصيد سابق',f(st.prev)],[st.bal<0?'ليّا عنده':'الرصيد اللي عليّا',f(Math.abs(st.bal)),'',st.bal>0?'#b42318':'#15803d']],sec:[{h:'الحركات',rows}],cap:'كشف حساب · '+s.name}}
async function puSendOut(s,st,how){if(!st||!st.mv.length){toast('مفيش حركات تتبعت');return}
  if(how==='img'){try{const b=await tgDraw(puStmtSpec(s,st)),file=new File([b],'كشف-'+s.name+'.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'كشف حساب'});return}await dl(b,file.name)}catch(e){if(e&&e.name==='AbortError')return;toast('الصورة ما اتبعتتش')}return}
  const tx=puStmtTx(s,st),w=s.phone?waNum(s.phone):'';if(w){window.open('https://wa.me/'+w+'?text='+encodeURIComponent(tx),'_blank','noopener');return}
  try{if(navigator.share){await navigator.share({text:tx});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(tx);toast('اتنسخ الكشف، الزقه في الواتساب (المورد ملوش رقم)')}catch(e){toast('المورد ملوش رقم')}}


/* ---- ☑️ اختار الفواتير وابعتها للمورد كصورة شكل فاتورة حقيقية (v419) ---- */
var puSelOn=false,puSel=new Set();
const puOpt={it:true,py:true,nt:true};
const puSelBar=()=>`<div class="pusbar"><div class="spc"><span id="puSelN" class="pusn">${plN(puSel.size,'فاتورة')}</span>${[['it','الأصناف'],['py','الدفعات'],['nt','الملاحظات']].map(([k,t])=>`<button type="button" data-puo="${k}" class="${puOpt[k]?'on':''}">${puOpt[k]?'☑️':'⬜'} ${t}</button>`).join('')}</div><div class="purw"><button type="button" class="alt puwa" data-pu="selwa" aria-label="رسالة واتساب للمورد"><i class="wai"></i> واتساب</button><button type="button" class="alt" data-pu="selimg" aria-label="مشاركة الفواتير صور"><i class="ic-share"></i> مشاركة</button><button type="button" class="alt" data-pu="selx" aria-label="إلغاء الاختيار">✖</button></div></div>`;
const puInvNm=x=>x.ob?'رصيد من قبل':x.owe?'مبلغ عليّا':x.ret?'مرتجع':'فاتورة شراء';
/* صورة فاتورة واحدة: هيدر · جدول الأصناف · الإجمالي · المدفوع منها · الباقي · الملاحظات · رصيد المورد */
function puInvImg(s,d,bal){const W=1080,P=40,F=(z,w)=>(w||400)+' '+z+'px system-ui,"Segoe UI",Tahoma,Arial,sans-serif',x0=d.x,L=puOpt.it?(x0.ln||[]):[],RH=60,shop=lsv('shop','');
  const cols=[{k:'الصنف',x:W-P-12,a:'right'},{k:'المقاس',x:560,a:'center'},{k:'عدد',x:450,a:'center'},{k:'م²',x:350,a:'center'},{k:'سعر المتر',x:230,a:'center'},{k:'القيمة',x:P+12,a:'left'}];
  const noteL=puOpt.nt&&x0.note?String(x0.note):'',alv=puOpt.py?d.al:[];const H=250+(L.length?56+L.length*RH:RH)+70+(alv.length?98+alv.length*54:0)+(puOpt.py?80:0)+(noteL?110:0)+90;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');c.direction='rtl';
  c.fillStyle='#fff';c.fillRect(0,0,W,H);c.fillStyle='#1f5f3f';c.fillRect(0,0,W,150);
  c.fillStyle='#fff';c.textAlign='right';c.font=F(46,700);c.fillText('🧾 '+puInvNm(x0)+(x0.ref?' #'+x0.ref:''),W-P,66);c.font=F(30);c.fillStyle='#d9e8df';c.fillText('المورد: '+s.name,W-P,118);c.textAlign='left';c.fillText(puDMY(x0.ts),P,118);c.textAlign='right';
  if(shop){c.textAlign='left';c.font=F(32,700);c.fillStyle='#fff';c.fillText(shop,P,66)}
  let y=180;
  if(L.length){c.fillStyle='#eef3f0';c.fillRect(P,y,W-P*2,56);c.fillStyle='#374151';c.font=F(27,700);cols.forEach(o=>{c.textAlign=o.a;c.fillText(o.k,o.x,y+37)});y+=56;
    L.forEach((l,i)=>{const {m2,tot:v}=puBookLn(l,x0);c.fillStyle=i%2?'#fafbfa':'#fff';c.fillRect(P,y,W-P*2,RH);c.fillStyle='#e5e7eb';c.fillRect(P,y+RH-1,W-P*2,1);c.fillStyle='#111827';c.font=F(30,600);
      const vals=[l.n,fq(l.w)+'×'+fq(l.h),fq(l.q),fq(m2),f(l.p),f(v)];cols.forEach((o,k)=>{c.textAlign=o.a;c.font=F(k===0?30:29,k===0||k===5?700:400);let t=String(vals[k]);if(k===0)while(c.measureText(t).width>W-P-12-640&&t.length>3)t=t.slice(0,-2);c.fillText(t,o.x,y+40)});y+=RH})}
  else{c.fillStyle='#111827';c.font=F(32,600);c.textAlign='right';c.fillText(puInvNm(x0),W-P-12,y+40);y+=RH}
  c.fillStyle='#1f5f3f';c.fillRect(P,y+6,W-P*2,3);y+=20;c.fillStyle='#111827';c.textAlign='right';c.font=F(36,700);c.fillText('الإجمالي',W-P-12,y+38);c.textAlign='left';c.fillText(f(d.tot),P+12,y+38);y+=70;
  if(alv.length){const pn=a=>{const p=a.p||{};const m=a.cr?'من رصيدي عندك':a.sp?'باقي دفعة':'';const nt=p.note&&p.note!=='مع فاتورة الشراء'?String(p.note):'';return[m,nt].filter(Boolean).join(' · ')},hasN=alv.some(a=>pn(a));
    c.textAlign='right';c.fillStyle='#374151';c.font=F(30,700);c.fillText('المدفوع منها',W-P-12,y+34);y+=50;
    c.fillStyle='#eef3f0';c.fillRect(P,y,W-P*2,48);c.fillStyle='#374151';c.font=F(26,700);c.textAlign='right';c.fillText('التاريخ',W-P-14,y+32);c.fillText('الطريقة',W-P-250,y+32);if(hasN)c.fillText('ملاحظة',W-P-560,y+32);c.textAlign='left';c.fillText('المبلغ',P+14,y+32);y+=48;
    alv.forEach((a,i)=>{const p=a.p||{},how=p.type==='pay'?(p.how||'دفعة'):'مرتجع';c.fillStyle=i%2?'#fafbfa':'#fff';c.fillRect(P,y,W-P*2,54);c.fillStyle='#e5e7eb';c.fillRect(P,y+53,W-P*2,1);
      c.textAlign='right';c.fillStyle='#111827';c.font=F(28);c.fillText(p.ts?puDMY(p.ts):'—',W-P-14,y+37);
      let hx=W-P-250;const im=p.type==='pay'?tgIm(payImg(p.how)):null;if(im&&im.complete&&im.naturalWidth){const ih=30,iw=Math.min(54,ih*im.naturalWidth/im.naturalHeight);c.drawImage(im,hx-iw,y+11,iw,ih);hx-=iw+8}
      c.fillStyle='#111827';c.font=F(28,600);c.fillText(how,hx,y+37);
      if(hasN){let nt=pn(a);c.fillStyle='#6b7280';c.font=F(25);const mx=W-P-560-(P+190);while(c.measureText(nt).width>mx&&nt.length>3)nt=nt.slice(0,-2);c.fillText(nt,W-P-560,y+36)}
      c.textAlign='left';c.fillStyle='#15803d';c.font=F(30,700);c.fillText('− '+f(a.amt),P+14,y+37);y+=54})}
  if(puOpt.py){c.fillStyle=d.rem>.005?'#fdecec':'#e8f5ec';c.fillRect(P,y,W-P*2,66);c.textAlign='right';c.fillStyle=d.rem>.005?'#b42318':'#15803d';c.font=F(36,700);c.fillText(d.rem>.005?'الباقي من الفاتورة':'✅ الفاتورة اتدفعت كلها',W-P-16,y+44);if(d.rem>.005){c.textAlign='left';c.fillText(f(d.rem),P+16,y+44)}y+=80}
  if(noteL){c.fillStyle='#fffbeb';c.fillRect(P,y,W-P*2,90);c.fillStyle='#92400e';c.textAlign='right';c.font=F(28);let t='📝 '+noteL;while(c.measureText(t).width>W-P*2-30&&t.length>5)t=t.slice(0,-2);c.fillText(t,W-P-16,y+54);y+=110}
  c.fillStyle='#6b7280';c.textAlign='right';c.font=F(30,600);c.fillText((bal<0?'ليّا عندك: ':'إجمالي اللي عليّا ليك: ')+f(Math.abs(bal)),W-P,y+44);
  return new Promise(r=>cv.toBlob(r,'image/png'))}
function puSelList(s){const A=puAlloc(s.id);return A.D.filter(d=>puSel.has(d.x.id))}
async function puSelImgs(s){const L=puSelList(s);if(!L.length){toast('اختار فاتورة على الأقل');return}const bal=puBal(s.id),files=[];
  for(const d of L){const b=await puInvImg(s,d,bal);files.push(new File([b],puInvNm(d.x)+(d.x.ref?'-'+d.x.ref:'')+'-'+puDMY(d.x.ts).replace(/\//g,'-')+'.png',{type:'image/png'}))}
  try{if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:'فواتير '+s.name});return}}catch(e){if(e&&e.name==='AbortError')return}
  for(const fl of files)await dl(fl,fl.name)}
function puSelTx(s){const L=puSelList(s),shop=lsv('shop','');let t='*'+(shop||'فواتير')+'*\n👤 '+s.name+'\n';
  L.forEach(d=>{const x=d.x;t+='\n━━━━━━━━\n🧾 *'+puInvNm(x)+(x.ref?' #'+x.ref:'')+'* · '+puDMY(x.ts)+'\n';if(x.ln&&puOpt.it)t+=x.ln.map(l=>'▫️ '+puLnTx(l,x)).join('\n')+'\n';t+='الإجمالي: *'+f(d.tot)+'*\n';
    if(puOpt.py)d.al.forEach(a=>{const p=a.p||{};t+='− '+f(a.amt)+' '+(p.type==='pay'?'دفعة '+(p.how||''):'مرتجع')+(p.ts?' '+puDMY(p.ts):'')+(a.cr?' (من رصيدي عندك)':a.sp?' (باقي دفعة)':'')+(puOpt.nt&&p.note&&p.note!=='مع فاتورة الشراء'?' — '+p.note:'')+'\n'});
    if(puOpt.py)t+=d.rem>.005?'الباقي: *'+f(d.rem)+'*\n':'✅ اتدفعت كلها\n';if(x.note&&puOpt.nt)t+='📝 '+x.note+'\n'});
  const b=puBal(s.id);return t+'\n━━━━━━━━\n*'+(b<0?'ليّا عندك: ':'إجمالي اللي عليّا: ')+f(Math.abs(b))+'*'}

/* ---- كشف الحساب: آخر فاتورة واللي بعدها، والأقدم في «المزيد» شهر شهر (v424) ---- */
var puMore=false;
const puMonKey=t=>{const d=new Date(t);return d.getFullYear()*100+d.getMonth()};
function puStmtH(rows,DM){if(!rows.length)return'<div class="mute">لسه مفيش حاجة. سجّل أول فاتورة.</div>';
  const bi=[];rows.forEach((r,i)=>{if(!r.pay&&DM.get(r.x.id))bi.push(i)});let k=rows.length;
  if(bi.length){let cut=bi[0];if(DM.get(rows[bi[0]].x.id).rem<=.005&&bi[1]!=null)cut=bi[1];k=cut+1}
  const head='<tr><th>اليوم</th><th>البيان</th><th>المبلغ</th><th>الرصيد</th></tr>',row=r=>puRowH(r.x,r.v,r.pay,r.run,r.pay?null:DM.get(r.x.id)),shown=rows.slice(0,k),older=rows.slice(k);
  let h='<table class="xl">'+head+shown.map(row).join('')+(older.length?'<tr class="puprev"><td colspan="3">رصيد سابق</td><td class="num"><b>'+f(older[0].run)+'</b></td></tr>':'')+'</table>';
  if(older.length){const n=older.filter(r=>!r.pay&&DM.get(r.x.id)).length;h+='<button type="button" class="alt pumore" data-pumore="1">'+(puMore?'⬆ إخفاء الأقدم':'⬇ المزيد: أقدم ('+plN(n,'فاتورة')+')')+'</button>';
    if(puMore){const G=[];older.forEach(r=>{const key=puMonKey(r.x.ts);let g=G[G.length-1];if(!g||g.k!==key){g={k:key,t:r.x.ts,rows:[]};G.push(g)}g.rows.push(r)});
      h+=G.map(g=>'<details class="pumo"><summary>'+esc(tgMon(g.t))+' · '+plN(g.rows.length,'حركة')+'</summary><table class="xl">'+g.rows.map(row).join('')+'</table></details>').join('')}}
  return h}

/* ---- 📊 تقرير المشتريات: شهر أو سنة، توتال الأصناف وتوتال الفواتير (v424) ---- */
var puRM=Date.now(),puRY=false;
function puRepRange(){const d=new Date(puRM);return puRY?[new Date(d.getFullYear(),0,1).getTime(),new Date(d.getFullYear()+1,0,1).getTime()]:[new Date(d.getFullYear(),d.getMonth(),1).getTime(),new Date(d.getFullYear(),d.getMonth()+1,1).getTime()]}
function puRepData(a,b){const inv=S.purchases.filter(x=>x.type==='buy'&&!x.ob&&!x.owe&&x.ts>=a&&x.ts<b&&puSup(x.sid)).sort((x,y)=>x.ts-y.ts),it=new Map(),su=new Map();let tot=0,m2=0,plain=0,ql=0;
  inv.forEach(x=>{const v=+x.amt||0,sg=x.ret?-1:1;tot=rd2(tot+v);const sp=su.get(x.sid)||{v:0,n:0};sp.v=rd2(sp.v+v);sp.n++;su.set(x.sid,sp);
    if(x.ln&&x.ln.length)x.ln.forEach(l=>{const a=puBookLn(l,x),mm=a.m2*sg,vv=a.tot*sg,k=nkey(l.n),o=it.get(k)||{n:l.n,q:0,m2:0,v:0};o.q=rd2(o.q+l.q*sg);o.m2+=mm;o.v+=vv;it.set(k,o);m2+=mm;ql=rd2(ql+l.q*sg)});else plain=rd2(plain+v)});
  const pay=rd2(S.purchases.filter(x=>x.type==='pay'&&!x.ob&&x.ts>=a&&x.ts<b&&puSup(x.sid)).reduce((s,x)=>s+(+x.amt||0),0));
  return{inv,tot,m2,ql,plain,pay,items:[...it.values()].sort((x,y)=>y.v-x.v),supp:[...su].map(([id,o])=>({s:puSup(id),...o})).sort((x,y)=>y.v-x.v)}}
const puRepLbl=()=>puRY?String(new Date(puRM).getFullYear()):tgMon(puRM);
function puRepH(){const[a,b]=puRepRange(),d=puRepData(a,b);
  return`<div class="card puinv"><div class="puh"><button type="button" class="lnk" data-pu="back" aria-label="رجوع">→</button><b>📊 تقرير المشتريات</b><button type="button" class="alt purtg" data-pu="repsend" aria-label="ابعته على تيليجرام"><i class="ic-tg"></i></button></div>
  <div class="purw purp"><button type="button" class="alt" data-pu="repp" aria-label="السابق">›</button><b class="purl">${esc(puRepLbl())}</b><button type="button" class="alt" data-pu="repn" aria-label="التالي">‹</button><button type="button" class="alt${puRY?' on':''}" data-pu="repy">سنة</button></div></div>
  <div class="puk"><div><small>🛒 إجمالي المشتريات</small><b class="num">${f(d.tot)}</b></div><div><small>🧾 عدد الفواتير</small><b class="num">${d.inv.length}</b></div><div><small>📐 الأمتار</small><b class="num">${fq(d.m2)} م²</b></div><div><small>💵 دفعت للموردين</small><b class="num ok">${f(d.pay)}</b></div></div>
  ${d.items.length||d.plain?`<div class="card pul"><b class="pusec2">📦 توتال الأصناف</b><table class="xl"><tr><th>الصنف</th><th>لوح</th><th>م²</th><th>القيمة</th></tr>${d.items.map(o=>`<tr><td class="tn">${esc(o.n)}</td><td class="num">${fq(o.q)}</td><td class="num">${fq(o.m2)}</td><td class="num"><b>${f(o.v)}</b></td></tr>`).join('')}${d.plain?`<tr><td class="tn">فواتير من غير أصناف</td><td></td><td></td><td class="num"><b>${f(d.plain)}</b></td></tr>`:''}<tr class="puprev"><td>الإجمالي</td><td class="num">${fq(d.ql)}</td><td class="num">${fq(d.m2)}</td><td class="num"><b>${f(d.tot)}</b></td></tr></table></div>`:''}
  ${d.supp.length?`<div class="card pul"><b class="pusec2">🚚 توتال الموردين</b><table class="xl"><tr><th>المورد</th><th>فواتير</th><th>القيمة</th></tr>${d.supp.map(o=>`<tr data-pusup="${esc(o.s.id)}" style="cursor:pointer"><td class="tn">${esc(o.s.name)}</td><td class="num">${o.n}</td><td class="num"><b>${f(o.v)}</b></td></tr>`).join('')}</table></div>`:''}
  <div class="card pul"><b class="pusec2">🧾 توتال الفواتير</b>${d.inv.length?`<table class="xl"><tr><th>اليوم</th><th>البيان</th><th>المبلغ</th></tr>${d.inv.slice().reverse().map(x=>`<tr data-puinv="${esc(x.id)}" style="cursor:pointer"><td class="num">${puDM(x.ts)}</td><td class="tn">${esc(puSup(x.sid).name)}${x.ref?' #'+esc(x.ref):''}${x.ret?' ↩':''}<small class="mute">${x.ln&&x.ln.length?esc(x.ln.map(q=>q.n+' ×'+fq(q.q)).join('، ')):esc(x.note||'مبلغ بس')}</small></td><td class="num"><b>${f(Math.abs(+x.amt||0))}</b></td></tr>`).join('')}</table>`:'<div class="mute">مفيش مشتريات في الفترة دي.</div>'}</div>`}
function puRepSpec(a,b,lbl){const d=puRepData(a,b);if(!d.inv.length)return null;
  return{k:'bu',title:'🛒 مشتريات',sub:lbl,kpi:[['🛒 إجمالي المشتريات',f(d.tot),plN(d.inv.length,'فاتورة')],['📐 الأمتار',fq(d.m2)+' م²',fq(d.ql)+' لوح'],['💵 دفعت للموردين',f(d.pay),'',TGC.grn],['🧾 متوسط الفاتورة',f(Math.round(d.tot/d.inv.length))]],
    sec:[{h:'📦 توتال الأصناف',rows:d.items.slice(0,15).map(o=>[o.n,f(o.v),fq(o.m2)+' م² · '+fq(o.q)+' لوح']).concat(d.plain?[['فواتير من غير أصناف',f(d.plain)]]:[])},{h:'🚚 توتال الموردين',rows:d.supp.slice(0,12).map(o=>[o.s.name,f(o.v),plN(o.n,'فاتورة')])}],foot:'إجمالي '+plN(d.inv.length,'فاتورة')+' · '+f(d.tot),cap:'🛒 مشتريات '+lbl}}
const tgBuTx=()=>{const[b]=monRange(Date.now()),[a]=monRange(b-864e5);return puRepSpec(a,b,tgMon(a))};

/* ---- الأحداث ---- */
$('pu').addEventListener('click',e=>{const t=e.target;{const ex=t.closest('[data-puex]');if(ex){const tr=document.querySelector('#pu tr[data-px="'+ex.dataset.puex+'"]');if(tr){tr.hidden=!tr.hidden;ex.classList.toggle('open',!tr.hidden)}return}const po=t.closest('[data-puo]');if(po){puOpt[po.dataset.puo]=!puOpt[po.dataset.puo];puDraw();return}if(t.closest('.pusel'))return}const r=t.closest('[data-pusup],[data-puinv],[data-pue]');
  const b=t.closest('[data-pu],[data-pux],[data-puh],[data-pus]');
  if(b&&b.dataset.pus){puSM=b.dataset.pus;b.parentNode.querySelectorAll('[data-pus]').forEach(x=>x.classList.toggle('on',x===b));const d=$('puSD');if(d)d.hidden=puSM!=='date';return}
  if(t.closest('[data-pumore]')){puMore=!puMore;puDraw();return}
  if(b&&b.dataset.puh){const h=b.dataset.puh,st=puE||puP;if(st)st.how=h;b.parentNode.querySelectorAll('[data-puh]').forEach(x=>x.classList.toggle('on',x===b));const ti=$('puTo');if(ti&&st){ti.hidden=puCash(h);if(!puCash(h)&&!ti.value){const lt=S.purchases.filter(y=>y.type==='pay'&&y.sid===st.sid&&y.how===h&&y.to).sort((a,c)=>c.ts-a.ts)[0];if(lt){ti.value=lt.to;st.to=lt.to}}}return}
  if(b&&b.dataset.pux!=null){puE.ln.splice(+b.dataset.pux,1);if(!puE.ln.length)puE.ln.push(puNewLn());$('puLns').innerHTML=puE.ln.map((l,i)=>puLnH(l,i)).join('');puLiveTot();return}
  if(b){const k=b.dataset.pu,s=puSup(puSid);
    if(k==='back')return puBack();
    if(k==='send'){puSelOn=!puSelOn;if(puSelOn&&s){puSel=new Set(puAlloc(s.id).D.filter(d=>d.rem>.005).map(d=>d.x.id))}puDraw();const e2=document.querySelector('#pu .puinvs');if(e2)e2.scrollIntoView({block:'start',behavior:'smooth'});return}
    if(k==='selx'){puSelOn=false;puDraw();return}
    if(k==='selimg'&&s)return puSelImgs(s);
    if(k==='selwa'&&s){if(!puSel.size){toast('اختار فاتورة على الأقل');return}const tx=puSelTx(s),w=s.phone?waNum(s.phone):'';if(w){window.open('https://wa.me/'+w+'?text='+encodeURIComponent(tx),'_blank','noopener');return}(async()=>{try{if(navigator.share){await navigator.share({text:tx});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(tx);toast('اتنسخ، الزقه في الواتساب')}catch(e){}})();return}
    if(k==='sendwa'||k==='sendimg'){if(!s)return;const fr=puSM==='date'&&$('puSD').value?new Date($('puSD').value+'T00:00:00').getTime():0;if(puSM==='date'&&!fr){$('puSD').focus();return}return puSendOut(s,puStmt(s.id,puSM,fr),k==='sendimg'?'img':'wa')}
    if(k==='sendone'){const id=(puE||puP||{}).id,x=S.purchases.find(y=>y.id===id);if(!x)return;const sp=puSup(x.sid);if(sp)puSendOut(sp,puStmt(sp.id,'',0,id),'wa');return}
    if(k==='owe'){const o=$('puOwe');o.hidden=!o.hidden;if(!o.hidden)$('puOA').focus();return}
    if(k==='owesave'&&s){const a=rd2(nv($('puOA').value)),n=$('puON').value.trim();if(!(a>0)){$('puOA').focus();return}const o={id:uid(),sid:s.id,ts:Date.now(),type:'buy',amt:a,owe:1,note:n};S.purchases.push(o);put('purchases',o);$('puOA').value='';$('puON').value='';puDraw();toast('✅ اتسجّل عليك '+f(a)+' · الإجمالي '+f(puBal(s.id)));return}
    if(k==='rep'){puRM=Date.now();puRY=false;return puGo('rep')}
    if(k==='repp'||k==='repn'){const d=new Date(puRM);puRY?d.setFullYear(d.getFullYear()+(k==='repn'?1:-1)):d.setMonth(d.getMonth()+(k==='repn'?1:-1));puRM=d.getTime();puDraw();return}
    if(k==='repy'){puRY=!puRY;puDraw();return}
    if(k==='repsend'){if(!tgOn()){toast('اربط تيليجرام الأول (الإعدادات ← تيليجرام)');return}const[a,b]=puRepRange(),sp=puRepSpec(a,b,puRepLbl());if(!sp){toast('مفيش مشتريات في الفترة دي');return}tgSendSpec(sp).then(()=>toast('✅ اتبعت على تيليجرام')).catch(e=>toast('⚠ '+e.message));return}
    if(k==='owed')return puGo('owed');if(k==='month')return puGo('month');if(k==='new')return puNewInv(puV==='sup'?puSid:'',false);
    if(k==='ret')return puNewInv(puSid,true);
    if(k==='pay')return puNewPay(puV==='sup'?puSid:'');
    if(k==='addsup'){const a=$('puAdd');a.hidden=!a.hidden;if(!a.hidden)$('puNS').focus();return}
    if(k==='savesup'){const n=$('puNS').value.trim();if(!n){$('puAM').textContent='اكتب الاسم';return}if(S.suppliers.some(x=>nkey(x.name)===nkey(n))){$('puAM').textContent='المورد ده موجود';return}const o={id:uid(),name:n,phone:normPhones($('puNP').value.trim())};S.suppliers.push(o);put('suppliers',o);puSid=o.id;puGo('sup');toast('✅ اتضاف '+n);return}
    if(k==='edsup'){puEdS=!puEdS;puDraw();return}
    if(k==='savedsup'&&s){const n=$('puEN').value.trim();if(!n){$('puEM').textContent='اكتب الاسم';return}s.name=n;s.phone=normPhones($('puEP').value.trim());put('suppliers',s);
      const v=rd2(nv($('puOB').value));let ob=S.purchases.find(x=>x.sid===s.id&&x.ob);
      if(v>0){if(!ob){const l=puOf(s.id);ob={id:uid(),sid:s.id,type:'buy',ob:1,ts:l.length?l[0].ts-1:Date.now(),note:'رصيد من قبل'};S.purchases.push(ob)}ob.amt=v;put('purchases',ob)}else if(ob)del('purchases',ob.id);
      puEdS=false;puDraw();toast('✅ اتحفظ');return}
    if(k==='delsup'&&s){if(S.purchases.some(x=>x.sid===s.id)){$('puEM').textContent='المورد ليه حركات، احذفها الأول';return}if(!ok2(b))return;del('suppliers',s.id);puEdS=false;puBack();toast('اتحذف المورد');return}
    if(k==='addln'){puE.ln.push(puNewLn());$('puLns').insertAdjacentHTML('beforeend',puLnH(puE.ln[puE.ln.length-1],puE.ln.length-1));const r=$('puLns').lastElementChild;r.querySelector('.pN').focus();try{r.scrollIntoView({block:'center'})}catch(_){}return}
    if(k==='paidall'){puE.paid=String(puSum(puE));$('puPd').value=puE.paid;return}
    if(k==='payall'){puP.amt=String(puBal(puP.sid));$('puA').value=puP.amt;return}
    if(k==='saveinv')return puSaveInv();
    if(k==='savepay')return puSavePay();
    if(k==='delinv'||k==='delpay'){if(!ok2(b))return;const id=(puE||puP).id,pp=S.purchases.find(y=>y.pf===id&&y.type==='pay');del('purchases',id);if(pp)del('purchases',pp.id);puE=null;puP=null;puBack();toast('اتحذفت');return}
    return}
  if(r){if(r.dataset.pusup){puSid=r.dataset.pusup;puEdS=false;puSelOn=false;puMore=false;return puGo('sup')}
    const x=S.purchases.find(y=>y.id===(r.dataset.puinv||r.dataset.pue));if(!x)return;puSid=x.sid;
    if(x.type==='buy'&&!x.ob&&!x.owe)return puEditInv(x);return puNewPay(x.sid,x)}});
$('pu').addEventListener('input',e=>{const t=e.target;
  if(puE){const ln=t.closest('.puln');if(ln){const l=puE.ln[+ln.dataset.i];if(!l)return;const K={pN:'n',pW:'w',pH:'h',pQ:'q',pP:'p'};for(const k in K)if(t.classList.contains(k))l[K[k]]=t.value;const x=puLn(l);ln.querySelector('.pV').textContent=x.tot?f(x.tot):'';ln.querySelector('.pS').textContent=x.ar?'اللوح '+fq(x.ar)+' م²'+(x.sheet?' · '+f(x.sheet)+' ج':''):'';puLiveTot();return}
    if(t.id==='puDue')puE.due=t.value;if(t.id==='puR')puE.ref=t.value;if(t.id==='puAmt'){puE.amt=t.value;puLiveTot()}if(t.id==='puPaper'){puE.paper=t.value;puLiveTot()}if(t.id==='puPd')puE.paid=t.value;if(t.id==='puTo')puE.to=t.value;if(t.id==='puNote')puE.note=t.value;if(t.id==='puD')puE.date=t.value}
  if(puP){if(t.id==='puA')puP.amt=t.value;if(t.id==='puTo')puP.to=t.value;if(t.id==='puNote')puP.note=t.value;if(t.id==='puD')puP.date=t.value}});
$('pu').addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.psel){if(t.checked)puSel.add(t.dataset.psel);else puSel.delete(t.dataset.psel);const n=$('puSelN');if(n)n.textContent=plN(puSel.size,'فاتورة');return}if(t.id==='puS'){if(puE)puE.sid=t.value;if(puP){puP.sid=t.value;puDraw()}}if(t.id==='puD'){if(puE)puE.date=t.value;if(puP)puP.date=t.value}
  /* لما تختار نوع اشتريته قبل كده: آخر مقاس وسعر متر اتشرى بيه يتحطوا لوحدهم */
  if(puE&&t.classList.contains('pN')){const ln=t.closest('.puln'),l=puE.ln[+ln.dataset.i];if(!l||l.w||l.p)return;const k=nkey(l.n),pv=S.purchases.filter(x=>x.ln&&!x.ret).sort((a,b)=>b.ts-a.ts).flatMap(x=>x.ln).find(q=>nkey(q.n)===k);if(!pv)return;l.w=String(pv.w);l.h=String(pv.h);l.p=String(pv.p);ln.outerHTML=puLnH(l,+ln.dataset.i);puLiveTot();const n=$('puLns').children[+ln.dataset.i];if(n)n.querySelector('.pQ').focus()}});
