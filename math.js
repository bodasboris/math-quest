/* Math Quest V5: deterministic math parsing, free-response answers and scratchpad.
   No eval, external AI service or transmission of scratchpad text by this app. */
const MQMath=(()=>{
 const modeKey='mq-answer-mode-v5';
 const mode=()=>load(modeKey,'choice')==='typed'?'typed':'choice';
 function modePicker(){let box=el('div','','answer-mode');let label=el('label','Answer format');let select=el('select');select.setAttribute('aria-label','Answer format');for(let [v,t] of [['choice','Multiple choice'],['typed','Type my answer (no choices)']]){let o=el('option',t);o.value=v;select.append(o)}select.value=mode();select.onchange=()=>write(modeKey,select.value);label.append(select);box.append(label);return box}
 const norm=s=>String(s).replace(/²/g,'^2').replace(/³/g,'^3').normalize('NFKC').toLowerCase().replace(/[−–—]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/π/g,'pi').replace(/\u00b2/g,'^2').replace(/\u00b3/g,'^3').replace(/²/g,'^2').replace(/³/g,'^3').replace(/√\s*(\d+(?:\.\d+)?)/g,'sqrt($1)').trim();
 const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8;
 // Affine expressions in x, y and m, plus scalar arithmetic, powers and roots.
 const zero=()=>[0,0,0,0], C=n=>[n,0,0,0], scalar=v=>v.slice(1).every(x=>x===0), plus=(a,b)=>a.map((v,i)=>v+b[i]), scale=(a,n)=>a.map(v=>v*n);
 function expr(raw){
  try{
   let s=norm(String(raw).replace(/²/g,'^2').replace(/³/g,'^3')), ts=s.match(/\d+(?:\.\d*)?|\.\d+|sqrt|pi|[xym()+*/^-]/g)||[];
   if(!s||s.length>240||ts.length>130||ts.join('')!==s.replace(/\s+/g,''))return null;
   let i=0;const peek=()=>ts[i], take=()=>ts[i++];
   function atom(){let t=take();if(t==='('){let a=sum();if(take()!==')')throw 0;return a}if(t==='sqrt'){if(take()!=='(')throw 0;let a=sum();if(take()!==')'||!scalar(a)||a[0]<0)throw 0;return C(Math.sqrt(a[0]))}if(t==='pi')return C(Math.PI);if(['x','y','m'].includes(t)){let v=zero();v['xym'.indexOf(t)+1]=1;return v}if(t&&/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t))return C(Number(t));throw 0}
   function power(){let a=atom();if(peek()==='^'){take();let b=unary();if(!scalar(b)||Math.abs(b[0])>100)throw 0;if(b[0]===0)return C(1);if(b[0]===1)return a;if(!scalar(a))throw 0;return C(a[0]**b[0])}return a}
   function unary(){let t=peek();if(t==='+'||t==='-'){take();return scale(unary(),t==='-'?-1:1)}return power()}
   function product(){let a=unary();while(i<ts.length){let t=peek(),implicit=t==='('||t==='sqrt'||t==='pi'||['x','y','m'].includes(t);if(t!=='*'&&t!=='/'&&!implicit)break;if(!implicit)take();let b=unary();if(t==='/'){if(!scalar(b)||b[0]===0)throw 0;a=scale(a,1/b[0])}else if(scalar(a))a=scale(b,a[0]);else if(scalar(b))a=scale(a,b[0]);else throw 0}return a}
   function sum(){let a=product();while(peek()==='+'||peek()==='-'){let t=take(),b=product();a=plus(a,scale(b,t==='-'?-1:1))}return a}
   let v=sum();return i===ts.length&&v.every(Number.isFinite)?v:null
  }catch{return null}
 }
 const sameVec=(a,b)=>!!a&&!!b&&a.every((v,i)=>close(v,b[i]));
 function relation(s){let p=norm(s).split(/(<=|>=|=|<|>)/);if(p.length!==3)return null;let a=expr(p[0]),b=expr(p[2]);return a&&b?{v:plus(a,scale(b,-1)),op:p[1]}:null}
 const reverse={'<':'>','>':'<','<=':'>=','>=':'<=','=':'='};
 function sameRelation(a,b){if(!a||!b)return null;let k=a.v.findIndex((v,i)=>i>0&&!close(v,0));if(k<0||close(b.v[k],0))return false;let r=b.v[k]/a.v[k];return sameVec(scale(a.v,r),b.v)&&(r<0?reverse[a.op]:a.op)===b.op}
 function truth(r){if(!r||!scalar(r.v))return null;let n=r.v[0];return r.op==='='?close(n,0):r.op==='<'?n<0:r.op==='>'?n>0:r.op==='<='?n<=0:n>=0}
 const num=s=>{let t=norm(s).replace(/^\$/,'').replace(/(?:degrees?|°|%|\*?pi)$/,'').trim();if(t.includes(',')&&!/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(t))return NaN;t=t.replace(/,/g,'');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:\s*\/\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+))?$/.test(t))return NaN;let v=expr(t);return v&&scalar(v)?v[0]:NaN};
 function pair(s){let m=norm(s).match(/^\(?\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)?$/);return m?m.slice(1).map(Number):null}
 function interval(s){let m=norm(s).match(/^\(?\s*(\d+)\s*(?:and|,|\s+|-)\s*(\d+)\s*\)?$/);return m?m.slice(1).map(Number):null}
 function sci(s){let t=norm(s).replace(/\s+/g,'').replace(/x(?=10\^)/g,'*');let m=t.match(/^([+-]?\d+(?:\.\d+)?)(?:\*?10\^\(?([+-]?\d+)\)?|e([+-]?\d+))$/);return m&&Number(m[1])>=1&&Number(m[1])<10?[Number(m[1]),Number(m[2]??m[3])]:null}
 const samePair=(a,b)=>!!a&&!!b&&a.every((v,i)=>close(v,b[i]));
 function typedQuestion(q){
  if(q.skillId==='function-rule'){
   let ps=[...q.answer.matchAll(/\((-?\d+|−\d+),\s*(-?\d+|−\d+)\)/g)];if(ps.length===2){
    let x=Number(ps[0][1].replace('−','-')),y=Number(ps[0][2].replace('−','-')),z=Number(ps[1][2].replace('−','-')),other=x+1;
    let prompt='A relation contains '+point(x,y)+', '+point(other,y)+', and '+point(x,z)+'. Which input has more than one output?';
    return {...q,prompt,answer:fmt(x),options:[fmt(x),fmt(other),fmt(x-1),fmt(x+2)],correct:0,hint:'Compare the first coordinate of each pair.',steps:['The input '+fmt(x)+' is paired with both '+fmt(y)+' and '+fmt(z)+'.','That input has more than one output, so the relation is not a function.']};
   }
  }
  if(q.skillId==='line-form')return {...q,prompt:q.prompt.replace('Which equation has','Write the equation with')};
  return q
 }
 function format(q){let id=q.skillId;if(id==='expressions')return 'Enter a simplified expression, e.g. 3x - 5';if(id==='ineq-positive'||id==='ineq-negative')return 'Enter an inequality, e.g. x <= 3';if(id==='reflection')return 'Enter coordinates, e.g. (2, -3)';if(id==='roots')return 'Enter two integers, e.g. 4, 5';if(id==='line-form')return 'Enter an equation, e.g. y = 2x + 1';if(id==='scientific')return 'Enter scientific notation, e.g. 1.2e-3 or 1.2*10^-3';return 'Enter a number or fraction; units optional'}
 function matches(q,raw){let s=String(raw).trim();if(!s)return false;
  const e=q.answer,id=q.skillId; if(norm(s).replace(/\s/g,'')===norm(e).replace(/\s/g,''))return true;
  if(id==='reflection')return samePair(pair(s),pair(e));
  if(id==='roots')return samePair(interval(s),interval(e));
  if(id==='scientific')return samePair(sci(s),sci(e));
  if(['ineq-positive','ineq-negative','line-form'].includes(id))return sameRelation(relation(e),relation(s))===true;
  if(id==='expressions'){let t=norm(s).replace(/\s/g,'');if(!/^(?:[+-]?(?:\d+(?:\.\d+)?)?x(?:[+-]\d+(?:\.\d+)?)?|[+-]?\d+(?:\.\d+)?[+-](?:\d+(?:\.\d+)?)?x)$/.test(t))return false;return sameVec(expr(s),expr(e))}
  if(['linear-basic','linear-distribute','fraction-equations','systems-basic','systems-multi','function-values','function-rule'].includes(id))s=s.replace(/^\s*[xy]\s*=\s*/i,'');
  return close(num(s),num(e))
 }
 function mathKeys(input,onEdit,disabled=false){let row=el('div','','math-keys');for(let symbol of ['x','−','×','÷','(',')','=','<','>','^','π',',']){let b=btn(symbol,()=>{if(disabled)return;let a=input.selectionStart??input.value.length,z=input.selectionEnd??a;input.value=input.value.slice(0,a)+symbol+input.value.slice(z);if(input.focus)input.focus();if(input.setSelectionRange)input.setSelectionRange(a+symbol.length,a+symbol.length);onEdit()},'math-key');b.disabled=disabled;b.setAttribute('aria-label','Insert '+symbol);row.append(b)}return row}
 function answerForm(q,onAnswer,disabled=false){let form=el('form','','typed-answer');let label=el('label',format(q),'muted'),input=el('input');input.type='text';input.autocomplete='off';input.autocapitalize='off';input.spellcheck=false;input.maxLength=160;input.required=true;input.setAttribute('aria-label','Your answer');input.placeholder='Your answer';if(!state.answerDraft)state.answerDraft={};input.value=state.answerDraft[state.i]||'';input.oninput=()=>state.answerDraft[state.i]=input.value;let go=el('button','Submit answer','primary');go.type='submit';input.disabled=go.disabled=disabled;label.append(input);form.append(label,mathKeys(input,()=>state.answerDraft[state.i]=input.value,disabled),go);form.onsubmit=e=>{e.preventDefault();if(input.value.trim())onAnswer(input.value.trim())};return form}
 // Convert common spoken math words to symbols; retain original utterance for editing.
 const ones={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
 const word='(?:'+Object.keys(ones).join('|')+'|hundred|thousand)';
 function numberWords(s){return s.replace(new RegExp('\\b'+word+'(?:[ -]+(?:and[ -]+)?'+word+')*\\b','g'),m=>{let sum=0,n=0;for(let w of m.split(/[ -]+/)){if(w==='and')continue;if(w==='hundred')n=(n||1)*100;else if(w==='thousand'){sum+=(n||1)*1000;n=0}else n+=ones[w]||0}return String(sum+n)})}
 function spoken(s){
  s=String(s).toLowerCase().replace(/²/g,'^2').replace(/³/g,'^3').replace(/\b(?:first|second|third|\d+(?:st|nd|rd|th))\b/g,' ; ');
  s=numberWords(s).replace(/\bmultiply\s+(.+?)\s+by\b/g,'$1 * ').replace(/\bdivide\s+(.+?)\s+by\b/g,'$1 / ').replace(/\b(?:greater than or equal to)\b/g,' >= ').replace(/\b(?:less than or equal to)\b/g,' <= ').replace(/\b(?:is equal to|equals to|equal to|is equal|equals|equal|is)\b/g,' = ').replace(/\b(?:greater than)\b/g,' > ').replace(/\b(?:less than)\b/g,' < ').replace(/\b(?:multiplied by|times)\b/g,' * ').replace(/\b(?:divided by|over)\b/g,' / ').replace(/\b(?:negative|minus)\b/g,' - ').replace(/\b(?:positive|plus)\b/g,' + ').replace(/\b(?:open parenthesis|left parenthesis|open parentheses)\b/g,' ( ').replace(/\b(?:close parenthesis|right parenthesis|close parentheses)\b/g,' ) ').replace(/\b(?:squared)\b/g,' ^2 ').replace(/\b(?:cubed)\b/g,' ^3 ').replace(/\b(?:to the power of|power of)\b/g,' ^ ').replace(/\bpoint\b/g,'.').replace(/\bex\b/g,'x').replace(/\bwhy\b/g,'y').replace(/\b(?:square root of)\b/g,'sqrt ');
  s=norm(s);let tokens=s.match(/\d+(?:\.\d*)?|\.\d+|[a-z]+|<=|>=|[=<>+*/^()-]|[^\s]/g)||[],chunks=[],buf=[];
  const flush=()=>{if(buf.length){let z=buf.join(' ').replace(/(\d)\s+([xym])/g,'$1$2').replace(/-\s+(?=\d)/g,'-');if(/[\dxy]/.test(z))chunks.push(z);buf=[]}};
  for(let t of tokens){if(/^(?:\d+(?:\.\d*)?|\.\d+|[xym]|sqrt|pi|<=|>=|[=<>+*/^()-])$/.test(t))buf.push(t);else flush()}flush();
  return chunks.filter(c=>/[=<>+*/^]/.test(c)||/\d\s*-\s*\d/.test(c)||expr(c)!==null&&chunks.length===1);
 }
 function source(q){let p=q.prompt.replace(/\.$/,'');if(/^Solve /i.test(p)&&!p.includes(' and '))return {rel:relation(p.replace(/^Solve /i,''))};if(/^(Simplify|Calculate|Compute) /i.test(p))return {expr:expr(p.replace(/^(Simplify|Calculate|Compute) /i,''))};let r=relation(p);return r?{rel:r}:{}}
 function checkLine(line,q){
  let s=norm(line),origin=source(q),parts=s.split('=');
  if(parts.length>2&&!/[<>]/.test(s)){let a=parts.map(expr);if(a.some(v=>!v))return 'unknown';let result=true;for(let i=1;i<a.length;i++)result=result&&sameVec(a[i-1],a[i]);return result?'checked':'wrong'}
  let r=relation(s);
  if(r){let t=truth(r);if(t!==null)return t?'checked':'wrong';
   if(origin.rel&&!scalar(origin.rel.v)){let shared=r.v.slice(1).some((v,i)=>!close(v,0)&&!close(origin.rel.v[i+1],0));if(shared){let ok=sameRelation(origin.rel,r);return ok?'checked':'wrong'}}
   if(origin.expr&&r.op==='='){let sides=s.split('=');if(sides.length===2){let l=expr(sides[0]),rr=expr(sides[1]);if(l&&rr)return sameVec(l,rr)?'checked':'wrong'}}
   return 'unknown'
  }
  let v=expr(s);if(v&&origin.expr&&!scalar(v)&&!scalar(origin.expr))return sameVec(v,origin.expr)?'checked':'wrong';
  return 'unknown'
 }
 function analyze(raw,q,check=true){let lines=String(raw).split(/\n|;/).flatMap(s=>spoken(s));if(!lines.length)lines=[String(raw).trim()];return lines.map(line=>({line,status:check?checkLine(line,q):'unknown'}))}
 let recognition=null;
 function stopVoice(){if(recognition){try{recognition.abort()}catch{}recognition=null}}
 function scratch(q,{check=true,disabled=false,allowCheck=false,onEnable=null}={}){
  if(!state.scratch)state.scratch={};let rec=state.scratch[state.i]||(state.scratch[state.i]={entries:[],draft:''});let box=el('section','','scratchpad');
  let h=el('h3','Scratchpad');box.append(h,el('p',check?'Work it out here. Yellow means a detected math error; unverified steps are not graded.':'Work it out here. Step checking is off for independent assessment.','scratch-note'));
  if(allowCheck&&!check&&!disabled)box.append(btn('Enable yellow feedback (counts as help)',()=>{rec.entries.forEach(entry=>entry.lines=analyze(entry.raw,q,true));state.scratchHelp=true;onEnable?.()},'scratch-enable'));
  let list=el('div','','scratch-lines');list.setAttribute('aria-live','polite');let form=el('form','','scratch-form'),draft=el('textarea');draft.rows=2;draft.maxLength=400;draft.value=rec.draft;draft.placeholder='Type a step, e.g. -7 × 2 = -14';draft.setAttribute('aria-label','Scratchpad step');draft.oninput=()=>rec.draft=draft.value;draft.disabled=disabled;
  let buttons=el('div','','scratch-actions'),add=el('button','Add step','primary');add.type='submit';add.disabled=disabled;buttons.append(add);
  let voiceStatus=el('p','','scratch-note');voiceStatus.setAttribute('role','status');
  function repaint(){list.replaceChildren();rec.entries.forEach((entry,index)=>{let block=el('div','','scratch-entry'),lines=el('div','','scratch-math');entry.lines.forEach(item=>{let row=el('div',item.line.replace(/\*/g,' × '),'scratch-line'+(item.status==='wrong'?' scratch-wrong':''));if(item.status==='unknown'&&check)row.append(el('span','Unverified','scratch-tag'));lines.append(row)});block.append(lines);
    if(!disabled){let edit=btn('Edit',()=>{rec.draft=entry.raw;draft.value=entry.raw;rec.entries.splice(index,1);repaint();if(draft.focus)draft.focus()},'scratch-edit');let del=btn('Remove',()=>{rec.entries.splice(index,1);repaint()},'scratch-edit');let tools=el('div','','scratch-entry-actions');tools.append(edit,del);block.append(tools)}list.append(block)})}
  function commit(){let raw=draft.value.trim();if(!raw||disabled)return;let lines=analyze(raw,q,check);if(lines.some(l=>l.status==='wrong'))state.scratchHelp=true;rec.entries.push({raw,lines});if(rec.entries.length>40)rec.entries.shift();rec.draft='';draft.value='';repaint()}
  form.onsubmit=e=>{e.preventDefault();commit()};
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(Speech&&!disabled){let voice=btn('🎙 Speak step',()=>{
    if(recognition){stopVoice();voice.textContent='🎙 Speak step';voiceStatus.textContent='Stopped.';return}
    let r=new Speech();recognition=r;r.lang='en-US';r.interimResults=false;r.continuous=false;
       voice.textContent='Stop listening';voiceStatus.textContent='Listening… say the math step.';
    r.onresult=e=>{if(recognition!==r)return;let words=Array.from(e.results).map(x=>x[0].transcript).join(' ');draft.value=(draft.value.trim()?draft.value+'\n':'')+words;rec.draft=draft.value;voiceStatus.textContent='Check the transcription, then tap Add step.'};
    r.onerror=e=>{if(recognition===r)voiceStatus.textContent='Speech unavailable ('+e.error+'). Type the step or use your keyboard microphone.'};
    r.onend=()=>{if(recognition===r){recognition=null;voice.textContent='🎙 Speak step';if(voiceStatus.textContent.startsWith('Listening'))voiceStatus.textContent='No speech captured. Try again.'}};
    try{r.start()}catch{stopVoice();voice.textContent='🎙 Speak step';voiceStatus.textContent='Speech unavailable. Use typing or keyboard dictation.'}
   });buttons.append(voice);box.append(el('p','Voice is optional. Your browser may use its speech service; the app does not record or upload audio.','scratch-note'))}
  else if(!disabled)box.append(el('p','Voice: use the microphone on your phone keyboard if browser dictation is unavailable.','scratch-note'));
  form.append(draft,mathKeys(draft,()=>rec.draft=draft.value,disabled),buttons,voiceStatus);box.append(list);if(!disabled)box.append(form);repaint();return box
 }
 return {mode,modePicker,expr,relation,matches,typedQuestion,format,answerForm,num,analyze,spoken,scratch,stopVoice};
})();
