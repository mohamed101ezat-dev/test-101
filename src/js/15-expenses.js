/* المصروفات: {id,ts,amt,cat,note}، بتتزامن وتتنسخ زي الفواتير */
function monRange(ts){const d=new Date(ts);return[new Date(d.getFullYear(),d.getMonth(),1).getTime(),new Date(d.getFullYear(),d.getMonth()+1,1).getTime()]}
function exIn(a,b){return S.expenses.filter(x=>x.ts>=a&&x.ts<b)}
function exTot(l){return rd2(l.reduce((s,x)=>s+(+x.amt||0),0))}
function exMonTs(){const m=/^(\d{4})-(\d{2})$/.exec($('exMon').value);return m?new Date(+m[1],+m[2]-1,1).getTime():Date.now()}
function puIn(a,b){const l=S.purchases.filter(x=>x.ts>=a&&x.ts<b&&!x.ob);return{n:l.length,...finPurchaseParts(l),pay:exTot(l.filter(x=>x.type==='pay'))}}
/* v426 — حساب مالي موحّد. المشتريات تزيد المخزون؛ الدفعات تقلل السيولة؛ تكلفة البيع محفوظة مع كل بند. */
function finIsCash(h){return !String(h||'').trim()||/^(كاش|نقدي|نقدى|نقدا|نقدًا|نقداً)$/.test(String(h).trim())}
function finAvgCost(it){try{return s2Cpm(it)}catch(_){return 0}}
function finHasCost(x){return x&&x.k!==null&&x.k!==undefined&&x.k!==''&&Number.isFinite(+x.k)}
function finPhysicalQty(x){return x.t==='mq'?(+x.w>0&&+x.h>0&&+x.c>0?(+x.w)*(+x.h)*(+x.c)/1e4:0):(+x.c||0)}
function finSameMaterial(x,y){if(!x||!y||x.t!==y.t||!!x.rt!==!!y.rt)return false;
  const same=x.i&&y.i?x.i===y.i:nkey(x.n)===nkey(y.n);
  return same&&Math.min(+x.w||0,+x.h||0)===Math.min(+y.w||0,+y.h||0)&&Math.max(+x.w||0,+x.h||0)===Math.max(+y.w||0,+y.h||0)}
