/* Run: node src/tests/regressions-v427.js */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const w=read('src/js/29-workspace.js'),html=read('index.html'),stock=read('src/js/26-stock2.js'),nav=read('src/js/04-confirm-tabs.js');
const f=new Function(w.slice(w.indexOf('function wsStockMatch'),w.indexOf('function wsStockCounts'))+'return {wsStockMatch,wsStockFilter}')();
const z=[{w:321,h:225},{w:244,h:183}];
for(const q of ['321×225','225 x 321','٣٢١ × ٢٢٥','321 225','٢٢٥/٣٢١ سم','شفاف','4 مم'])assert(f.wsStockMatch('4 مم شفاف',z,q),q);
for(const q of ['321×183','999×999','مراية'])assert(!f.wsStockMatch('4 مم شفاف',z,q),q);
const o={tr:true,bal:-0.3,lots:{exact:false}};assert(f.wsStockFilter(o,'neg'));assert(f.wsStockFilter(o,'low',0,0));assert(f.wsStockFilter(o,'review'));assert(!f.wsStockFilter(o,'cost',100));assert(f.wsStockFilter(o,'cost',0));assert(!f.wsStockFilter({...o,tr:false},'neg'));assert(f.wsStockFilter({...o,tr:false},'untracked'));
assert(stock.includes("s2Filter==='ready'"));assert(stock.includes('الرصيد بالقطعة فقط'));assert(stock.includes('إجمالي الظاهر'));assert(w.includes("if(WS_OWNER.has(k)&&wkOn())return"));
for(const id of ['t-home','t-more','t-acc','wsStartPref','wsDensity','wsSettingStatus','wsAccPeriod','wsHomeStats','wsTasks'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
for(const tab of ['home','new','dash','sk','cu','more','acc','st','cl'])assert(nav.includes("'"+tab+"'"),tab);
assert(html.includes('js/app.js?v=428'));assert(read('src/js/01-core.js').includes("APP_VER='428'"));assert.equal(JSON.parse(read('firebase.json')).hosting.site,'tabakha-test-101');
assert(!read('src/js/12-cloud-account.js').split('SET_K=')[1].split('SET_S=')[0].includes('wsDensity')); // display preferences are device-only
console.log('PASS: workspace routes, stock filters, Arabic/reversed size search, ready pieces, device preferences, TEST-only hosting target.');
