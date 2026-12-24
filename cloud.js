/* Math Quest V5 — public client. Authentication and permissions are enforced in Supabase. */
const MQCloud=(()=>{
 const cfg=window.MATHQUEST_CLOUD||{},ready=Boolean(cfg.url&&cfg.publishableKey&&window.supabase);
 let db=null,user=null,profile=null,sid=null,queue=[],flushing=false,heartbeatTimer=null,active=0,seq=0,lastTick=0,lastInput=0,viewEpoch=0,explicit=false;
 let warning=null,initializing=false;
 const $=(tag,t='',cls='')=>{let e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
 const action=(label,fn,cls='')=>{let b=$('button',label,cls);b.type='button';b.onclick=fn;return b};
 const card=(title,body)=>{let c=$('section','','dash-card');c.append($('h3',title));if(body)c.append(body);return c};
 const errorText=e=>e?.message||String(e);
 const status=(msg,err=false)=>{let s=document.getElementById('sync-status');if(s){s.textContent=msg;s.className=err?'error footnote':'muted footnote'}};
 const shell=(title)=>{app.replaceChildren();let r=$('div','','row top');r.append($('h2',title),action('Sign out',signout,'exit'));app.append(r,$('p','','footnote'));app.lastChild.id='sync-status';status(warning||'Cloud connected',Boolean(warning));};
 const pendingKey=()=>user?'mq-v3-pending:'+user.id:null;
 const persist=()=>{try{localStorage.setItem(pendingKey(),JSON.stringify(queue))}catch(e){warning='Unable to save pending changes locally. Keep this page open and retry.';status(warning,true)}};
 function add(op){if(!user||profile?.role!=='student')return;queue.push(op);persist();void flush()}
 async function flush(){
  if(!db||!user||flushing)return;
  const owner=user.id;flushing=true;
  try{
   while(queue.length&&user?.id===owner){
    let op=queue[0],r=op.rpc?await db.rpc(op.rpc,op.args):await db.from(op.table).insert(op.row);
    if(r.error&&r.error.code!=='23505')throw r.error;
    queue.shift();persist();
   }
   warning=null;status('All progress synced');
  }catch(err){warning='Sync pending — '+errorText(err);status(warning,true)}
  finally{flushing=false}
 }
 function login(message=''){
  app.replaceChildren();app.append($('h2','Sign in to Math Quest'),$('p','Use your student or parent account. Your progress syncs across devices.','muted'));
  if(!ready){app.append($('p','Cloud setup is not active yet. The existing V2 game remains available on its original website.','error'));return}
  let form=$('form','','login-form'), email=$('input'), pass=$('input'), note=$('p',message,'error');
  email.type='email';email.placeholder='Email address';email.autocomplete='username';email.required=true;email.setAttribute('aria-label','Email address');
  pass.type='password';pass.placeholder='Password';pass.autocomplete='current-password';pass.required=true;pass.setAttribute('aria-label','Password');
  let submit=$('button','Sign in','primary');submit.type='submit';form.append(email,pass,submit,note);app.append(form);
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;note.textContent='Signing in…';try{let r=await db.auth.signInWithPassword({email:email.value.trim(),password:pass.value});if(r.error)throw r.error;pass.value='';await enter(r.data.user,'login')}catch(e){note.textContent=errorText(e);submit.disabled=false}};
 }
 async function enter(u,kind){
  if(initializing)return;initializing=true;
  try{
   user=u;let r=await db.from('mq_profiles').select('id,nickname,role').eq('id',u.id).single();if(r.error)throw r.error;
   profile=r.data;queue=[];warning=null;
   try{queue=JSON.parse(localStorage.getItem(pendingKey())||'[]')}catch{}
   if(profile.role==='student'){
    sid=crypto.randomUUID();seq=0;active=0;lastInput=Date.now();lastTick=Date.now();
    add({table:'mq_sessions',row:{id:sid,student_id:user.id,entry_kind:kind,device:matchMedia('(pointer: coarse)').matches?'phone/tablet':'computer'}});
    startTracking();studentHome();
   }else if(profile.role==='parent'){await dashboard()}
   else throw Error('Unknown account role');
  }catch(e){profile=null;user=null;await db.auth.signOut();login('Account not ready: '+errorText(e))}
  finally{initializing=false}
 }
 function startTracking(){
  clearInterval(heartbeatTimer);
  heartbeatTimer=setInterval(()=>{tick();heartbeat(false);void flush()},15000);
 }
 function tick(){let now=Date.now(),elapsed=Math.min(15,Math.max(0,(now-lastTick)/1000));if(!document.hidden&&document.hasFocus()&&now-lastInput<60000)active+=elapsed;lastTick=now}
 function heartbeat(closing=false){if(!sid||profile?.role!=='student')return;let seconds=Math.floor(active);active-=seconds;add({rpc:'mq_heartbeat',args:{sid,seq:++seq,seconds,closing}})}
 for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{lastInput=Date.now()},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!sid)return;lastTick=Date.now();if(document.hidden){heartbeat(false)}else{lastInput=Date.now();void flush()}});
 window.addEventListener('online',()=>void flush());
 // A closed tab cannot reliably await network writes; heartbeats bound loss to ~15 seconds.
 window.addEventListener('pagehide',()=>{if(sid){tick();heartbeat(true)}});
 window.addEventListener('pageshow',e=>{if(e.persisted&&profile?.role==='student'){sid=crypto.randomUUID();seq=0;active=0;lastTick=lastInput=Date.now();add({table:'mq_sessions',row:{id:sid,student_id:user.id,entry_kind:'resume',device:matchMedia('(pointer: coarse)').matches?'phone/tablet':'computer'}})}});
 async function signout(){
  if(state.mode==='play'&&profile?.role==='student'){if(!confirm('End this attempt and sign out?'))return;finishAttempt('ended_early')}
  clearInterval(heartbeatTimer);
  if(sid){tick();heartbeat(false)}
  await flush();for(let i=0;i<100&&flushing;i++)await new Promise(r=>setTimeout(r,100));
  if(queue.length){status('Unsynced progress. Reconnect to the internet, then sign out again.',true);if(sid)startTracking();return}
  if(sid){heartbeat(true);await flush();for(let i=0;i<100&&flushing;i++)await new Promise(r=>setTimeout(r,100));if(queue.length){status('Sign-out pending. Reconnect and try again.',true);return}}
  viewEpoch++;sid=null;profile=null;user=null;queue=[];await db.auth.signOut();login();
 }
 async function init(){
  if(!ready){login();return}
  db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  try{let r=await db.auth.getSession();if(r.error)throw r.error;if(r.data.session)await enter(r.data.session.user,'resume');else login()}catch(e){login(errorText(e))}
 }
 const startAttempt=()=>{
  if(!user||profile?.role!=='student')throw Error('Student sign-in required');
  state.attemptId=crypto.randomUUID();
  state.questionStarted=Date.now();
  add({table:'mq_attempts',row:{id:state.attemptId,student_id:user.id,session_id:sid,mode:state.drill?'targeted':state.exam?'exam':'practice',question_count:state.qs.length,skill_id:state.drill||null}})
 };
 function recordAnswer(q,choice,raw=null){
  add({table:'mq_answers',row:{attempt_id:state.attemptId,question_number:state.i+1,skill_id:q.skillId,topic:q.topic+(raw!==null?' · Typed':''),prompt:q.prompt,selected_answer:raw??q.options[choice],correct_answer:q.answer,is_correct:choice===q.correct,hint_used:!!(state.hint||state.scratchHelp),response_seconds:Math.min(86400,Math.max(0,Math.round((Date.now()-state.questionStarted)/1000)))}})
 }
 function finishAttempt(s){if(!state.attemptId||state.savedCloud)return;state.savedCloud=true;add({rpc:'mq_finish_attempt',args:{aid:state.attemptId,final_status:s}})}
 async function allRows(table,filter,order,secondOrder){
  const rows=[];for(let offset=0;;offset+=500){
   let q=filter(db.from(table).select('*')).order(order,{ascending:false});if(secondOrder)q=q.order(secondOrder,{ascending:false});let r=await q.range(offset,offset+499);if(r.error)throw r.error;rows.push(...r.data);if(r.data.length<500)return rows;
  }
 }
 async function getStats(id){
  let [sessions,attempts]=await Promise.all([allRows('mq_sessions',q=>q.eq('student_id',id),'opened_at','id'),allRows('mq_attempts',q=>q.eq('student_id',id),'started_at','id')]);
  let answers=[];for(let i=0;i<attempts.length;i+=80){let ids=attempts.slice(i,i+80).map(t=>t.id);answers.push(...await allRows('mq_answers',q=>q.in('attempt_id',ids),'answered_at','question_number'))}
  return {sessions,attempts,answers};
 }
 const date=t=>t?new Date(t).toLocaleString():'—';
 const mins=s=>Math.round(s/60)+' min';
 const rate=(n,d)=>d?Math.round(n/d*100):0;
 function bySkill(answers){
  const grouped=new Map();
  for(const a of answers){if(!grouped.has(a.skill_id))grouped.set(a.skill_id,[]);grouped.get(a.skill_id).push(a)}
  return SKILLS.map(skill=>{
   let list=(grouped.get(skill.id)||[]).sort((a,b)=>new Date(b.answered_at)-new Date(a.answered_at)).slice(0,8),ind=list.filter(a=>a.is_correct&&!a.hint_used).length;
   let score=rate(ind,list.length),days=new Set(list.filter(a=>a.is_correct&&!a.hint_used).map(a=>a.answered_at.slice(0,10))).size;
   let mastered=list.length>=5&&score>=80&&days>=2,age=list.length?(Date.now()-Date.parse(list[0].answered_at))/86400000:0;
   return {...skill,n:list.length,score,ind,mastered,needsReview:list.length>0&&list.some(a=>!a.is_correct||a.hint_used),days,due:mastered&&age>=7,age}
  });
 }
 function plan(answers){return bySkill(answers).filter(s=>s.needsReview&&!s.mastered).sort((a,b)=>a.score-b.score||a.n-b.n||a.id.localeCompare(b.id)).slice(0,5)}
 function metric(label,value){let c=$('div','','metric');c.append($('span',label,'muted'),$('strong',value));return c}
 function createTable(headers,rows){let wrap=$('div','','table-wrap'),table=$('table'),head=$('thead'),tr=$('tr');headers.forEach(x=>tr.append($('th',x)));head.append(tr);table.append(head);let body=$('tbody');rows.forEach(row=>{let r=$('tr');row.forEach(v=>r.append($('td',String(v))));body.append(r)});table.append(body);wrap.append(table);return wrap}
 function results(attempts,answers){
  let map=new Map();for(let a of answers){if(!map.has(a.attempt_id))map.set(a.attempt_id,[]);map.get(a.attempt_id).push(a)}
  return attempts.map(a=>{let list=map.get(a.id)||[],n=list.filter(r=>r.is_correct).length,hints=list.filter(r=>r.hint_used).length,p=rate(n,list.length),full=a.status==='completed'&&list.length===a.question_count,exam=a.mode==='exam'&&full,typedCount=list.filter(x=>x.topic.endsWith(' · Typed')).length;return {...a,displayMode:(list.some(x=>x.topic.startsWith('Lesson ·'))?'lesson':a.mode)+(typedCount?typedCount===list.length?' · typed':' · mixed':'') ,answered:list.length,correct:n,hints,percent:p,label:!full?(a.status==='in_progress'?'Incomplete / open':'Ended early'):exam?(n>=Math.ceil(a.question_count*.8)?'Pass':'Fail'):'Completed',exam}})
 }
 function trend(rows){
  let c=$('div','','trend');let completed=rows.filter(r=>r.status==='completed'&&r.answered===r.question_count&&r.mode!=='targeted').slice(0,12).reverse();
  if(!completed.length)return $('p','Complete a full practice or exam to see the score history.','muted');
  let chart=$('div','','trend-bars');completed.forEach((r,i)=>{let col=$('div','','trend-col');col.append($('b',r.percent+'%'));let track=$('div','','trend-track'),fill=$('div','','trend-fill');fill.style.height=r.percent+'%';track.append(fill);col.append(track,$('small',new Date(r.started_at).toLocaleDateString(undefined,{month:'numeric',day:'numeric'})));col.title=date(r.started_at)+' · '+r.mode+' · '+r.correct+'/'+r.answered;chart.append(col)});c.append(chart,$('p','Last '+completed.length+' completed full rounds · practice and exam','footnote'));return c
 }
 function renderStats(stats,isParent){
  const {sessions,attempts,answers}=stats,rows=results(attempts,answers),skills=bySkill(answers),weak=plan(answers);
  let summary=$('div','','metrics');let exam=rows.filter(r=>r.exam),lastLogin=sessions.find(s=>s.entry_kind==='login'),total=sessions.reduce((n,s)=>n+s.active_seconds,0);
  summary.append(metric('Last explicit sign-in',date(lastLogin?.opened_at)),metric('Last activity',date(sessions.reduce((latest,s)=>!latest||s.last_seen_at>latest?s.last_seen_at:latest,null))),metric('Estimated active time',mins(total)),metric('Full exams passed / failed',exam.filter(x=>x.label==='Pass').length+' / '+exam.filter(x=>x.label==='Fail').length),metric('Skills mastered',skills.filter(x=>x.mastered).length+'/'+SKILLS.length));
  app.append(summary,card('Score history',trend(rows)));
  let planBox=$('div','','plan');
  if(!answers.length)planBox.append($('p','Start with a full diagnostic practice round to identify your weak skills.','muted'));
  else if(!weak.length)planBox.append($('p','No recent weak skills flagged. Continue a full round to collect more evidence.','muted'));
  else for(let s of weak){let r=$('div','','plan-item');let detail=$('div');detail.append($('strong',s.name),$('p',s.ind+'/'+s.n+' independent correct recently · Review: '+s.focus,'muted'));r.append(detail);if(!isParent)r.append(action('Learn skill',()=>MQLearn.open(s.id),'primary'),action('Practice 8',()=>start(false,true,s.id)));planBox.append(r)}
  if(!isParent)planBox.append(MQMath.modePicker(),action('Browse all 30 lessons',()=>MQLearn.library(skills)));
  app.append(card('Personalized learning plan',planBox));
  let retention=$('div');let due=skills.filter(s=>s.due).sort((a,b)=>b.age-a.age);
  if(!due.length)retention.append($('p','No mastered skills are due for review. Return after 7 days to check retention.','muted'));
  else due.forEach(s=>{let r=$('div','','plan-item');r.append($('span',s.name+' · '+Math.floor(s.age)+' days since last answer'));if(!isParent)r.append(action('Retention check',()=>MQLearn.open(s.id,true),'primary'));retention.append(r)});
  app.append(card('Spaced review',retention));
  let skillBox=$('div','','skills-list');skills.forEach(s=>{let r=$('div','','skill-row'),top=$('div','','row top');top.append($('span',s.name),$('span',s.n? s.score+'% · '+s.n+' recent · '+(s.mastered?'Mastered':s.needsReview?'Review':'Building evidence'):'Not assessed','muted'));let b=$('div','','bar'),f=$('div');f.style.width=s.score+'%';b.append(f);r.append(top,b);skillBox.append(r)});skillBox.append($('p','Mastery requires at least 5 recent answers, ≥80% independently correct and independent success on at least 2 dates. Hints are not independent evidence.','footnote'));app.append(card('Skill mastery',skillBox));
  app.append(card('Attempt history',rows.length?createTable(['Started','Mode','Answered','Correct','Hints','Result'],rows.map(r=>[date(r.started_at),r.displayMode,r.answered+'/'+r.question_count,r.correct+'/'+r.answered,r.hints,r.label])):$('p','No attempts recorded.','muted')));
  app.append(card('Login and activity history',sessions.length?createTable(['Opened','Type','Device','Active time','Last seen','Closed'],sessions.map(s=>[date(s.opened_at),s.entry_kind,s.device,mins(s.active_seconds),date(s.last_seen_at),s.closed_at?date(s.closed_at):'—'])):$('p','No activity recorded.','muted')));
  app.append($('p','Practice exam pass threshold: 80% (24/30). This is a Math Quest target, not an official placement decision. Active time is approximate: visible, focused activity with a recent interaction; background and idle time are excluded. Simultaneous devices can overlap.','footnote'));
  const e=action('Export statistics (CSV)',()=>exportCSV(rows,sessions,answers),'exit');app.append(e)
 }
 function exportCSV(rows,sessions,answers){
  const safe=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
  let lines=[['Record','Date','Mode / device','Questions / entry','Correct / active seconds','Result / topic','Hint used','Response seconds','Question','Selected answer','Correct answer']];
  rows.forEach(r=>lines.push(['Attempt',r.started_at,r.displayMode,r.answered+'/'+r.question_count,r.correct,r.label]));
  sessions.forEach(s=>lines.push(['Session',s.opened_at,s.device,s.entry_kind,s.active_seconds,s.closed_at||'']));
  answers.forEach(a=>lines.push(['Answer',a.answered_at,'','',a.is_correct?'Correct':'Incorrect',a.topic,a.hint_used,a.response_seconds,a.prompt,a.selected_answer,a.correct_answer]));
  let url=URL.createObjectURL(new Blob([lines.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));let link=$('a');link.href=url;link.download='mathquest-statistics.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 async function dashboard(studentId=null){
  let epoch=++viewEpoch;state.mode='dashboard';shell(profile.role==='parent'?'Parent dashboard':profile.nickname+' · Progress');let isParent=profile.role==='parent';
  try{
   let id=user.id;
   if(isParent){let r=await db.from('mq_parent_links').select('student_id').eq('parent_id',user.id);if(r.error)throw r.error;let ids=r.data.map(x=>x.student_id);if(!ids.length){app.append($('p','No student accounts are linked to this parent account yet.','muted'));return}
    let p=await db.from('mq_profiles').select('id,nickname').in('id',ids);if(p.error)throw p.error;id=studentId&&ids.includes(studentId)?studentId:ids[0];let dropdown=$('select');dropdown.setAttribute('aria-label','Student');p.data.forEach(x=>{let o=$('option',x.nickname);o.value=x.id;dropdown.append(o)});dropdown.value=id;dropdown.onchange=()=>dashboard(dropdown.value);let row=$('div','','row actions');row.append(dropdown,action('Refresh',()=>dashboard(id)));app.append(row);
   }else{let r=$('div','','row actions');r.append(action('Back to game',studentHome),action('Refresh',()=>dashboard(id)));app.append(r)}
   if(!isParent){await flush();for(let i=0;i<50&&flushing;i++)await new Promise(r=>setTimeout(r,100))}let stats=await getStats(id);if(epoch!==viewEpoch)return;renderStats(stats,isParent)
  }catch(e){if(epoch===viewEpoch)app.append($('p','Could not load statistics: '+errorText(e),'error'))}
 }
 function studentHome(){
  if(profile?.role!=='student'){login();return}
  ++viewEpoch;state.mode='home';shell('Welcome, '+profile.nickname+'!');
  app.append($('p','Choose a diagnostic round, an adaptive lesson, or your personalized learning plan.','muted'));
  let stats=$('div','','stats');['🟢 Foundation','🔵 Explorer','🟣 Master'].forEach(s=>stats.append($('div',s)));app.append(stats);
  let show=$('input');show.type='checkbox';show.checked=true;let label=$('label','','row footnote');label.append(show,document.createTextNode('Show live score during exam'));
  app.append(MQMath.modePicker());let row=$('div','','home-actions');row.append(action('🎮 Start practice',()=>start(false,true),'primary'),action('⏱ Start exam',()=>start(true,show.checked)),action('🧠 Learning studio',()=>MQLearn.library(),'primary'),action('My progress & learning plan',()=>dashboard()));app.append(row,label,$('p','Your results are saved to your individual account across devices.','footnote'));
  if(queue.length)app.append(action('Retry sync',flush,'exit'));
 }
 function renderSyncBar(){let p=$('p',warning||'Progress syncs automatically.','footnote');p.id='sync-status';app.append(p)}
 return {init,studentHome,startAttempt,recordAnswer,finishAttempt,renderSyncBar,dashboard};
})();
MQCloud.init();


