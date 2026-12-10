const {chromium}=require(process.env.MFPI_PLAYWRIGHT || 'playwright');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {strict:assert}=require('node:assert');
const allowed={'index.html':'text/html; charset=utf-8','sw.js':'application/javascript','manifest.webmanifest':'application/manifest+json','icon.svg':'image/svg+xml','icon-192.png':'image/png','icon-512.png':'image/png'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const name=u.pathname==='/mfpi-tracker/'?'index.html':u.pathname.replace(/^\/mfpi-tracker\//,'');if(!Object.hasOwn(allowed,name)){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':allowed[name],'Cache-Control':'no-store'});res.end(readFileSync(name))});
async function run(){
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
 const base='http://127.0.0.1:'+server.address().port+'/mfpi-tracker/';
 const browser=await chromium.launch({headless:true});
 try {
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,colorScheme:'dark',acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 const visible=async selector=>{await page.locator(selector).waitFor({state:'visible'})};
 const add=async text=>{await page.locator('#task-form input[name=text]').fill(text);await page.locator('#task-form button').click()};
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mfpi.v2')));
 const check=(name,value)=>{assert.ok(value,name);console.log('PASS '+name)};
 await page.goto(base);await visible('#task-form');check('persistent navigation',await page.locator('#bottom-nav button').count()===5);
 check('light theme despite dark OS',await page.evaluate(()=>getComputedStyle(document.body).backgroundColor==='rgb(255, 255, 255)'&&getComputedStyle(document.documentElement).colorScheme.includes('light')));
 check('mobile viewport has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('.category-tabs button').filter({hasText:'Для себя'}).click();await add('Test task');await visible('.task-toggle');check('category saved',Object.values((await saved()).days).some(d=>d.tasks.some(t=>t.text==='Test task'&&t.type==='Для себя')));check('task persisted',Object.values((await saved()).days).some(d=>d.tasks.some(t=>t.text==='Test task')));
 await page.locator('.task-toggle').click();await visible('#finished-panel');await page.locator('#undo button').click();await visible('.task-toggle');check('completion undo',await page.locator('.task-toggle').getAttribute('aria-pressed')==='false');
 await page.locator('#task-form input[name=text]').fill('Draft');await page.locator('[data-nav=money]').click();await page.locator('[data-nav=today]').click();check('draft survives navigation',await page.locator('#task-form input[name=text]').inputValue()==='Draft');
 await page.locator('.category-tabs button').filter({hasText:'Нужно'}).click();check('separate category hides unrelated task',await page.locator('.task-toggle').count()===0);await page.locator('.category-tabs button').filter({hasText:'Для себя'}).click();check('category restores task',await page.locator('.task-toggle').count()===1);await page.locator('[data-nav=path]').click();await visible('#goal-add-form');await page.locator('#goal-add-form input[name=title]').fill('Agency');await page.locator('#goal-add-form input[name=target]').fill('First client');await visible('#goal-add-submit');await page.locator('#goal-add-submit').click();await visible('.goal-card');await page.locator('details').filter({has:page.locator('#goal-progress-0-form')}).locator('summary').click();await page.locator('#goal-progress-0-form input[name=percent]').fill('25');await page.locator('#goal-progress-0-form button[type=submit], #goal-progress-0-form button.primary').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('mfpi.v2')).goals[0]?.updates.length===1);check('goal progress saved',(await saved()).goals[0].updates[0].percent===25);await page.locator('details').filter({has:page.locator('#goal-task-0-form')}).locator('summary').click();await page.locator('#goal-task-0-form input[name=text]').fill('Linked action');await page.locator('#goal-task-0-form button').click();check('linked task stored',Object.values((await saved()).days).some(d=>d.tasks.some(t=>t.text==='Linked action'&&t.goalId)));await page.locator('[data-nav=growth]').click();check('monthly goal report',await page.locator('.month-goals').innerText().then(s=>s.includes('Agency')&&s.includes('+25')));await page.locator('[data-nav=today]').click();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
 await page.waitForFunction(async()=>!!await caches.match(new URL('./index.html',location.href)),{},{timeout:20000});
 await context.setOffline(true);await page.reload();await visible('#task-form');await add('Offline task');
 check('offline reload and mutation',Object.values((await saved()).days).some(d=>d.tasks.some(t=>t.text==='Offline task')));
 await page.waitForFunction(async()=>{const copies=await listBackups();return copies.some(b=>Object.values(JSON.parse(b.data).days).some(d=>d.tasks.some(t=>t.text==='Offline task')))}, {}, {timeout:15000});
 await page.reload();await visible('#task-form');check('offline data survives reload',await page.locator('.task-toggle').filter({hasText:'Offline task'}).count()===1);
 await context.setOffline(false);
 await page.waitForFunction(async()=>{const copies=await listBackups();return copies.some(b=>Object.values(JSON.parse(b.data).days).some(d=>d.tasks.some(t=>t.text==='Offline task')))}, {}, {timeout:15000});
 check('real IndexedDB backup',true);
 await page.evaluate(()=>localStorage.removeItem('mfpi.v2'));await page.reload();await visible('#task-form');check('recovery from IndexedDB',await page.locator('.task-toggle').filter({hasText:'Offline task'}).count()===1);
 await page.locator('[data-nav=money]').click();await page.locator('[data-action=quick-income]').click();await page.locator('#quick-money-form input[name=amount]').fill('5000');await page.locator('#quick-money-form input[name=text]').fill('Client');await page.locator('#quick-money-form button').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('mfpi.v2')).finance.entries.length===1);
 check('financial transaction saved',(await saved()).finance.entries[0].amount===5000);
 await page.locator('[data-nav=settings]').click();await page.locator('details').filter({has:page.locator('#pin-form')}).locator('summary').click();await page.locator('#pin-form input[name=pin]').fill('1234');await page.locator('#pin-form input[name=repeat]').fill('1234');await page.locator('#pin-form button').click();await page.waitForFunction(()=>!!localStorage.getItem('mfpi.screenlock.v1'));
 await page.locator('details').filter({has:page.locator('[data-action=lock-now]')}).locator('summary').click();await page.locator('[data-action=lock-now]').click();await visible('#unlock-form');await page.locator('#unlock-form input').fill('0000');await page.locator('#unlock-form button').click();await page.waitForFunction(()=>document.querySelector('#lock-notice').textContent==='Неверный код');
 check('invalid PIN rejected',await page.locator('#content').isHidden());await page.locator('#unlock-form input').fill('1234');await page.locator('#unlock-form button').click();await visible('#task-form');check('correct PIN unlocks',true);
 await page.locator('[data-nav=settings]').click();await page.locator('details').filter({has:page.locator('#local-copies')}).locator('summary').click();await visible('#restore-form');const [snapshot]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action=export-snapshot]').click()]);check('download selected local backup',JSON.parse(readFileSync(await snapshot.path(),'utf8')).version===2);const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#view [data-action=export]').click()]);const exported=JSON.parse(readFileSync(await download.path(),'utf8'));check('JSON export contains saved data',exported.finance.entries[0].amount===5000);
 await page.locator('#import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('not json')});await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Не удалось импортировать'));
 check('invalid import preserves data',(await saved()).finance.entries[0].amount===5000);
 await page.locator('#import').setInputFiles({name:'invalid-schema.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:2,profile:{},days:[],finance:{entries:[]},learning:[]}))});await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Не удалось импортировать'));check('invalid schema preserves data',(await saved()).finance.entries[0].amount===5000);
 exported.profile.name='Imported';await page.locator('#import').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await page.waitForFunction(()=>JSON.parse(localStorage.getItem('mfpi.v2')).profile.name==='Imported');check('valid JSON import',true);
 await page.locator('[data-nav=today]').click();
 check('no uncaught JS errors',errors.length===0);await context.close();
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
