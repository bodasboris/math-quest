const fs=require('fs'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const game=fs.readFileSync(__dirname+'/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const math=fs.readFileSync(__dirname+'/math.js','utf8');
const learn=fs.readFileSync(__dirname+'/learn.js','utf8');
const cloud=fs.readFileSync(__dirname+'/cloud.js','utf8').replace(/MQCloud.init\(\);\s*$/,'');
class E {constructor(tag){this.tag=tag;this.children=[];this.style={};this.className='';this.classList={add:s=>this.className+=' '+s};this.textContent=''}append(...x){this.children.push(...x)}replaceChildren(){this.children=[]}setAttribute(){}get lastChild(){return this.children.at(-1)}get text(){return this.textContent+this.children.map(x=>typeof x==='string'?x:x.text).join(' ')}}
let app=new E('main'),storage={},calls=[],profiles=[{id:'student',nickname:'Test Student',role:'student'}],rows={mq_profiles:profiles,mq_parent_links:[],mq_sessions:[],mq_attempts:[],mq_answers:[]};
function query(table){let data=()=>rows[table],pred=()=>true;const q={select:()=>q,eq:(k,v)=>{let old=pred;pred=x=>old(x)&&x[k]===v;return q},in:(k,v)=>{let old=pred;pred=x=>old(x)&&v.includes(x[k]);return q},order:()=>q,range:(a,b)=>Promise.resolve({data:data().filter(pred).slice(a,b+1)}),single:async()=>({data:data().filter(pred)[0]}),insert:async row=>{calls.push({table,row});rows[table].push({...row,started_at:new Date().toISOString(),opened_at:new Date().toISOString(),answered_at:new Date().toISOString(),active_seconds:0,status:'in_progress'});return {data:null}},then:(a,b)=>Promise.resolve({data:data().filter(pred)}).then(a,b)};return q}
let db={auth:{getSession:async()=>({data:{session:{user:{id:'student'}}}}),signOut:async()=>({})},from:query,rpc:async(name,args)=>{calls.push({name,args});if(name==='mq_finish_attempt')rows.mq_attempts.find(x=>x.id===args.aid).status=args.final_status;return {}}};
let ctx={console,document:{getElementById:id=>id==='app'?app:null,createElement:t=>new E(t),createTextNode:t=>t,addEventListener:()=>{},hasFocus:()=>true,hidden:false},window:{MATHQUEST_CLOUD:{url:'https://test.invalid',publishableKey:'test'},supabase:{createClient:()=>db},addEventListener:()=>{}},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},Date,Math,crypto:{randomUUID:crypto.randomUUID},matchMedia:()=>({matches:false}),setInterval:()=>0,clearInterval:()=>{},setTimeout,clearTimeout,E,assert,calls,rows};
(async()=>{await vm.runInNewContext(game+'\n'+math+'\n'+learn+'\n'+cloud+`
(async()=>{
 const find=(root,cls)=>root.className.split(' ').includes(cls)?root:root.children.filter(e=>e instanceof E).map(e=>find(e,cls)).find(Boolean);
 await MQCloud.init();assert(app.text.includes('Welcome, Test Student!'));
 start(false,true);assert.equal(new Set(state.qs.map(q=>q.skillId)).size,30);
 for(let i=0;i<30;i++){let q=state.qs[i];choose(i===0?(q.correct+1)%4:q.correct);next()}
 await new Promise(r=>setTimeout(r,20));
 assert.equal(rows.mq_answers.length,30);assert.equal(rows.mq_attempts[0].status,'completed');assert.equal(rows.mq_answers.filter(x=>x.is_correct).length,29);
 await MQCloud.dashboard();assert(app.text.includes('Personalized learning plan'));assert(app.text.includes('29/30'));assert(app.text.includes('Skill mastery'));assert(app.text.includes('Practice 8'));
 const failed=rows.mq_answers[0].skill_id;start(false,true,failed);assert.equal(state.qs.length,8);assert(state.qs.every(q=>q.skillId===failed));
 choose(state.qs[0].correct);MQCloud.finishAttempt('ended_early');home();await new Promise(r=>setTimeout(r,20));assert.equal(rows.mq_attempts[1].status,'ended_early');assert.equal(rows.mq_answers.length,31);
 // V4 learning UI and records.
 MQLearn.library();assert(app.text.includes('Learning studio'));assert.equal(Object.keys(MQLearn.curriculum).length,30);
 MQLearn.open('linear-basic');assert(app.text.includes('Explore a worked example'));MQLearn.begin();
 assert.equal(state.qs.length,10);assert(state.hint);assert.equal(state.qs[0].lessonPhase,'Guided');
 for(let i=0;i<10;i++){
   let z=state.qs[i];assert.equal(z.skillId,'linear-basic');
   if(i===2)assert.equal(z.lessonPhase,'Independent');
   if(i===4)assert.equal(z.lessonPhase,'Stretch');
   if(i>=6){assert.equal(z.lessonPhase,'Check');assert(!state.hint)}
   if(i===4)MQLearn.typedSubmit(z,z.answer);else if(i===5)MQLearn.typedSubmit(z,'99999');else MQLearn.submit(z.correct);
   MQLearn.nextQuestion();
 }
 await new Promise(r=>setTimeout(r,30));assert(app.text.includes('Mastery check passed'));
 let lesson=rows.mq_attempts[2],answers=rows.mq_answers.filter(a=>a.attempt_id===lesson.id);assert.equal(lesson.status,'completed');assert.equal(answers.length,10);assert(answers[0].hint_used&&answers[1].hint_used);assert(!answers[2].hint_used);assert.equal(answers[5].selected_answer,'99999');assert(!answers[5].is_correct);assert(answers.every(a=>a.is_correct===(a.selected_answer===a.correct_answer)));
 await MQCloud.dashboard();assert(app.text.includes('Spaced review'));assert(app.text.includes('lesson'));
 MQLearn.open('angles',true);assert(!app.text.includes('worked example'));MQLearn.begin();assert.equal(state.qs.length,4);assert(!state.hint);assert.equal(state.qs[0].lessonPhase,'Check');assert(state.qs[0].diagram);
 MQLearn.submit(state.qs[0].correct);MQCloud.finishAttempt('ended_early');home();await new Promise(r=>setTimeout(r,20));assert.equal(rows.mq_attempts[3].status,'ended_early');
 for(const skill of SKILLS)for(let d=0;d<3;d++){let seen=new Set();for(let i=0;i<10;i++){let z=MQLearn.generate(skill,d,seen);assert.equal(z.skillId,skill.id);assert.equal(z.options.length,4);assert.equal(z.options[z.correct],z.answer)}}
 console.log('PASS V4 curriculum, adaptive levels, typed response, independent check, hint accounting, cloud lesson records, retention and diagrams');

 // V5 typed-answer mode and symbolic scratch checks.
 const example={prompt:'Solve 2x -7(2) = 2.'};
 const good=MQMath.analyze('1st will multiply -7 times 2 equal -14 we will get 2x -14=2',example);
 const bad=MQMath.analyze('first will multiply negative seven times two equal fourteen we will get two x plus fourteen equals two',example);
 console.log('Scratch verified:',JSON.stringify(good),'Wrong:',JSON.stringify(bad));
 assert.equal(good.length,2);assert(good.every(x=>x.status==='checked'));assert.equal(bad.length,2);assert(bad.every(x=>x.status==='wrong'));
 assert.equal(MQMath.analyze('2x=16',example)[0].status,'checked');
 assert.equal(MQMath.analyze('x=7',example)[0].status,'wrong');
 assert.equal(MQMath.analyze('I will use a formula',example)[0].status,'unknown');
 assert(MQMath.matches({skillId:'fractions',answer:'1/2'},'0.5'));assert(MQMath.matches({skillId:'fractions',answer:'1/2'},'2/4'));assert(!MQMath.matches({skillId:'fractions',answer:'12'},'1,2'));
 assert(MQMath.matches({skillId:'ineq-negative',answer:'x ≤ −3'},'-3 >= x'));assert(!MQMath.matches({skillId:'ineq-negative',answer:'x ≤ −3'},'x >= -3'));
 assert(MQMath.matches({skillId:'line-form',answer:'y = −3x + 7'},'y=7-3x'));
 assert(MQMath.matches({skillId:'scientific',answer:'1.2 × 10^−4'},'1.2e-4'));
 assert(!MQMath.matches({skillId:'scientific',answer:'1.2 × 10^−4'},'0.00012'));
 assert(MQMath.matches({skillId:'reflection',answer:'(3, −4)'},'3,-4'));
 assert(MQMath.matches({skillId:'roots',answer:'4 and 5'},'4,5'));
 for(let i=0;i<80;i++)for(let q of makeRound().map(MQMath.typedQuestion)){assert(MQMath.matches(q,q.answer),q.prompt);for(let j=0;j<4;j++)if(j!==q.correct)assert(!MQMath.matches(q,q.options[j]),q.prompt+' wrong '+q.options[j]+' expected '+q.answer)}
 write('mq-answer-mode-v5','typed');start(false,true);assert.equal(state.answerMode,'typed');assert(app.text.includes('Scratchpad'));assert(app.text.includes('Submit answer'));assert(!app.text.includes('A. '));
 for(let i=0;i<30;i++){let q=state.qs[i];submitTyped(q,q.answer);next()}
 await new Promise(r=>setTimeout(r,30));assert.equal(rows.mq_attempts[4].status,'completed');assert.equal(rows.mq_answers.filter(a=>a.attempt_id===rows.mq_attempts[4].id&&a.is_correct).length,30);
 MQLearn.open('function-rule');MQLearn.begin();assert.equal(state.answerMode,'typed');assert(state.qs[0].prompt.includes('Which input'));assert(app.text.includes('Submit answer'));
 MQCloud.finishAttempt('ended_early');home();
 console.log('PASS V5 all 30 typed formats, alternatives, scratch verification, full typed round and lesson');
 // Stress all 30 generator signatures.
 for(let i=0;i<1000;i++){let qs=makeRound();assert(qs.length===30&&qs.every(q=>q.options.length===4&&new Set(q.options).size===4&&q.options[q.correct]===q.answer))}
 console.log('PASS mocked student auth, full round, 30 answer uploads, finish, dashboard, targeted plan, incomplete attempt, and 30,000 generated questions');
})()
`,ctx)})().catch(e=>{console.error(e);process.exit(1)});

