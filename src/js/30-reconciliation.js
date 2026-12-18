/* v428 — reconciliation and reports; all calculations are read-only. */
function finAllocSupplier(records){
  const L=records.slice().sort((a,b)=>(+a.ts||0)-(+b.ts||0)||(a.type==='pay')-(b.type==='pay'));
  const D=[],open=[],credits=[];
  const take=(d,c,flags={})=>{const amt=rd2(Math.min(c.left,d.rem));if(!(amt>0))return;d.rem=rd2(d.rem-amt);c.left=rd2(c.left-amt);d.al.push({amt,p:c.p,...flags});if(d.rem<=.005){const k=open.indexOf(d);if(k>=0)open.splice(k,1)}};
  for(const x of L){
    const v=rd2(+x.amt||0)*(x.type==='pay'?-1:1);
    if(v>0){
      const d={x,tot:v,rem:v,al:[]};D.push(d);open.push(d);
      while(d.rem>.005&&credits.length){take(d,credits[0],{cr:1});if(credits[0].left<=.005)credits.shift()}
    }else if(v<0){
      const c={p:x,left:-v};let n=0;
      /* A payment recorded with a particular invoice is allocated there first,
         then to the oldest outstanding invoice. Prepayments keep their sources. */
      const target=x.type==='pay'&&x.pf?open.find(d=>d.x.id===x.pf):null;
      if(target){take(target,c);n++}
      while(c.left>.005&&open.length){take(open[0],c,{sp:n++>0})}
      if(c.left>.005)credits.push(c);
    }
  }
  return{D,pool:rd2(credits.reduce((a,c)=>a+c.left,0))};
}
function finSupplierAge(l,now){
  const A=finAllocSupplier(l),rem={};let ov=0,nx=null,buy=0,pay=0,nb=0,last=0;
  for(const x of l){const v=+x.amt||0;last=Math.max(last,+x.ts||0);if(x.type==='pay')pay+=v;else{buy+=v;nb++}}
  const day=t=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()},today=day(now);
  for(const d of A.D){rem[d.x.id]=d.rem;if(d.rem<=.005||!d.x.due)continue;const due=day(+d.x.due);if(!Number.isFinite(due))continue;
    if(due<today)ov+=d.rem;else if(!nx||due<nx.ts)nx={ts:due,amt:d.rem};else if(nx.ts===due)nx.amt=rd2(nx.amt+d.rem)}
  return{bal:rd2(buy-pay),ov:rd2(ov),nx,rem,buy:rd2(buy),pay:rd2(pay),nb,last};
}
function finBalanceSummary(list){return{owed:rd2(list.reduce((a,x)=>a+Math.max(0,x.balance),0)),credit:rd2(list.reduce((a,x)=>a+Math.max(0,-x.balance),0))}}
function finCheckRecords(S,resolveParent){
  const I=new Map(S.items.map(x=>[x.id,x])),byName=new Map(S.items.filter(x=>x.type==='mq').map(x=>[nkey(x.name),x]));
  const C=new Set(S.customers.map(x=>x.id)),P=new Set(S.suppliers.map(x=>x.id)),purchases=new Map(S.purchases.map(x=>[x.id,x])),codes=new Set(),issues=[];
  const add=(type,ref,note)=>issues.push({type,ref:String(ref||'بدون رقم'),note});
  for(const r of S.invoices){
    const ref=r.code||r.id;
    if(!C.has(r.cid))add('العملاء',ref,'حركة مرتبطة بعميل غير موجود');
    if(r.type==='inv'&&r.code){const k=String(r.code);if(codes.has(k))add('المبيعات',ref,'رقم فاتورة مكرر');codes.add(k)}
    if(r.type==='pay')continue;
    for(const x of r.rows||[]){
      if(!x.n&&!x.i)continue;
      const it=I.get(x.i),glass=it?.type==='mq'||x.t==='mq';
      if(glass&&!((it?.type==='mq'?it:null)||byName.get(nkey(x.n))))add('المخزن',ref,'صنف زجاج غير مرتبط: '+String(x.n||x.i));
      else if(glass&&!(+x.w>0&&+x.h>0&&+x.c>0)&&!(+x.q>0))add('المخزن',ref,'بند بلا مساحة أو مقاس صالح: '+String(x.n||x.i));
      if(it?.type==='rd'&&it.inv?.par&&it.inv.par!=='-'&&!resolveParent(it))add('المخزن',ref,'صنف جاهز مرتبط بنوع زجاج غير موجود: '+it.name);
    }
  }
  for(const x of S.purchases){
    const ref=x.ref||x.id;
    if(!P.has(x.sid))add('الموردين',ref,'حركة مرتبطة بمورد غير موجود');
    if(x.type==='pay'&&x.pf){const q=purchases.get(x.pf);if(!q||q.sid!==x.sid||q.type!=='buy')add('الموردين',ref,'دفعة مرتبطة بفاتورة غير موجودة أو مورد مختلف')}
    if(x.type!=='buy'||x.ob||x.owe||!x.ln?.length)continue;
    let total=0,valid=true;
    for(const l of x.ln){
      const it=I.get(l.iid);if(it?.type!=='mq'&&!byName.has(nkey(l.n)))add('المخزن',ref,'شراء غير مرتبط بصنف: '+String(l.n||l.iid));
      if(!(+l.w>0&&+l.h>0&&+l.q>0&&Number.isFinite(+l.p)&&+l.p>=0)){valid=false;add('المشتريات',ref,'مقاس أو عدد أو سعر غير صالح: '+String(l.n||''))}
      else total+=+l.w*+l.h*+l.q*+l.p/1e4;
    }
    if(valid&&Math.abs(rd2(total-Math.abs(+x.amt||0)))>=.01)add('المشتريات',ref,(x.calcV===2?'اختلاف بين البنود والمبلغ المحفوظ':'فاتورة قديمة: فرق مع الحساب الحالي')+' ('+rd2(total-Math.abs(+x.amt||0))+' ج)');
  }
  return issues;
}
function wsCurrentBalances(){
  const customers=S.customers.map(c=>({name:c.name,balance:balRaw(c),id:c.id}));
  const suppliers=S.suppliers.map(s=>{const g=spAge(s);return{name:s.name,id:s.id,balance:g.bal,overdue:g.ov,next:g.nx}});
  return{customers,suppliers,c:finBalanceSummary(customers),s:finBalanceSummary(suppliers)};
}
const wsAccountRows=F=>[...finProfitRows(F),...finFlowRows(F)];
const wsLedger=(n,v)=>'<div class="ws-ledger"><span>'+esc(n)+'</span><b class="num">'+esc(v)+'</b></div>';
function wsDrawReconciliation(F){
  const B=wsCurrentBalances();
  $('wsAccMethods').innerHTML=F.methods.length?'<div class="ws-table-scroll"><table class="ws-table"><thead><tr><th>الطريقة</th><th>تحصيل</th><th>مصروف</th><th>للمورد</th><th>الصافي</th></tr></thead><tbody>'+F.methods.map(x=>'<tr><td>'+esc(x.name)+'</td>'+[x.in,x.expenses,x.supplier,x.net].map(v=>'<td class="num">'+esc(f(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<div class="ws-empty">لا توجد حركة دفع في الفترة.</div>';
  const top=(L)=>L.filter(x=>x.balance>0).sort((a,b)=>b.balance-a.balance).slice(0,5);
  $('wsAccBalances').innerHTML=wsLedger('مستحق عند العملاء',f(B.c.owed))+wsLedger('رصيد دائن للعملاء',f(B.c.credit))+wsLedger('مستحق للموردين',f(B.s.owed))+wsLedger('لك عند الموردين',f(B.s.credit))+wsLedger('متأخر للموردين',f(B.suppliers.reduce((a,x)=>a+x.overdue,0)));
  $('wsAccCustomers').innerHTML=top(B.customers).map(x=>wsLedger(x.name,f(x.balance))).join('')||'<div class="ws-empty">لا يوجد رصيد مستحق.</div>';
  $('wsAccSuppliers').innerHTML=top(B.suppliers).map(x=>wsLedger(x.name+(x.overdue>0?' · متأخر '+f(x.overdue):x.next?' · استحقاق '+puDate(x.next.ts):''),f(x.balance))).join('')||'<div class="ws-empty">لا يوجد رصيد مستحق.</div>';
  const issues=finCheckRecords(S,skPar);
  $('wsAuditCount').textContent=issues.length?issues.length+' ملاحظة للمراجعة':'لا توجد اختلافات في الفحوص الحالية';
  $('wsAuditList').innerHTML=issues.slice(0,60).map(x=>'<div class="ws-ledger ws-issue"><span><b>'+esc(x.type)+' · '+esc(x.ref)+'</b><small>'+esc(x.note)+'</small></span></div>').join('')+(issues.length>60?'<div class="ws-empty">باقي الملاحظات في ملف التقرير.</div>':'');
}
async function wsAccountExport(){
  if(wkOn()||!pget('xlOn',true))return;
  const [a,b]=wsAccRange($('wsAccPeriod').value,Date.now()),F=finPeriod(a,b),B=wsCurrentBalances(),I=finCheckRecords(S,skPar);
  const rows=[['تقرير الحسابات',puDate(a),puDate(b-1)],['البند','القيمة بالجنيه'],...wsAccountRows(F).map(x=>x.slice(0,2)),[],['طريقة الدفع','تحصيل','مصروف','دفعات موردين','صافي'],...F.methods.map(x=>[x.name,x.in,x.expenses,x.supplier,x.net]),[],['أرصدة حالية (ليست أرصدة نهاية الفترة)'],['العملاء','مستحق','رصيد دائن'],...B.customers.map(x=>[x.name,Math.max(0,x.balance),Math.max(0,-x.balance)]),[],['الموردين','مستحق','رصيد لك','متأخر','أقرب استحقاق'],...B.suppliers.map(x=>[x.name,Math.max(0,x.balance),Math.max(0,-x.balance),x.overdue,x.next?puDate(x.next.ts):'']),[],['مراجعة سجلات','رقم/مرجع','الملاحظة'],...I.map(x=>[x.type,x.ref,x.note])];
  const res=await dl(new Blob(['\ufeff'+rows.map(r=>r.map(csvC).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'الحسابات-'+puDate(a)+'-'+puDate(b-1)+'.csv');
  toast(res==='fail'?'الملف متحفظش':'تم تصدير الحسابات ✓');
}
