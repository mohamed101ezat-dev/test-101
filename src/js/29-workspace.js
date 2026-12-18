/* v427: واجهة تنظيم الشغل اليومي، بدون تغيير سجلات النشاط أو قوائم الأسعار. */
const WS_OWNER=new Set(['accounts','reports','debt','drawer','expense','suppliers','settings','health','missingcost','stockexport','accountcsv']);
const WS_TABS=new Set(['home','new','dash','sk','cu','more','acc','st','cl']);
const wsBtn=t=>t==='st'?$('hdrSet'):document.querySelector('#bnav button[data-t="'+t+'"]');
function wsTab(t){const b=wsBtn(t);if(b)b.click()}
function wsStockMatch(name,sizes,q){
  const norm=s=>String(s??'').toLowerCase().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
  const k=norm(q);if(!k)return true;const Z=(sizes||[]).filter(z=>+z.w>0&&+z.h>0);
  const m=k.match(/^(\d+(?:\.\d+)?)\s*(?:[×x*\/]|\s+)\s*(\d+(?:\.\d+)?)(?:\s*سم)?$/);
  if(m){const a=Math.min(+m[1],+m[2]),b=Math.max(+m[1],+m[2]);return Z.some(z=>Math.min(+z.w,+z.h)===a&&Math.max(+z.w,+z.h)===b)}
  const hay=norm(name)+' '+Z.map(z=>String(z.w)+' '+String(z.h)).join(' ');return k.split(/\s+/).every(x=>hay.includes(x));
}
function wsStockFilter(o,k,cpm,min){switch(k){case 'low':return o.tr&&o.bal<=Math.max(0,+min||0);case 'neg':return o.tr&&o.bal<0;case 'review':return o.tr&&!o.lots.exact;case 'cost':return !(cpm>0);case 'untracked':return !o.tr;default:return true}}
function wsStockCounts(A){return{low:A.filter(o=>wsStockFilter(o,'low',0,s2Mn(o.t))).length,neg:A.filter(o=>wsStockFilter(o,'neg')).length,review:A.filter(o=>wsStockFilter(o,'review')).length,untracked:A.filter(o=>wsStockFilter(o,'untracked')).length}}
function wsTile(label,value,route='',tone=''){const tag=route?'button':'div';return `<${tag}${route?' type="button" data-ws="'+route+'"':''} class="ws-stat ${tone}"><small>${esc(label)}</small><strong class="num">${esc(value)}</strong></${tag}>`}
function wsTask(label,value,route){return `<button type="button" class="ws-task" data-ws="${route}"><span>${esc(label)}</span><b class="num">${esc(String(value))}</b><span aria-hidden="true">‹</span></button>`}
function workspaceHome(){
  $('wsToday').textContent=dayLabel(dAgo(0));const a=dAgo(0),b=dEnd(a),rs=S.invoices.filter(r=>r.ts>=a&&r.ts<b),F=finTotals(rs,[],[],0),owner=!wkOn();
  $('wsHomeStats').innerHTML=wsTile('مبيعات اليوم',f(F.sales),'sales')+wsTile('تحصيل اليوم',f(F.receipts),'sales','positive')+(owner?wsTile('مديونيات العملاء',f(debtAll()),'debt','attention')+wsTile('نقدية الخزنة المتوقعة',f(drwCalc(a).exp),'drawer'):'');
  const recent=rs.slice().sort((x,y)=>y.ts-x.ts).slice(0,3);
  $('recent429').innerHTML=recent.map(r=>{
    const payment=r.type==='pay',value=payment?r.amount:val(r);
    const time=new Date(r.ts).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
    return '<div class="activity429"><span>'+esc((payment?'دفعة':'فاتورة')+(r.cname?' · '+r.cname:''))+'</span><time>'+esc(time)+'</time><b class="num">'+esc(f(value||0))+'</b></div>';
  }).join('')||'<div class="ws-empty">لسه مفيش فواتير أو دفعات النهارده.</div>';
  if(!owner){$('wsTasks').textContent='';return}
  const A=[...s2Calc().values()],K=wsStockCounts(A),[m,n]=monRange(a),C=finCostInfo(S.invoices.filter(r=>r.ts>=m&&r.ts<n));
  const T=[K.neg&&wsTask('أنواع برصيد سالب',K.neg,'stockneg'),K.low&&wsTask('أنواع تحت الحد أو نفدت',K.low,'stocklow'),K.review&&wsTask('أنواع تحتاج تأكيد المقاسات بالجرد',K.review,'stockreview'),K.untracked&&wsTask('أنواع لم يبدأ تتبع رصيدها',K.untracked,'stockuntracked'),C.missing&&wsTask('بنود مبيعات هذا الشهر بلا تكلفة',C.missing,'missingcost'),supOv()>0&&wsTask('مستحقات موردين متأخرة',f(supOv()),'suppliers')].filter(Boolean);
  $('wsTasks').innerHTML=T.length?T.join(''):'<div class="ws-empty">لا توجد تنبيهات مخزون أو تكلفة أو استحقاق في البيانات الحالية.</div>';
}
function wsAccRange(p,now){if(p==='day'){const a=dayStart(now);return[a,dEnd(a)]}const ab=monRange(now);return p==='prev'?monRange(ab[0]-1):ab}
function workspaceAccounts(){if(wkOn())return;const [a,b]=wsAccRange($('wsAccPeriod').value,Date.now()),F=finPeriod(a,b);
  $('wsAccStats').innerHTML=wsTile('صافي الربح'+(F.estimated?' (تقديري)':''),F.complete?f(F.netProfit):'غير مكتمل','reports',F.complete&&F.netProfit>=0?'positive':'attention')+wsTile('صافي حركة السيولة',f(F.cashFlow),'reports',F.cashFlow>=0?'positive':'attention')+wsTile('مبيعات الفترة',f(F.sales),'reports')+wsTile('تحصيل الفترة',f(F.receipts),'reports');
  const note=finProfitNotice(F),e=$('wsAccNotice');e.textContent=note;e.classList.toggle('hide',!note);
  $('wsAccFlow').innerHTML=finFlowRows(F).map(([n,v])=>'<div class="ws-ledger"><span>'+esc(n)+'</span><b class="num">'+esc(v)+'</b></div>').join('');
  wsDrawReconciliation(F);
  $('wsAccountCsv').classList.toggle('hide',!pget('xlOn',true));
}
function workspaceSettingStatus(){const e=$('wsSettingStatus'),s=$('setSyncSt');if(e&&s)e.textContent=s.textContent||'الإعدادات محفوظة على الجهاز';}
function workspacePrefs(){const a=$('wsStartPref'),b=$('wsDensity');if(a)a.value=lsv('wsStart','home');if(b)b.value=lsv('wsDensity','comfortable');document.documentElement.classList.toggle('ws-compact',lsv('wsDensity','comfortable')==='compact')}
function workspaceDraw(t){if(t==='home')workspaceHome();else if(t==='acc')workspaceAccounts();else if(t==='st')workspaceSettingStatus();if(t==='more'){const q=document.querySelector('[data-ws="quotes"]');if(q)q.classList.toggle('hide',!pget('qtOn',true));document.querySelectorAll('.ws-cut').forEach(e=>e.classList.toggle('hide',document.documentElement.classList.contains('biz-gen')))}
  const nav=$('bnav');nav.querySelectorAll('button').forEach(b=>{if(b.classList.contains('on'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}
function workspaceRefreshVisible(){if(curTab==='home'||curTab==='acc')workspaceDraw(curTab)}
function workspaceBoot(){workspacePrefs();try{setStatus()}catch(_){}const pref=lsv('wsStart','home'),lt=sessionStorage.getItem('lastTab');let t=pref==='last'&&WS_TABS.has(lt)?lt:pref==='new'?'new':'home';if(wkOn()&&(t==='st'||t==='acc'))t='new';if(t==='sk')skM='stk';if(t!==curTab){navNoHist=true;try{wsTab(t)}finally{navNoHist=false}}else workspaceDraw(t)}
function wsReport(period='m'){wsTab('dash');infoMode=true;dbMode=false;dbSel=null;iSc='';iPer=period;iMoreOpen=false;drawInfo();drawDebt()}
function wsStock(k='all'){s2Filter=k;s2Q='';s2V='home';skM='stk';wsTab('sk')}
async function wsStockExport(){if(wkOn()||!pget('xlOn',true))return;const [n,h,fn]=XL.st,rows=fn();if(!rows.length){toast('مفيش بيانات للتصدير');return}const res=await dl(new Blob(['\ufeff'+[h,...rows].map(r=>r.map(csvC).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),n+'-'+dshort(Date.now()).replace(/\//g,'-')+'.csv');toast(res==='fail'?'الملف متحفظش':'تم تصدير المخزن ✓')}
function workspaceGo(k){if(WS_OWNER.has(k)&&wkOn())return;switch(k){
  case 'tools':wsTab('more');break;
  case 'invoice':wsTab('new');break;
  case 'sales':wsTab('dash');infoMode=false;dbMode=false;dbSel=null;drawDebt();break;
  case 'stock':wsStock();break;case 'stocklow':wsStock('low');break;case 'stockneg':wsStock('neg');break;case 'stockreview':wsStock('review');break;case 'stockuntracked':wsStock('untracked');break;
  case 'buy':skM='buy';wsTab('sk');break;case 'count':skM='cnt';wsTab('sk');break;case 'items':skCur='it';skM='it';wsTab('sk');break;
  case 'customers':wsTab('cu');break;case 'accounts':wsTab('acc');break;
  case 'reports':wsReport(curTab==='acc'?({day:'d',prev:'pm',month:'m'})[$('wsAccPeriod').value]||'m':'m');break;case 'missingcost':wsReport('m');break;
  case 'debt':wsTab('dash');infoMode=false;dbMode=true;dbSel=null;dbPay=null;drawDebt();break;
  case 'suppliers':skM='buy';wsTab('sk');if(puV==='inv'||puV==='pay'){toast('كمّل أو اقفل المسودة المفتوحة الأول');break}if(puV!=='owed')puGo('owed');break;
  case 'drawer':case 'expense':{
    const origin=curTab;
    wsTab('st');
    financeOrigin=origin==='acc'||origin==='home'?origin:'';
    stGo(k==='drawer'?'drw':'exp');
    break;
  }
  case 'health':wsTab('st');stGo('chk');break;
  case 'settings':wsTab('st');break;
  case 'quotes':if(pget('qtOn',true)){wsTab('new');$('qtOpen').click()}break;
  case 'cutlist':if(!document.documentElement.classList.contains('biz-gen'))wsTab('cl');break;
  case 'calculator':$('calcFab').click();break;
  case 'stockexport':wsStockExport().catch(e=>{logErr(e,'stockExport');toast('تعذر تصدير المخزن')});break;
  case 'accountcsv':wsAccountExport().catch(e=>{logErr(e,'accountExport');toast('تعذر تصدير الحسابات')});break;
  default:return;
}try{syncNav()}catch(_){} }
document.addEventListener('click',e=>{const b=e.target.closest('[data-ws]');if(!b)return;workspaceGo(b.dataset.ws)});
$('wsAccPeriod').onchange=workspaceAccounts;
$('wsStartPref').onchange=e=>svk('wsStart',e.target.value);
$('wsDensity').onchange=e=>{svk('wsDensity',e.target.value);workspacePrefs()};