function finRowCost(x,it,snap,editing,avg){
  /* تعديل السعر أو العدد لا يستبدل تكلفة الفاتورة القديمة بسعر اليوم. مرتجع مرتبط يعكس تكلفة البيع الأصلي. */
  if(snap){const old=snap.row||{},ref=snap.ret?{...old,rt:1}:old;
    if(finSameMaterial(x,ref)){if(!finHasCost(old)||!(+old.c>0))return null;
      return{k:rd2((snap.ret?-Math.abs(+old.k):+old.k)*(+x.c/+old.c)),ks:old.ks||'saved',...(Number.isFinite(+old.kr)&&old.kr!=null?{kr:+old.kr}:{})}}
    if(editing||x.rt)return null;
  }
  if(editing||x.rt||!it)return null;
  const q=finPhysicalQty(x);if(!(q>0))return null;
  let rate=+it.cp||0,ks='manual';if(!(rate>0)&&x.t==='mq'&&avg>0){rate=avg;ks='avg'}
  return rate>0?{k:rd2(q*rate),ks,kr:rate}:null;
}
function finCostInfo(recs){let sales=0,cost=0,knownMargin=0,missing=0,missingValue=0,known=0,estimated=0;
  for(const r of recs){if(r.type!=='inv')continue;sales+=val(r);
    const rows=(r.rows||[]).filter(x=>x&&(x.n||+x.v||+x.c||x.cols));
    if(!rows.length&&val(r)!==0){missing++;missingValue+=Math.abs(val(r));continue}
    for(const x of rows){if(!finHasCost(x)){missing++;missingValue+=Math.abs(+x.v||0);continue}known++;cost+=+x.k;knownMargin+=(+x.v||0)-(+x.k);if(x.ks==='avg')estimated++}
  }
  sales=rd2(sales);cost=rd2(cost);return{sales,cost,known,missing,missingValue:rd2(missingValue),estimated,complete:missing===0,gross:missing===0?rd2(sales-cost):null,knownMargin:rd2(knownMargin)}
}
function finPurchaseParts(purchases){
  const P=(purchases||[]).filter(x=>!x.ob&&x.type==='buy'),real=P.filter(x=>!x.owe);
  const buyGross=exTot(real.filter(x=>+x.amt>0)),buyReturns=-exTot(real.filter(x=>+x.amt<0));
  return{buyGross,buyReturns,buy:rd2(buyGross-buyReturns),supplierAdjust:exTot(P.filter(x=>x.owe))};
}
function finMethodFlows(recs,expenses,purchases){
  const M=new Map(), add=(n,k,v)=>{n=finIsCash(n)?'نقدي':(typeof pmCanon==='function'?pmCanon(n):String(n).trim());if(!M.has(n))M.set(n,{name:n,in:0,expenses:0,supplier:0});M.get(n)[k]+=+v||0};
  for(const r of recs){const a=pdBy(r),total=+pd(r)||0;for(const [n,v] of a)add(n,'in',v);const delta=rd2(total-a.reduce((s,x)=>s+(+x[1]||0),0));if(delta)add(a[0]?.[0]||'نقدي','in',delta)}
  for(const x of expenses||[])add(x.how,'expenses',x.amt);
  for(const x of purchases||[])if(x.type==='pay'&&!x.ob)add(x.how,'supplier',x.amt);
  return [...M.values()].map(x=>({...x,in:rd2(x.in),expenses:rd2(x.expenses),supplier:rd2(x.supplier),net:rd2(x.in-x.expenses-x.supplier)})).filter(x=>x.in||x.expenses||x.supplier).sort((a,b)=>(b.name==='نقدي')-(a.name==='نقدي')||a.name.localeCompare(b.name,'ar'));
}
function finTotals(recs,expenses,purchases,waste=0){const C=finCostInfo(recs),E=expenses||[],P=(purchases||[]).filter(x=>!x.ob),methods=finMethodFlows(recs,E,P);
  const receipts=rd2(recs.reduce((s,r)=>s+(+pd(r)||0),0)),cashIn=methods.find(x=>x.name==='نقدي')?.in||0;
  const opEx=exTot(E),cashEx=exTot(E.filter(x=>finIsCash(x.how))),supPay=exTot(P.filter(x=>x.type==='pay')),supCash=exTot(P.filter(x=>x.type==='pay'&&finIsCash(x.how)));
  waste=rd2(+waste||0);
  return{...C,...finPurchaseParts(P),methods,receipts,cashIn,transferIn:rd2(receipts-cashIn),opEx,cashEx,supPay,supCash,waste,netProfit:C.complete?rd2(C.gross-opEx-waste):null,cashFlow:rd2(receipts-opEx-supPay),drawerFlow:rd2(cashIn-cashEx-supCash)};
}
function finPeriod(a,b,recs){return finTotals(recs||S.invoices.filter(r=>r.ts>=a&&r.ts<b),exIn(a,b),S.purchases.filter(x=>x.ts>=a&&x.ts<b),skWasteRange(a,b).v)}
function finProfitLabel(F){return F.estimated?'صافي الربح التقديري':'صافي الربح حسب التكلفة المسجلة'}
function finProfitNotice(F){return F.missing?'⚠ '+F.missing+' بند بلا تكلفة (قيمة '+f(F.missingValue)+' ج). الربح الكلي غير مكتمل.':F.estimated?'بعض التكاليف تقديرية من تقييم المخزن وقت البيع.':''}
function finProfitRows(F){return [['المبيعات بعد الخصم والإضافات',f(F.sales)],[F.complete?'− تكلفة البضاعة المباعة':'− التكلفة المعروفة فقط',f(F.cost)],['مجمل الربح',F.complete?f(F.gross):'غير مكتمل'],['− مصروفات التشغيل',f(F.opEx)],...(F.waste?[['− الهالك المسجل',f(F.waste)]]:[]),['= '+finProfitLabel(F),F.complete?f(F.netProfit):'غير مكتمل',1]]}
function finFlowRows(F){return [['إجمالي التحصيل',f(F.receipts)],['منه كاش',f(F.cashIn)],['منه تحويلات',f(F.transferIn)],['− مصروفات التشغيل',f(F.opEx)],['− دفعات الموردين',f(F.supPay)],['= صافي حركة السيولة',f(F.cashFlow),1],['صافي الحركة النقدية للدرج (دون رصيد افتتاحي)',f(F.drawerFlow)],['إجمالي شراء البضاعة',f(F.buyGross)],['− مرتجعات للموردين',f(F.buyReturns)],['صافي المشتريات (ليست مصروف تشغيل)',f(F.buy)],...(F.supplierAdjust?[['تعديلات مديونية الموردين (لا تمثل شراء)',f(F.supplierAdjust)]]:[])]}
function drawExp(){const[a,b]=monRange(exMonTs()),l=exIn(a,b).sort((x,y)=>y.ts-x.ts),inv=S.invoices.filter(r=>r.ts>=a&&r.ts<b),s=inv.reduce((x,r)=>x+val(r),0),p=inv.reduce((x,r)=>x+pd(r),0),t=exTot(l),pu=puIn(a,b),F=finPeriod(a,b,inv);
  const ln=(n,v,bold)=>`<div class="ro" style="color:var(--ink)"><span>${n}</span>${bold?'<b':'<span'} class="num">${f(v)}${bold?'</b>':'</span>'}</div>`;
  const byC={};l.forEach(x=>{byC[x.cat||'أخرى']=rd2((byC[x.cat||'أخرى']||0)+(+x.amt||0))});const bars=Object.entries(byC).sort((x,y)=>y[1]-x[1]).map(([n,v])=>`<div class="exb"><span>${esc(n)}</span><i style="width:${t?Math.max(3,Math.round(v*100/t)):0}%"></i><b class="num">${f(v)}</b><small class="mute">${t?Math.round(v*100/t):0}%</small></div>`).join('');
  const lines=(A)=>A.map(([n,v,b])=>'<div class="ro"><span>'+esc(n)+'</span><'+(b?'b':'span')+' class="num">'+esc(v)+'</'+(b?'b':'span')+'></div>').join('');
  $('exSum').innerHTML='<b>الأرباح والتكلفة</b>'+lines(finProfitRows(F))+(finProfitNotice(F)?'<div class="exw">'+esc(finProfitNotice(F))+'</div>':'')+'<hr><b>التحصيل والسيولة</b>'+lines(finFlowRows(F))+(bars?'<div class="exbw"><b style="font-size:13px">المصروفات راحت فين</b>'+bars+'</div>':'');
  $('exRep').classList.toggle('hide',!l.length&&!inv.length&&!pu.n);
  $('exList').innerHTML=l.map(x=>`<div class="rec"><div class="ro" style="color:var(--ink)"><b>${esc(x.cat)}</b><b class="num">${f(x.amt)}</b></div><div class="mute num">${dshort(x.ts)} · ${esc(x.how||'نقدي')}${x.note?' · '+esc(x.note):''}</div><div class="btns"><button class="alt b-red" data-exd="${esc(x.id)}">حذف</button></div></div>`).join('')||'<p class="mute">مفيش مصروفات في الشهر ده.</p>'}
