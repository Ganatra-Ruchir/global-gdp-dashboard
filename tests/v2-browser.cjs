const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400);return res.end();}if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');if(!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;try{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1440,height:1080},reducedMotion:'reduce'});const p=await context.newPage();p.setDefaultTimeout(15000);const errors=[];p.on('pageerror',e=>errors.push(e.message));

await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});

   await p.locator('#search').fill('India');assert.equal(await p.locator('#rows tr').count(),1);assert.match(await p.locator('#rows').innerText(),/India/);
   await p.locator('#metric').selectOption('growth');await p.locator('#search').fill('Germany');assert.match(await p.locator('#ranking').innerText(),/-0.27/);
   await p.locator('#reset').click();assert.equal(await p.locator('#rows tr').count(),181);
   const dl=p.waitForEvent('download');await p.locator('#download').click();assert.equal((await dl).suggestedFilename(),'gdp-2023-filtered.csv');
   await p.locator('#clearCompare').click();await p.locator('input[data-country="India"]').check();assert.match(await p.locator('#comparison').innerText(),/India/);
   await p.locator('#rate').fill('0');assert.match(await p.locator('#scenarioText').innerText(),/0\/100/);

await p.locator('#clearCompare').click();await p.reload();assert.equal(await p.locator('#selection button').count(),0);assert.match(await p.locator('#comparison').innerText(),/Select countries/);
await p.evaluate(()=>{history.replaceState=()=>{throw Error('rate limited');};navigator.clipboard.writeText=async text=>{window.copiedView=text;};});await p.locator('#search').fill('India');await p.locator('#share').click();assert.equal(new URL(await p.evaluate(()=>window.copiedView)).searchParams.get('q'),'India');

assert.deepEqual(errors,[],'Unexpected page errors');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'Mobile horizontal overflow');console.log('V2 workflow, exports, reload behavior and mobile checks passed.');

 // Deterministic WDI fixture: preserve missing years, explicit nulls, and genuine zeros.
 const wdi=await browser.newContext({viewport:{width:1440,height:1080},reducedMotion:'reduce'});
 const wp=await wdi.newPage();const wdiErrors=[];wp.on('pageerror',e=>wdiErrors.push(e.message));
 await wp.route(/cdn\.jsdelivr\.net\/npm\/plotly/,r=>r.fulfill({contentType:'application/javascript',body:"window.Plotly={react:async(el,traces)=>{el.data=traces;el.on=()=>{};el.removeAllListeners=()=>{};},relayout:async()=>{}};"}));
 await wp.route('https://api.worldbank.org/v2/**',async r=>{
   const u=new URL(r.request().url());let data;
   if(u.pathname==='/v2/country') data=[{id:'IND',region:{id:'SAS',value:'South Asia'},latitude:'28.61',longitude:'77.21'},{id:'CHN',region:{id:'EAS',value:'East Asia'},latitude:'39.90',longitude:'116.41'}];
   else if(u.pathname.includes('/country/all/'))data=[{countryiso3code:'IND',country:{value:'India'},value:100},{countryiso3code:'CHN',country:{value:'China'},value:200}];
   else data=[{date:'2025',value:20},{date:'2023',value:null},{date:'2022',value:0},{date:'2020',value:10}];
   await r.fulfill({contentType:'application/json',body:JSON.stringify([{},data])});
 });
 try{
   await wp.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   await wp.waitForFunction(()=>document.querySelector('#world-trend').data?.length===2);
   const series=await wp.locator('#world-trend').evaluate(el=>el.data);
   for(const trace of series){
     assert.equal(trace.connectgaps,false,'Do not connect missing values');
     assert.deepEqual(trace.x,Array.from({length:36},(_,i)=>1990+i),'Every year must have its own position');
     assert.equal(trace.y[2021-1990],null,'Absent year is a gap');
     assert.equal(trace.y[2023-1990],null,'Explicit null remains missing');
     assert.equal(trace.y[2022-1990],0,'Real zero remains zero');
     assert.equal(trace.y[2025-1990],20,'Observed value retained');
   }
   assert.deepEqual(wdiErrors,[],'No WDI interface errors');
 }finally{await wdi.close();}
 console.log('WDI historical gaps regression passed.');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}})().catch(e=>{console.error(e);process.exitCode=1;});
