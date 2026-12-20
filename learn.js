/* Math Quest V4 — adaptive lessons, using the V3 cloud attempt contract. */
const MQLearn=(()=>{
 const curriculum={
 'ratios':['A ratio compares two quantities. To keep the relationship unchanged, multiply or divide both by the same factor.','Find how many times the number of servings changed; apply that factor to the flour.','Adding the same amount to both quantities does not preserve a ratio.'],
 'percent':['A percent means parts per hundred. Discounts subtract a fraction of the original price.','Convert the percent to a decimal, multiply by the original price, then subtract.','The discount amount is not the sale price.'],
 'integers':['Order of operations matters. A positive times a negative is negative; adding two negatives moves left on the number line.','Multiply first, then combine the signed values.','Do not add before multiplying.'],
 'expressions':['The distributive property multiplies every term inside parentheses. Only like terms can be combined.','Multiply the outside coefficient by each term, then group x terms.','Do not forget to distribute to the constant or its sign.'],
 'linear-basic':['An equation is a balance: doing the same operation on both sides preserves equality.','Move x terms to one side, isolate the constant, then divide by the coefficient.','Check your result by substituting it into both sides.'],
 'proportions':['A unit rate describes the amount per one unit. At a constant rate, distance = rate × time.','Divide the known distance by its time, then multiply by the new time.','Do not confuse total distance with the rate.'],
 'prob-basic':['Probability = favorable outcomes ÷ all equally likely outcomes. It lies between zero and one.','Count all objects before forming the fraction.','The denominator includes the favorable objects too.'],
 'angles':['The interior angles of a triangle always add to 180°.','Add the known angles and subtract their sum from 180°.','Do not use 360°, which is a full turn.'],
 'ineq-positive':['An inequality compares quantities. Adding, subtracting, or dividing both sides by a positive value keeps its direction.','Undo addition or subtraction, then divide by the positive coefficient.','The answer is a range of values, not just the boundary.'],
 'fractions':['Fractions can be added or subtracted only when their denominators match. Equivalent fractions have the same value.','Multiply each numerator and denominator to get a common denominator, then subtract numerators.','Do not subtract the denominators.'],
 'slope':['Slope = rise ÷ run. Positive slope rises from left to right; negative slope falls.','Choose the same order of points for both differences, then divide.','Changing the order in just one difference reverses the sign.'],
 'powers':['For the same base, multiplying adds exponents and dividing subtracts exponents.','Keep the base, combine its exponents, then evaluate the remaining power.','Do not multiply the exponents in a product.'],
 'linear-distribute':['First remove parentheses. Then treat the equation like a balanced scale.','Distribute to every term, collect x terms, move constants, and divide.','An outside multiplier applies to negative terms too.'],
 'function-values':['A function is an input-output rule. Evaluating it means replacing the variable with a specific input.','Substitute x in parentheses, multiply, then add the intercept.','A negative input must keep its sign.'],
 'pythagoras':['In a right triangle, the square of the hypotenuse equals the sum of the squares of the legs.','Square both legs, add, then take the square root.','The hypotenuse is not the sum of the leg lengths.'],
 'systems-basic':['Systems ask for values that satisfy both equations simultaneously. Elimination makes one variable disappear.','Add the two equations when their y coefficients cancel; solve for x.','Add both right-hand sides too, including their signs.'],
 'roots':['A square root reverses squaring. Compare an unfamiliar root with neighboring perfect squares.','Find the perfect square immediately below and above the number.','The question asks for the roots of those squares, not the squares.'],
 'percent-change':['Percent change measures change relative to the starting value.','Subtract the old value from the new one, divide by the old value, multiply by 100.','Use the original value as the denominator, not the new value.'],
 'line-form':['In y = mx + b, m is slope and b is the value of y at x = 0.','Put the slope next to x and the intercept in the constant term.','Do not interchange slope and intercept.'],
 'volume':['A cylinder is a stack of circular bases. Its volume equals base area times height.','Find the circle area πr² and multiply by height.','Square the radius; do not use the circumference or diameter.'],
 'scientific':['Scientific notation writes a number as a coefficient from 1 up to (but not including) 10 times a power of ten.','Move the decimal until the coefficient is in range; a value below 1 has a negative exponent.','Count places moved, not the number of zeros alone.'],
 'power-power':['Raising a power to another power multiplies exponents. Dividing same-base powers subtracts them.','Simplify the nested power first, then subtract the divisor exponent.','The base remains unchanged.'],
 'systems-multi':['Elimination can reduce two equations to one. Substitution then gives the remaining variable.','Cancel y by adding, solve for x, then substitute into either original equation.','The question may ask for y rather than x.'],
 'reflection':['A reflection is a mirror image. Across the y-axis, horizontal distance switches sides while vertical height stays unchanged.','Change the sign of x and keep y.','Changing y instead reflects across the x-axis.'],
 'ineq-negative':['Multiplying or dividing an inequality by a negative number reverses the ordering.','Isolate the variable term, then divide and reverse the inequality direction.','Only multiplication or division by a negative reverses the sign.'],
 'function-rule':['A function assigns each input exactly one output. Different inputs may share the same output.','Inspect the x coordinates. Look for an input paired with two different outputs.','Repeated outputs alone do not break the function rule.'],
 'similarity':['Similar figures have equal corresponding angles and proportional corresponding side lengths.','Find the larger-to-smaller ratio, then apply it to the matching side.','Use corresponding sides and the same scale direction.'],
 'prob-conditional':['Without replacement, drawing an object changes the remaining sample space.','Multiply the first probability by the updated probability for the second draw.','Do not use the original denominator or red count twice.'],
 'linear-models':['Linear cost models have a fixed starting fee and a constant per-unit rate.','Model total = fixed fee + rate × units, subtract the fee, then divide.','Dividing the entire total by the rate ignores the fixed cost.'],
 'fraction-equations':['Multiplying both sides of an equation by a common denominator removes fractions without changing its solution.','Multiply every term by the least common multiple of denominators, distribute, and isolate x.','Multiply the right-hand side too.']
 };
 const prereq={'linear-basic':'expressions','linear-distribute':'linear-basic','function-values':'integers','powers':'integers','power-power':'powers','systems-basic':'linear-basic','systems-multi':'systems-basic','ineq-positive':'linear-basic','ineq-negative':'ineq-positive','fraction-equations':'fractions','similarity':'ratios','prob-conditional':'prob-basic','percent-change':'percent','line-form':'slope','linear-models':'linear-basic','pythagoras':'roots'};
 const find=id=>SKILLS.find(s=>s.id===id);
 const title=['Guided','Independent','Stretch'];
 const N=10, CHECK=6;
 let skill=null,example=null,revealed=0,seen=new Set(),difficulty=0,streak=0,attemptHint=0,exit=false,checkOnly=false;
 // Use smaller or larger values where possible; the independent and stretch
 // formats also differ in the amount of support and (for numeric answers) recall.
 const complexity=z=>[...z.prompt.matchAll(/\d+(?:\.\d+)?/g)].reduce((n,m)=>n+Math.log2(1+Number(m[0])),0);
 function generate(s,d,already){
  let candidates=[];for(let i=0;i<70&&candidates.length<7;i++){let z=s.gen();if(!already.has(signature(z))&&!candidates.some(x=>signature(x)===signature(z)))candidates.push(z)}
  if(!candidates.length)candidates=[s.gen()];
  candidates.sort((a,b)=>complexity(a)-complexity(b));
  let z=d===0?candidates[0]:d===2?candidates.at(-1):pick(candidates);
  already.add(signature(z));write('mq-v4-recent:'+s.id,[...already].slice(-20));return {...z,skillId:s.id,level:s.level};
 }
 function library(skills=[]){
  state.mode='lesson-library';clear();
  app.append(el('div','TRAINING CAMP','label'),el('h2','Learning studio'),el('p','Learn a concept, solve adaptive challenges, then check your understanding without hints.','muted'));
  let row=el('div','','row');row.append(btn('Back to start',home,'exit'),btn('My learning plan',()=>MQCloud.dashboard(),'primary'));app.append(row);
  for(let i=0;i<3;i++){let section=el('section','','dash-card');section.append(el('h3',levels[i]));let grid=el('div','','lesson-grid');SKILLS.filter(s=>s.level===i).forEach(s=>{let b=btn(s.name,()=>open(s.id),'lesson-tile'),stat=skills.find(x=>x.id===s.id);b.append(el('span',stat?.mastered?'Mastered':stat?.n?stat.score+'% independent':s.focus,'muted'));grid.append(b)});section.append(grid);app.append(section)}
 }
 function open(id,review=false){
  skill=find(id);if(!skill)return;checkOnly=!!review;seen=new Set(load('mq-v4-recent:'+id,[]));revealed=0;state.mode='lesson-intro';
  if(checkOnly){clear();app.append(el('h2','Retention check · '+skill.name),el('p','Try four fresh questions without reviewing the concept first. This checks what you remember independently.','muted'));let row=el('div','','row');row.append(btn('Start check',begin,'primary'),btn('Back to learning plan',()=>MQCloud.dashboard(),'exit'));app.append(row);return}
  example=generate(skill,0,seen);concept();
 }
 function concept(){
  clear();let [rule,method,pitfall]=curriculum[skill.id];
  let top=el('div','','row top');top.append(el('div',levels[skill.level]+' · Learning studio','label'),btn('Back to start',home,'exit'));app.append(top,el('h2',skill.name));
  let lesson=el('section','','teach-card');lesson.append(el('h3','The idea'),el('p',rule),el('strong','Your strategy'),el('p',method),el('p','Watch out: '+pitfall,'muted'));app.append(lesson);
  let work=el('section','','dash-card');work.append(el('h3','Explore a worked example'),el('p',example.prompt,'question'));if(example.diagram)work.append(drawDiagram(example));
  if(revealed){let ol=el('ol','','reveal-steps');example.steps.slice(0,revealed).forEach(t=>ol.append(el('li',t)));work.append(ol)}
  if(revealed>=example.steps.length)work.append(el('p','Answer: '+example.answer,'success'));
  let row=el('div','','row');if(revealed<example.steps.length)row.append(btn(revealed?'Reveal next step':'Reveal first step',()=>{revealed++;concept()}));row.append(btn('New example',()=>{example=generate(skill,0,seen);revealed=0;concept()}));work.append(row);app.append(work);
  let actions=el('div','','row actions');actions.append(btn(checkOnly?'Start retention check':'Start adaptive lesson',begin,'primary'),btn('All lessons',()=>library(),'exit'));if(prereq[skill.id])actions.append(btn('Review prerequisite: '+find(prereq[skill.id]).name,()=>open(prereq[skill.id])));app.append(actions);
  app.append(el('p',checkOnly?'Four independent questions. No hints during the check.':'10 questions: six adaptive challenges followed by four independent mastery-check questions.','footnote'));
 }
 function begin(){
  difficulty=0;streak=0;exit=false;state={mode:'play',lesson:true,i:0,answers:[],hint:false,exam:false,showScore:true,started:Date.now(),qs:new Array(checkOnly?4:N),drill:skill.id};prepare();MQCloud.startAttempt();render();
 }
 function isCheck(){return checkOnly||state.i>=CHECK}
 function prepare(){
  attemptHint=0;let d=isCheck()?1:difficulty;let z=generate(skill,d,seen);
  z.lessonPhase=isCheck()?'Check':title[d];z.lessonDifficulty=d;
  state.qs[state.i]=z;state.hint=!isCheck()&&d===0;state.questionStarted=Date.now();
 }
 function adjust(a){
  if(!a.correct||a.hint){streak=0;difficulty=Math.max(0,difficulty-1);return}
  streak++;if(streak>=2){difficulty=Math.min(2,difficulty+1);streak=0}
 }
 // Guided successes, earned with an automatically displayed hint, advance
 // after two correct answers, but always remain assisted in cloud records.
 function guidedAdjust(a){if(a.correct){streak++;if(streak>=2){difficulty=1;streak=0}}else streak=0}
 const normalize=s=>s.trim().replace(/[−–]/g,'-').replace(/\s/g,'').replace(/^\$/,'').replace(/[°%π]$/,'');
 function numericAnswer(s){let t=normalize(s);if(!/^[+-]?\d+(?:\.\d+)?(?:\/[+-]?\d+(?:\.\d+)?)?$/.test(t))return NaN;let [n,d='1']=t.split('/');return Number(n)/Number(d)}
 function typed(z){return z.lessonDifficulty===2&&Number.isFinite(numericAnswer(z.answer))}
 function submit(choice,raw=null){
  if(state.answers[state.i]||exit)return;let z=state.qs[state.i],correct=choice===z.correct;
  MQCloud.recordAnswer({...z,topic:'Lesson · '+z.lessonPhase+' · '+z.topic},choice,raw);let a={choice,correct,hint:state.hint,raw};state.answers.push(a);
  if(!isCheck()){if(z.lessonDifficulty===0)guidedAdjust(a);else adjust(a)}
  render();
 }
 function typedSubmit(z,raw){
  if(!raw.trim())return;
  const input=numericAnswer(raw),expected=numericAnswer(z.answer);
  // Normalize equivalent numeric answers for the DB equality constraint.
  const correct=Number.isFinite(input)&&Math.abs(input-expected)<1e-9;
  submit(correct?z.correct:-1,correct?z.answer:raw.trim().slice(0,120));
 }
 function nextQuestion(){
  if(exit||!state.answers[state.i])return;state.i++;if(state.i>=state.qs.length){MQCloud.finishAttempt('completed');state.mode='result';summary();return}prepare();render();
 }
 function render(){
  clear();let z=state.qs[state.i],a=state.answers[state.i],check=isCheck(),phase=z.lessonPhase;
  let top=el('div','','row top');top.append(el('div',skill.name+' · '+(state.i+1)+' of '+state.qs.length+' ('+countCorrect()+' correct)','score'),btn('End & return home',()=>{exit=true;render()},'exit'));app.append(top);
  let bar=el('div','','bar'),fill=el('div');fill.style.width=100*state.answers.length/state.qs.length+'%';bar.append(fill);app.append(bar,el('div',check?'MASTERY CHECK · No hints':phase.toUpperCase()+' · Adaptive practice','label'));
  if(exit){let box=el('div','','exit-confirm');box.append(el('p','End this lesson? Your answered questions will be saved.'));let row=el('div','','row');row.append(btn('End lesson',()=>{MQCloud.finishAttempt('ended_early');home()},'primary'),btn('Keep learning',()=>{exit=false;render()}));box.append(row);app.append(box)}
  let sideNeeded=z.diagram||a,work=el('div','','workspace'+(sideNeeded?' with-side':'')+(z.diagram?' has-geometry':'')),left=el('div');left.append(el('div',z.prompt,'question'));
  if(z.lessonDifficulty===0&&!check&&!a)left.append(el('p','Try this strategy: '+z.hint,'guide-hint'));
  if(typed(z)&&!a){let form=el('form','','row typed-answer'),input=el('input');input.type='text';input.inputMode='text';input.placeholder='Enter a number or fraction';input.maxLength=120;input.required=true;input.setAttribute('aria-label','Your answer');let go=el('button','Submit answer','primary');go.type='submit';input.disabled=go.disabled=exit;form.append(input,go);form.onsubmit=e=>{e.preventDefault();typedSubmit(z,input.value)};left.append(el('p','Stretch: solve without answer choices. Enter a number or fraction; omit units.','muted'),form)}
  else if(typed(z)&&a){left.append(el('p','Your answer: '+a.raw),el('p','Correct answer: '+z.answer,'success'))}
  else z.options.forEach((v,j)=>{let b=btn('ABCD'[j]+'. '+v,()=>submit(j),'option');b.disabled=!!a||exit;if(a){if(j===z.correct)b.classList.add('good');else if(j===a.choice)b.classList.add('bad')}left.append(b)});
  if(a){left.append(el('p',a.correct?(a.hint?'✓ Correct with support!':'✓ Correct independently!'):'Not quite — review the steps, then try a new problem.',a.correct?'success':'error'));if(!check&&difficulty!==z.lessonDifficulty)left.append(el('p',difficulty>z.lessonDifficulty?'Level up! Less support on the next challenge.':'Let’s slow down and rebuild the skill.','muted'));let b=btn(state.i===state.qs.length-1?'See lesson results':'Next challenge →',nextQuestion,'primary');b.disabled=exit;left.append(b)}
  else if(!check){if(attemptHint>=1)left.append(el('p',curriculum[skill.id][1],'guide-hint'));if(attemptHint>=2)left.append(el('p','Think about: '+z.hint+' '+curriculum[skill.id][2],'guide-hint'));if(attemptHint<2){let b=btn(attemptHint?'💡 One more hint':'💡 Get a hint',()=>{if(exit)return;state.hint=true;attemptHint++;render()},'hint');b.disabled=exit;left.append(b)}}
  work.append(left);if(sideNeeded){let side=el('aside','','side');if(z.diagram)side.append(drawDiagram(z));if(a)side.append(solution(z));work.append(side)}app.append(work);MQCloud.renderSyncBar();
 }
 function summary(){
  clear();let checks=state.answers.slice(checkOnly?0:CHECK),ind=checks.filter(a=>a.correct&&!a.hint).length,total=state.answers.length,correct=countCorrect(),indAll=state.answers.filter(a=>a.correct&&!a.hint).length;
  app.append(el('div',skill.name+' · Lesson completed','label'),el('h2',ind===4?'🎉 Mastery check passed!':'🌱 Keep building this skill'),el('p',ind===4?'Excellent independent work. Return another day to confirm lasting mastery.':'Review the example and practice again; every attempt helps identify what to work on.'));
  let stats=el('div','','stats');stats.append(el('div',correct+'/'+total+' correct'),el('div',indAll+'/'+total+' independently correct'),el('div',ind+'/4 mastery check'));app.append(stats,el('p','A perfect four-question check is a lesson milestone. Overall skill mastery also requires independent success on at least two dates.','footnote'));
  let row=el('div','','row actions');row.append(btn('View updated learning plan',()=>MQCloud.dashboard(),'primary'),btn('Try another lesson',()=>open(skill.id)),btn('Back to start',home,'exit'));app.append(row);MQCloud.renderSyncBar();
 }
 return {library,open,curriculum,generate,begin,submit,nextQuestion,typedSubmit};
})();