/* v250: مصروفات ثابتة {id,name,amt,per:'w'|'m',day,from,last} — بتتحفظ في الإعدادات (exfix) وبتتزامن. كل ميعاد بيتسجل مصروف عادي برقم ثابت fx<id>_<يوم> عشان ما يتكررش بين الأجهزة */
const EXWD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function exfLoad(){try{const l=JSON.parse(lsv('exfix','[]'));return Array.isArray(l)?l.filter(t=>t&&t.id&&t.amt>0):[]}catch(e){return[]}}
const exfSave=l=>svk('exfix',JSON.stringify(l));
const exfLab=t=>t.per==='d'?'كل يوم':t.per==='w'?'كل '+EXWD[t.day]:'يوم '+t.day+' كل شهر';
/* بترجع المصروفات المستحقة من آخر مرة لحد النهارده، وبتحدّث last في نفس القايمة. مفيش تسجيل بأثر رجعي قبل تاريخ الإضافة */
function exfDue(list,now){const out=[],t0=new Date(now);t0.setHours(0,0,0,0);const end=t0.getTime();let ch=false;
  list.forEach(t=>{if(t.pz){if(t.last!==end){t.last=end;ch=true}return}const d=new Date(t.last?t.last:t.from);d.setHours(0,0,0,0);if(t.last)d.setDate(d.getDate()+1);let n=0;
    while(d.getTime()<=end&&n++<800){const dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
      if(t.per==='d'||(t.per==='w'?d.getDay()===t.day:d.getDate()===Math.min(t.day,dim)))out.push({id:'fx'+t.id+'_'+dayKey(d.getTime()),ts:new Date(d.getFullYear(),d.getMonth(),d.getDate(),12).getTime(),amt:t.amt,cat:t.cat||t.name,note:(t.cat&&t.cat!==t.name?t.name+' · ':'')+'ثابت · '+(t.per==='d'?'يومي':t.per==='w'?'أسبوعي':'شهري'),fx:t.id});
      d.setDate(d.getDate()+1)}
    if(t.last!==end){t.last=end;ch=true}});return{out,ch}}
