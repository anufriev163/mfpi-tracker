const fs = require('node:fs');
function runTests(html){
 const js=html.split('<script>')[1].split('</script>')[0];new Function(js);
 const prefix=js.split('boot();')[0], store=new Map(),listeners={},els={};
 const node=x=>els[x]??={hidden:false,innerHTML:'',textContent:'',value:'',dataset:{},open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false},focus(){}};
 const doc={querySelector:node,querySelectorAll:()=>[],addEventListener:(k,fn)=>listeners[k]=fn,visibilityState:'visible'};
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const tests=new Function('document','localStorage','crypto','navigator','window','confirm','FormData','listeners',prefix+`
 let results=[];function check(n,v){if(!v)throw Error(n);results.push(n)}
 function click(action,i){listeners.click({target:{closest:q=>q==='[data-nav]'?null:q==='[data-action]'?{dataset:{action,index:String(i)}}:null}})}
 function submit(id,fields){listeners.submit({preventDefault(){},target:{id,fields}})}
 S=normalize(fresh());date='2026-12-09';writeLocal(JSON.stringify(S));
 rememberDraft({form:{id:'task-form'},name:'text',value:'Draft'});check('draft retained',drafts.get(draftKey('task-form')).text==='Draft');
 date='2026-12-10';check('draft isolated by day',!drafts.has(draftKey('task-form')));date='2026-12-09';
 const input={value:''},form={id:'task-form',elements:{namedItem:()=>input},closest:()=>null};v.querySelectorAll=()=>[form];restoreDrafts();check('draft restored after render',input.value==='Draft');delete v.querySelectorAll;
 submit('task-form',{text:'Draft'});check('successful submit clears draft',!drafts.has(draftKey('task-form'))&&day().tasks.length===1);
 rememberDraft({form:{id:'unlock-form'},name:'pin',value:'1234',type:'password'});check('PIN excluded',!drafts.has('unlock-form'));
 check('calendar not rendered while closed',!today().includes('class="week"'));weekOpen=true;check('calendar opens',today().includes('class="week"'));weekOpen=false;
 click('toggle-task',0);check('complete task',day().tasks[0].done);click('undo',0);check('undo task',!day().tasks[0].done);
 openTask(0);submit('reschedule-form',{date:'2026-12-12'});check('reschedule',day().tasks.length===0&&S.days['2026-12-12'].tasks.length===1);click('undo',0);check('undo reschedule',day().tasks.length===1);
 S.rules.push({id:'r',text:'Routine',type:types[0],start:'2026-12-07',frequency:'weekdays'});generateTasks(date);const n=day().tasks.length;generateTasks(date);check('repeat no duplicates',day().tasks.length===n);check('weekdays exclude weekends',!willRepeat(S.rules[0],'2026-12-12'));
 submit('quick-money-form',{amount:'5000',kind:'income',text:'Client'});check('actual balance',totals().actual===5000);
 submit('money-form',{amount:'2500',kind:'income',text:'Later',date:'2027-01-03',status:'pending'});check('forecast',totals().forecast===7500);click('toggle-money',1);check('accounted payment',totals().actual===7500);click('toggle-money',1);check('original date preserved',S.finance.entries[1].date==='2027-01-03'&&totals().actual===5000);
 submit('learn-form',{text:'Old',date:'2026-12-09'});openLearning(0);submit('edit-learning-form',{text:'New',date:'2026-12-09'});check('edit learning',S.learning[0].text==='New');click('undo',0);check('undo learning',S.learning[0].text==='Old');
 localStorage.setItem(KEY,JSON.stringify({...S,profile:{...S.profile,name:'Other'}}));submit('task-form',{text:'Local'});check('protect other tab',storageConflict&&JSON.parse(localStorage.getItem(KEY)).profile.name==='Other');check('local edit retained',day().tasks.some(t=>t.text==='Local'));
 check('replacement blocked during conflict',!allowReplacement());
 storageConflict=false;knownRaw=rawStorage();const before=JSON.stringify(S);S.profile.name='Edited';check('replacement blocked after local edit',!allowReplacement(before));
 check('return to today available outside calendar',(()=>{date=addDays(key(),-1);weekOpen=false;return today().includes('Вернуться к сегодня')&&!today().includes('class="week"')})());
 check('valid snapshot',validSnapshot(S));check('reject malformed v2',!validSnapshot({version:2,profile:{},days:[],finance:{entries:[]},learning:[]}));check('skip damaged newest backup',firstValidSnapshot([{data:'invalid'},{data:JSON.stringify(S)}]).profile.name===S.profile.name);check('reject incomplete backup',parseSnapshot('{"version":2}')===null);storageConflict=false;localStorage.setItem(KEY,'broken-json');knownRaw=rawStorage();check('damaged raw preserved on replacement',writeLocal(JSON.stringify(S))&&localStorage.getItem('mfpi.damaged')==='broken-json');
 S=normalize(fresh());date='2026-12-09';S.finance.entries=[{id:'p1',text:'Income',amount:100,kind:'income',status:'pending',date},{id:'p2',text:'Expense',amount:100,kind:'expense',status:'pending',date}];check('zero net still shows pending forecast',totals().pendingCount===2&&totals().pending===0&&financialTiles().includes('Прогноз'));
 S=normalize(fresh());S.financeRules.push({id:'m',text:'Monthly',amount:100,kind:'income',start:'2024-01-31'});generateFinance('2024-03-01');check('monthly leap year dates',S.finance.entries.map(e=>e.date).join(',')==='2024-01-31,2024-02-29,2024-03-31');generateFinance('2024-03-20');check('monthly payments not duplicated',S.finance.entries.length===3);
 S=normalize(fresh());S.rules.push({id:'r2',text:'Daily',type:types[0],start:date,frequency:'daily'});dayFor(date).tasks.push({id:'moved',text:'Moved',type:types[0],done:false,ruleId:'r2'});generateTasks(date);check('existing moved recurrence not duplicated',day().tasks.length===1&&S.occurrences[date+'|r2']);
 S=normalize(fresh());date='2026-12-09';writeLocal(JSON.stringify(S));submit('task-form',{text:'A',type:types[2]});submit('task-form',{text:'B',type:types[1]});check('category on quick add',day().tasks[0].type===types[2]);check('reorder task',reorderTask(1,-1)&&day().tasks[0].text==='B');click('undo',0);check('reorder undo',day().tasks[0].text==='A');check('five persistent destinations',bottomNavigation().split('data-nav=').length===6);submit('direction-main-form',{title:'Main',status:'Активно',note:'Note'});check('individual direction edit',S.directions.main.title==='Main'&&S.directions.finance.title==='');submit('state-form',{physical:'7',mental:'8',interest:'',sleep:''});check('optional checkin fields stay empty',day().checkin.sleep===null&&day().checkin.interest===null&&normalize(S).days[date].checkin.sleep===null);check('new learning visible',growth().includes('growth-compose'));submit('money-form',{text:'Expected',amount:'1000',kind:'income',status:'pending',date});check('direct pending confirmation',finances().includes('pending-actions'));check('settings human labels',settings().includes('Скачать копию')); for(const [name,f] of Object.entries({today,path,finances,growth,state,settings}))check('render '+name,f().length>100);
 return results;`);
 const results=tests(doc,storage,{randomUUID:()=>String(Math.random())},{},{scrollTo(){}},()=>true,class{constructor(f){this.f=f.fields}get(k){return this.f[k]??null}},listeners);
 if(html.includes('prefers-color-scheme:dark')||!html.includes('color-scheme:only light'))throw Error('Light theme regression');results.push('light theme only');
 return results;
}
const results = runTests(fs.readFileSync('index.html','utf8'));
for(const result of results) console.log('PASS '+result);
console.log(results.length+' checks passed');
