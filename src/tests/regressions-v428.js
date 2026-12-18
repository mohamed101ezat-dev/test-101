const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../js',n),'utf8');
const rd2=x=>Math.round(x*100)/100,nkey=x=>String(x||'').trim().toLowerCase();
const src=read('30-reconciliation.js'),R=new Function('rd2','nkey',src.slice(0,src.indexOf('function wsCurrentBalances'))+'return {finAllocSupplier,finSupplierAge,finBalanceSummary,finCheckRecords}')(rd2,nkey);
const date=(d)=>new Date(2026,11,d,12).getTime(),buy=(id,amt,ts,due)=>({id,type:'buy',amt,ts,due}),pay=(id,amt,ts,pf)=>({id,type:'pay',amt,ts,pf});
let l=[buy('old',1000,date(1),date(10)),buy('new',500,date(2),date(18)),pay('linked',200,date(2)+1,'new'),pay('general',100,date(3))];
let A=R.finAllocSupplier(l);assert.deepEqual(A.D.map(x=>x.rem),[900,300]);assert.equal(A.D[1].al[0].p.id,'linked');
let age=R.finSupplierAge(l,date(17));assert.equal(age.bal,1200);assert.equal(age.ov,900);assert.equal(age.nx.amt,300);
age=R.finSupplierAge(l,date(18));assert.equal(age.ov,900);assert.equal(age.nx.amt,300); // due today, not overdue
l=[pay('p1',150,date(1)),pay('p2',200,date(2)),buy('b',300,date(3)),buy('ret',-25,date(4)),buy('b2',150,date(5)),pay('p3',75,date(6))];
A=R.finAllocSupplier(l);assert.deepEqual(A.D.map(x=>x.rem),[0,0]);assert.deepEqual(A.D[0].al.map(a=>a.p.id),['p1','p2']);assert.deepEqual(A.D[1].al.map(a=>a.p.id),['p2','ret','p3']);assert.equal(A.pool,0);
l.push(pay('over',100,date(7)));A=R.finAllocSupplier(l);assert.equal(A.pool,100);assert.equal(R.finSupplierAge(l,date(17)).bal,-100);
assert.deepEqual(R.finBalanceSummary([{balance:500},{balance:-300},{balance:.25}]),{owed:500.25,credit:300});
// Every allocated remainder minus unused credit equals the unchanged supplier ledger.
for(let seed=0;seed<50;seed++){
  const x=Array.from({length:30},(_,i)=>({id:String(i),type:(i+seed)%3?'buy':'pay',ts:i,amt:((i*73+seed*43)%1000+1)/100*((i+seed)%7===0?-1:1)}));
  const a=R.finAllocSupplier(x);assert.equal(rd2(a.D.reduce((v,d)=>v+d.rem,0)-a.pool),rd2(x.reduce((v,d)=>v+(d.type==='pay'?-1:1)*d.amt,0)));assert(a.D.every(d=>d.rem>=0));
}
const exp=read('15-expenses.js'),F=new Function('rd2','nkey','val','pd','pdBy','exTot',exp.slice(exp.indexOf('function finIsCash'),exp.indexOf('function finPeriod'))+'return finTotals')(rd2,nkey,r=>r.total||0,r=>r.paid||0,r=>r.by||[],L=>rd2(L.reduce((s,x)=>s+(+x.amt||0),0)));
const f=F([{type:'inv',paid:600,total:1000,by:[['نقدي',200],['محفظة',400]],rows:[{n:'زجاج',v:1000,k:600}]}],[{how:'كاش',amt:50},{how:'محفظة',amt:100}],[{type:'buy',amt:5000},{type:'buy',amt:-300,ret:1},{type:'buy',amt:450,owe:1},{type:'buy',amt:1500,ob:1},{type:'pay',amt:100,how:'نقدي'},{type:'pay',amt:200,how:'محفظة'},{type:'pay',amt:1000,ob:1}]);
assert.equal(f.buy,4700);assert.equal(f.buyGross,5000);assert.equal(f.buyReturns,300);assert.equal(f.supplierAdjust,450);
assert.equal(f.cashFlow,150);assert.equal(f.drawerFlow,50);assert.equal(f.netProfit,250);
assert.equal(rd2(f.methods.reduce((s,x)=>s+x.net,0)),f.cashFlow);assert.equal(f.methods.find(x=>x.name==='نقدي').net,50);
const S={items:[{id:'g',name:'glass',type:'mq'}],customers:[{id:'c'}],suppliers:[{id:'s'}],
invoices:[{id:'inv',cid:'c',type:'inv',code:1,rows:[{i:'g',n:'glass',t:'mq',w:100,h:100,c:1}]}],
purchases:[{id:'purchase',sid:'s',type:'buy',amt:100,calcV:2,ln:[{iid:'g',n:'glass',w:100,h:100,q:1,p:100}]}]};
assert.equal(R.finCheckRecords(S,()=>null).length,0);
S.invoices.push({id:'inv2',cid:'missing',type:'inv',code:1,rows:[{i:'x',n:'unknown',t:'mq'}]});
S.purchases.push({id:'p2',sid:'s',type:'pay',pf:'missing',amt:100});
S.purchases[0].amt=90;
const issues=R.finCheckRecords(S,()=>null);assert.equal(issues.length,5);assert(issues.some(x=>x.note.includes('10 ج')));
console.log('PASS: partial linked payments, FIFO/credit conservation, overdue/today, supplier balances, gross/net purchasing, payment methods, audit checks.');