function exfRun(){if(!dataReady)return 0;const l=exfLoad();if(!l.length)return 0;const r=exfDue(l,Date.now());let n=0;r.out.forEach(o=>{if(!S.expenses.some(x=>x.id===o.id)){S.expenses.push(o);put('expenses',o);n++}});if(r.ch)exfSave(l);return n}
function drawExf(list){const l=list||exfLoad(),mo=rd2(l.filter(t=>!t.pz).reduce((s,t)=>s+(t.per==='d'?t.amt*365/12:t.per==='w'?t.amt*52/12:t.amt),0));
  $('exfList').innerHTML=l.map(t=>'<div class="ro" style="color:var(--ink);gap:6px'+(t.pz?';opacity:.5':'')+'"><span style="flex:1;min-width:0">'+esc(t.name)+' <small class="mute">· '+(t.cat&&t.cat!==t.name?esc(t.cat)+' · ':'')+exfLab(t)+(t.pz?' · ⏸ واقف':'')+'</small></span><b class="num">'+f(t.amt)+'</b><button type="button" class="alt" data-exfp="'+esc(t.id)+'" style="min-height:26px;height:26px;padding:0 8px;font-size:12px;flex:none">'+(t.pz?'▶ شغّل':'⏸ وقّف')+'</button><button class="del" data-exfd="'+esc(t.id)+'" aria-label="حذف '+esc(t.name)+'">×</button></div>').join('')+(l.length?'<div class="mute" style="font-size:12px">الثابت في الشهر تقريبًا '+f(Math.round(mo))+'</div>':'<div class="mute">مفيش. ضيف القبض الأسبوعي أو الإيجار الشهري من تحت.</div>')}
function exfDays(){const w=$('exfPer').value==='w',s=$('exfDay');s.classList.toggle('hide',$('exfPer').value==='d');s.innerHTML=w?EXWD.map((n,i)=>'<option value="'+i+'"'+(i===4?' selected':'')+'>يوم '+n+'</option>').join(''):Array.from({length:28},(_,i)=>'<option value="'+(i+1)+'">يوم '+(i+1)+' في الشهر</option>').join('')}
$('exfPer').onchange=exfDays;exfDays();$('exfCat').addEventListener('change',e=>exCatNew(e.target));
$('exfAdd').onclick=()=>{const name=$('exfName').value.trim(),amt=rd2(nv($('exfAmt').value)),m=$('exfMsg');if(!name){m.textContent='اكتب اسم المصروف';return}if(!(amt>0)){m.textContent='اكتب المبلغ';return}
  const l=exfLoad(),t0=new Date();t0.setHours(0,0,0,0);l.push({id:uid(),name,cat:$('exfCat').value&&$('exfCat').value!=='__new'?$('exfCat').value:'',amt,per:$('exfPer').value,day:$('exfPer').value==='d'?0:+$('exfDay').value,from:t0.getTime(),last:0});exfSave(l);$('exfName').value='';$('exfAmt').value='';const n=exfRun();drawExf();drawExp();m.textContent=n?'اتضاف، واتسجل مصروف النهارده ✓':'اتضاف ✓ هيتسجل لوحده في ميعاده'};
$('exfList').onclick=e=>{{const p=e.target.closest('[data-exfp]');if(p){const l=exfLoad(),t=l.find(x=>x.id===p.dataset.exfp);if(t){t.pz=!t.pz;if(!t.pz){const t0=new Date();t0.setHours(0,0,0,0);t.last=t0.getTime()-864e5}exfSave(l);const n=exfRun();drawExf();drawExp();toast(t.pz?'⏸ «'+t.name+'» واقف، مش هيتسجل لحد ما تشغّله':'▶ «'+t.name+'» رجع يشتغل'+(n?' واتسجل النهارده':''))}return}}const b=e.target.closest('[data-exfd]');if(!b||!ok2(b))return;const l=exfLoad(),t=l.find(x=>x.id===b.dataset.exfd);exfSave(l.filter(x=>x.id!==b.dataset.exfd));drawExf();if(t)toast('اتشال «'+t.name+'» من الثابت. اللي اتسجل قبل كده فاضل','تراجع',()=>{const k=exfLoad();k.push(t);exfSave(k);drawExf()})};
/* v336: أنواع المصروفات (الأساسية + اللي ضفتها) */
const EXC0=['إيجار','مرتبات','كهربا ومياه','نت وتليفون','نقل','بضاعة ومشتريات','صيانة','أخرى'];
const exCats=()=>{let a=[];try{a=JSON.parse(lsv('excats','[]'))}catch(_){}const used=[...new Set(S.expenses.map(x=>x.cat).filter(Boolean))];return[...new Set([...EXC0,...(Array.isArray(a)?a:[]),...used])]};
function exCatFill(){const cur=$('exCat').value,cur2=$('exfCat')?$('exfCat').value:'';const o=exCats().map(n=>'<option>'+esc(n)+'</option>').join('')+'<option value="__new">➕ نوع جديد…</option>';$('exCat').innerHTML=o;if(cur&&cur!=='__new')$('exCat').value=cur;if($('exfCat')){$('exfCat').innerHTML=o;if(cur2&&cur2!=='__new')$('exfCat').value=cur2;else $('exfCat').value='مرتبات'}}
function exCatNew(sel){if(sel.value!=='__new')return;const n=(prompt('اسم النوع الجديد (مثلًا: قبض العمال)')||'').trim();if(n){let a=[];try{a=JSON.parse(lsv('excats','[]'))}catch(_){}if(!Array.isArray(a))a=[];if(!a.includes(n))a.push(n);svk('excats',JSON.stringify(a));exCatFill();sel.value=n}else{exCatFill()}}
$('exCat').addEventListener('change',e=>exCatNew(e.target));
function expOpen(){exCatFill();const how=$('exHow'),old=how.value;how.innerHTML=[...new Set(['نقدي',...pfAll().filter(x=>x.on!==false).map(x=>x.n)])].map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');if([...how.options].some(o=>o.value===old))how.value=old;exfRun();drawExf();const k=dayKey(Date.now());if(!$('exDate').value)$('exDate').value=k;if(!$('exMon').value)$('exMon').value=k.slice(0,7);$('exMsg').textContent='';drawExp()}
$('exMon').onchange=drawExp;
$('exRep').onclick=()=>showMonth(exMonTs());
$('exAdd').onclick=()=>{const amt=rd2(nv($('exAmt').value)),m=$('exMsg'),dv=$('exDate').value,dm=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dv);if(!(amt>0)){m.textContent='اكتب المبلغ';return}if(!dm){m.textContent='اختار التاريخ';return}
  const o={id:uid(),ts:dv===dayKey(Date.now())?Date.now():new Date(+dm[1],+dm[2]-1,+dm[3],12).getTime(),amt,cat:$('exCat').value,how:$('exHow').value||'نقدي',note:$('exNote').value.trim()};
  S.expenses.push(o);put('expenses',o);$('exAmt').value='';$('exNote').value='';$('exMon').value=dv.slice(0,7);drawExp();m.textContent='اتسجل ✓'};
$('exList').onclick=e=>{const b=e.target.closest('[data-exd]');if(!b||!ok2(b))return;const id=b.dataset.exd,x=S.expenses.find(y=>y.id===id);del('expenses',id);drawExp();if(x)toast('اتمسح المصروف','تراجع',()=>{undel('expenses',x);drawExp()})};

