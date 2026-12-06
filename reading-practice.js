'use strict';
(() => {
 const $=id=>document.getElementById(id), NS='engl010-reading-five-student-v1:';
 const params=new URLSearchParams(location.search), collectionId=params.get('collection');
 let currentCollection=null, tests=[], active=null, state=null, tick=null, lastFlag=-1, vocabTest=null, vocabIndex=0, vocabKnown={}, passageView='text';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n;};
 function shuffle(n){const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function fresh(test,firstScore=null){return {version:1,answers:{},flags:{},order:test.questions.map(q=>shuffle(q.options.length)),deadline:Date.now()+1200000,submitted:false,firstScore};}
 const storageKey=test=>NS+test.id+(test.revision?':r'+test.revision:'');
 const validAnswer=(q,value)=>q.type==='text'?typeof value==='string'&&value.length<=1000:q.type==='multi'?Array.isArray(value)&&new Set(value).size===value.length&&value.every(v=>Number.isInteger(v)&&v>=0&&v<q.options.length):Number.isInteger(value)&&value>=0&&value<q.options.length;
 const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/[“”"']/g,'').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
 const correct=(q,value)=>q.type==='text'?(q.acceptedAnswers||[q.answer]).some(answer=>normalize(answer)===normalize(value)):q.type==='multi'?Array.isArray(value)&&value.length===q.keys.length&&q.keys.every(k=>value.includes(k)):value===q.key;
 function read(test){try{const s=JSON.parse(localStorage.getItem(storageKey(test)));if(s?.version===1&&Number.isFinite(s.deadline)&&s.answers&&s.flags&&typeof s.submitted==='boolean'&&s.order?.length===test.questions.length&&s.order.every((a,i)=>Array.isArray(a)&&a.length===test.questions[i].options.length&&new Set(a).size===a.length&&a.every(v=>Number.isInteger(v)&&v>=0&&v<a.length))&&Object.entries(s.answers).every(([i,v])=>test.questions[i]&&validAnswer(test.questions[i],v)))return s;}catch(_){}return null;}
 function save(){try{localStorage.setItem(storageKey(active),JSON.stringify(state));}catch(_){$('examSave').textContent='This browser could not save progress. Keep this page open to complete your attempt.';}}
 const submitted=i=>!!state&&(state.submitted||!!(active?.passages&&state.explorerSections?.[window.explorerSectionKey(i)]));
 const visibleQuestions=()=>active.questions.map((_,i)=>i).filter(i=>!active.passages||window.explorerVisible(i));
 function score(){return active.questions.filter((q,i)=>correct(q,state.answers[i])).length;}
 function menu(){window.explorerClose?.();clearInterval(tick);active=null;state=null;$('practiceMenu').hidden=false;$('practiceExam').hidden=true;$('practiceVocabulary').hidden=true;const box=$('practiceTests');box.replaceChildren();tests.forEach(t=>{const s=read(t);const status=s?.submitted?'Submitted: '+s.score+'/'+t.questions.length:s?(s.deadline<=Date.now()?'Time expired · view result':Object.keys(s.answers).length+'/'+t.questions.length+' answered · resume'):'Start · 20 minutes';const card=el('div',undefined,'panel card');card.append(el('strong',t.label||'Reading '+(t.number??t.id)));if(t.passages){card.append(el('small',t.questions.filter(q=>t.passages[q.passage]?.part!=='vocabulary').length+' comprehension questions'),el('small',t.questions.filter(q=>t.passages[q.passage]?.part==='vocabulary').length+' vocabulary items'));}else card.append(el('small',t.questions.length+' questions · '+t.vocabulary.length+' vocabulary items'));const links=el('div',undefined,'reading-controls');links.append(btn(status,()=>open(t)));if(t.vocabulary.length)links.append(btn('Vocabulary',()=>vocab(t)));card.append(links);box.append(card);});window.scrollTo(0,0);}

 function passageDiagram(diagram) {
  const figure = el('figure');
  if (diagram.crop) {
   const svgNS = 'http://www.w3.org/2000/svg';
   const crop = document.createElementNS(svgNS, 'svg');
   const image = document.createElementNS(svgNS, 'image');
   const [,, width, height] = diagram.crop;
   const scale = Math.min(1, 260 / height);
   crop.setAttribute('viewBox', diagram.crop.join(' '));
   crop.setAttribute('width', String(Math.round(width * scale)));
   crop.setAttribute('height', String(Math.round(height * scale)));
   crop.setAttribute('role', 'img');
   crop.setAttribute('aria-label', diagram.alt || diagram.caption);
   crop.style.cssText = 'display:block;max-width:100%;height:auto;overflow:hidden';
   image.setAttribute('href', diagram.image);
   image.setAttribute('width', diagram.sourceSize[0]);
   image.setAttribute('height', diagram.sourceSize[1]);
   crop.append(image);
   figure.append(crop);
  } else {
   const image = el('img');
   image.src = diagram.image;
   image.alt = diagram.alt || diagram.caption;
   figure.append(image);
  }
  if (diagram.caption) figure.append(el('figcaption', diagram.caption));
  return figure;
 }
 function renderPassageText(test) {
  const box = $('examPassage');
  box.replaceChildren();
  if (test.passages) return;

  const anchors = test.sourceLines ? window.readingSourceText(box, test.sourceLines) : test.paragraphs.map((text, index) => {
   const paragraph = el('div', undefined, 'exam-paragraph');
   paragraph.append(el('span', 'Paragraph ' + (index + 1), 'paragraph-number'));
   const parts = text.split('\n');
   if (parts.length > 1) paragraph.append(el('h3', parts.shift()));
   paragraph.append(el('p', parts.join(' ')));
   box.append(paragraph);
   return paragraph;
  });

  window.readingPassageTargets(box, test.questions);
  const lastFigure = new Map();
  for (const diagram of test.diagrams || []) {
   const anchor = anchors[test.sourceLines ? diagram.afterLine : diagram.afterParagraph];
   const figure = passageDiagram(diagram);
   if (anchor) {
    (lastFigure.get(anchor) || anchor).after(figure);
    lastFigure.set(anchor, figure);
   } else {
    box.append(figure);
   }
  }
 }
 const readingPath=(test,suffix='')=>[currentCollection?.exam,currentCollection?.title,test.label||(test.passages&&test.title)||'Reading '+(test.number??test.id),suffix].filter(Boolean).join(' · ');
 function open(test,restart=false){window.explorerClose?.();clearInterval(tick);active=test;const previous=read(test);state=restart?fresh(test,previous?.firstScore??null):previous||fresh(test);lastFlag=-1;$('examSave').textContent='';$('practiceMenu').hidden=true;$('practiceVocabulary').hidden=true;$('practiceExam').hidden=false;$('examTitle').textContent=readingPath(test);$('examWarning').textContent='';renderPassageText(test);$('examPassageImage').replaceChildren();(test.sourceImages||[]).forEach((src,i)=>{const image=el('img');image.src=src;image.alt='Original passage page '+(i+1)+' with printed line numbers';image.onerror=()=>{if(active===test){setPassageView('text');$('passageViewNote').textContent='The page image could not be loaded. Text view is available.';}};$('examPassageImage').append(image);});if(test.passages)window.explorerOpen(test,{state:()=>state,changed:()=>{save();render();},submitted,answer:(i,value)=>{if(!current(i))return;if(value===undefined)delete state.answers[i];else state.answers[i]=value;save();progress();},correct});passageView='image';if(!test.sourceImages?.length&&!test.passages)passageView='text';setPassageView(passageView,false);save();render();timer();tick=setInterval(timer,250);window.scrollTo(0,0);if(test.passages&&state.explorerPart==='vocabulary')requestAnimationFrame(()=>document.getElementById('explorerActivities')?.scrollIntoView({block:'start'}));$('examPassagePanel').scrollTop=0;}
 function timer(){if(!state||state.submitted){if(state)$('examTimer').textContent='Submitted';clearInterval(tick);return;}const seconds=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));$('examTimer').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');$('examTimer').classList.toggle('urgent',seconds<=300);if(seconds<=300&&!$('examWarning').textContent)$('examWarning').textContent='Five minutes or less remaining. Check your unanswered and flagged questions.';if(!seconds)submit(true);}
 function setPassageView(view,redraw=true){passageView=view;$('examPassageImage').hidden=view!=='image';$('examPassage').hidden=view!=='text';$('passageImageButton').setAttribute('aria-pressed',String(view==='image'));$('passageTextButton').setAttribute('aria-pressed',String(view==='text'));$('passageImageButton').disabled=!active?.sourceImages?.length&&!active?.passages;$('passageViewNote').textContent='';try{localStorage.setItem('engl010-passage-view',view);}catch(_){}if(active?.passages&&state.explorerPart==='vocabulary'){$('examPassageImage').hidden=true;$('examPassage').hidden=true;}if(redraw&&active)render();}
 $('passageImageButton').onclick=()=>setPassageView('image');$('passageTextButton').onclick=()=>setPassageView('text');
 function current(i){if(state&&!state.submitted&&Date.now()>=state.deadline){submit(true);return false;}return !!state&&!submitted(i);}
 function progress(){const n=Object.keys(state.answers).length;$('examProgressLabel').textContent=n+' of '+active.questions.length+' answered';$('examProgress').max=active.questions.length;$('examProgress').value=n;const nav=$('examNav');nav.replaceChildren();active.questions.forEach((q,i)=>{if(active.passages&&!window.explorerVisible(i))return;const b=btn(String(i+1)+(state.flags[i]?' · Flag':''),()=>go(i),state.flags[i]?'flagged':state.answers[i]!==undefined?'answered-nav':'');b.setAttribute('aria-label','Question '+(i+1)+(state.flags[i]?', flagged':'')+(state.answers[i]!==undefined?', answered':', unanswered'));nav.append(b);});$('examNextFlag').disabled=!Object.values(state.flags).some(Boolean);if(active.passages)window.explorerRefresh();}
 function go(i){lastFlag=i;if(active.passages)window.explorerShowContext(active.questions[i].passage);const n=$('exam-q-'+i);n.scrollIntoView({block:'start'});n.focus({preventScroll:true});}
 function render(){const box=$('examQuestions');box.replaceChildren();active.questions.forEach((q,i)=>{if(active.passages&&!window.explorerVisible(i))return;const field=el('fieldset',undefined,'exam-question');field.id='exam-q-'+i;field.tabIndex=-1;const legend=window.readingQuestionText(el('legend'),(i+1)+'. '+(passageView==='image'&&q.sourceStem?q.sourceStem:q.stem),q.target);field.append(legend);if(passageView==='text'&&q.reference)field.append(el('p','Refer to paragraph '+q.reference+'.','muted'));if(passageView==='text'&&q.quote)field.append(el('blockquote',q.quote,'exam-quote'));const flagLabel=()=>active.passages&&state.explorerPart==='vocabulary'?(state.flags[i]?'Flagged':'Flag'):(state.flags[i]?'Flagged · remove flag':'Flag question');const flag=btn(flagLabel(),()=>{state.flags[i]=!state.flags[i];save();flag.textContent=flagLabel();flag.setAttribute('aria-pressed',String(!!state.flags[i]));progress();},'flag-button');flag.setAttribute('aria-pressed',String(!!state.flags[i]));flag.setAttribute('aria-label','Flag question '+(i+1));field.append(flag);const choices=el('div',undefined,'exam-choices');const gap=active.passages&&window.explorerGap(legend,choices,q,i);if(!gap)state.order[i].forEach((oi,pos)=>{const option=q.options[oi],label=el('label',undefined,'exam-choice'),input=el('input');input.type=q.type==='multi'?'checkbox':'radio';input.name='reading-question-'+i;input.value=String(oi);input.checked=q.type==='multi'?(state.answers[i]||[]).includes(oi):state.answers[i]===oi;input.disabled=submitted(i);input.onchange=()=>{if(!current(i))return;if(q.type==='multi'){const values=[...field.querySelectorAll('input:checked')].map(n=>Number(n.value));if(values.length)state.answers[i]=values;else delete state.answers[i];}else state.answers[i]=oi;save();progress();};label.append(input,el('b',String.fromCharCode(65+pos)));const content=el('span');if(option.image){const img=el('img');img.src=option.image;img.alt='Picture '+String.fromCharCode(65+pos);content.append(img);}else content.textContent=option.text;label.append(content);if(submitted(i)){if((q.keys||[q.key]).includes(oi)){label.classList.add('correct');content.append(el('strong',' · Correct answer'));}else if(q.type==='multi'?(state.answers[i]||[]).includes(oi):state.answers[i]===oi){label.classList.add('wrong');content.append(el('strong',' · Your answer'));}}choices.append(label);});
if(active.passages){const intro=window.explorerActivityHeader(q,i);if(intro)box.append(intro);window.explorerQuestionExtras(field,q);}
if(q.type==='text'){const label=el('label','Answer '),input=el('input');input.type='text';input.className='explorer-answer';input.value=state.answers[i]||'';input.disabled=submitted(i);input.autocomplete='off';input.maxLength=1000;input.oninput=()=>{if(!current(i))return;if(input.value.trim())state.answers[i]=input.value;else delete state.answers[i];save();progress();};label.append(input);choices.append(label);if(submitted(i))choices.append(el('p','Correct answer: '+q.answer,'feedback'));}
field.append(choices);if(submitted(i))field.append(el('p',correct(q,state.answers[i])?'Correct.':state.answers[i]===undefined?'Unanswered. The correct answer is marked above.':'Review the passage and the correct answer marked above.','feedback'));box.append(field);});progress();const visible=visibleQuestions(),partSubmitted=visible.length>0&&visible.every(submitted);$('examSubmit').hidden=partSubmitted;$('examRetry').hidden=!state.submitted;$('examResult').replaceChildren();$('examVocabulary').replaceChildren();if(active.passages&&partSubmitted){$('examResult').className='result';$('examResult').append(el('h2',window.explorerSectionTitle()),el('p','Score: '+visible.filter(i=>correct(active.questions[i],state.answers[i])).length+' / '+visible.length+'.'),el('p','This part has been submitted. Review the feedback below.'));}if(state.submitted){$('examResult').className='result';$('examResult').append(el('h2',active.title),el('p',(active.passages?'Overall result. ':'')+(state.expired?'Time is up. Answers were submitted automatically. ':'')+'Score: '+state.score+' / '+active.questions.length+'.'),el('p','First attempt: '+state.firstScore+' / '+active.questions.length+'.'));const details=el('details');details.append(el('summary','Vocabulary review'));const wrap=el('div',undefined,'table-scroll'),table=el('table',undefined,'vocab-table'),head=el('tr');['Word / phrase','Meaning in Arabic','Example from the resource'].forEach(t=>head.append(el('th',t)));table.append(head);active.vocabulary.forEach(v=>{const row=el('tr');row.append(el('td',v.word));const arabic=el('td',v.arabic);arabic.lang='ar';arabic.dir='rtl';row.append(arabic,el('td',v.example));table.append(row);});wrap.append(table);details.append(wrap);if(active.vocabulary.length)$('examVocabulary').append(details);}}
 function submit(expired=false){
  if(!state||state.submitted)return;
  if(Date.now()>=state.deadline)expired=true;
  const indices=active.passages&&!expired?visibleQuestions():active.questions.map((_,i)=>i);
  if(!indices.length||indices.every(submitted))return;
  const missing=indices.filter(i=>state.answers[i]===undefined).length;
  if(!expired&&missing&&!confirm(missing+' question(s) are unanswered'+(active.passages?' in this part':'')+'. Submit anyway?')){timer();return;}
  if(Date.now()>=state.deadline&&!expired){submit(true);return;}
  if(active.passages&&!expired){state.explorerSections=state.explorerSections||{};indices.forEach(i=>{state.explorerSections[window.explorerSectionKey(i)]=true;});}
  const complete=expired||!active.passages||active.questions.every((_,i)=>submitted(i));
  if(complete){state.submitted=true;state.expired=expired;state.score=score();if(state.firstScore===null)state.firstScore=state.score;clearInterval(tick);$('examWarning').textContent='';$('examTimer').textContent='Submitted';$('examTimer').classList.remove('urgent');}
  save();render();$('examResult').tabIndex=-1;$('examResult').scrollIntoView({block:'start'});$('examResult').focus({preventScroll:true});
 }
 function vocab(test){clearInterval(tick);active=null;state=null;vocabTest=test;vocabIndex=0;try{vocabKnown=JSON.parse(localStorage.getItem(NS+'vocab-'+test.id))||{};}catch(_){vocabKnown={};}$('practiceMenu').hidden=true;$('practiceExam').hidden=true;$('practiceVocabulary').hidden=false;$('vocabTitle').textContent=readingPath(test,'Vocabulary');const attempt=read(test);$('vocabTimerNote').hidden=!attempt||attempt.submitted;$('vocabTimerNote').textContent='Your reading attempt has already started. Its 20-minute timer continues during vocabulary study.';$('vocabFlash').hidden=false;$('vocabList').hidden=true;$('vocabFlashTab').setAttribute('aria-pressed','true');$('vocabListTab').setAttribute('aria-pressed','false');word();wordList();window.scrollTo(0,0);}
 function word(){const v=vocabTest.vocabulary[vocabIndex];$('vocabCount').textContent='Word '+(vocabIndex+1)+' of '+vocabTest.vocabulary.length;$('vocabWord').textContent=v.word;$('vocabMeta').textContent=v.pos+' · '+v.level;$('vocabMeaning').hidden=true;$('vocabReveal').hidden=false;const arabic=el('p',v.arabic);arabic.lang='ar';arabic.dir='rtl';$('vocabMeaning').replaceChildren(arabic,el('p',v.example));$('vocabPrev').disabled=vocabIndex===0;$('vocabNext').disabled=vocabIndex===vocabTest.vocabulary.length-1;$('vocabProgress').textContent=Object.values(vocabKnown).filter(Boolean).length+' of '+vocabTest.vocabulary.length+' marked known on this device.';}
 function wordList(){const wrap=el('div',undefined,'table-scroll'),table=el('table',undefined,'vocab-table'),head=el('tr');['Word / phrase','Level','Part of speech','Arabic meaning','Example'].forEach(t=>head.append(el('th',t)));table.append(head);vocabTest.vocabulary.forEach(v=>{const row=el('tr');[v.word,v.level,v.pos,v.arabic,v.example].forEach((t,i)=>{const cell=el('td',t);if(i===3){cell.lang='ar';cell.dir='rtl';}row.append(cell);});table.append(row);});wrap.append(table);$('vocabList').replaceChildren(wrap);}
 function mark(known){vocabKnown[vocabIndex]=known;try{localStorage.setItem(NS+'vocab-'+vocabTest.id,JSON.stringify(vocabKnown));}catch(_){$('vocabProgress').textContent='This browser could not save vocabulary progress.';}if(vocabIndex<vocabTest.vocabulary.length-1)vocabIndex++;word();}
 $('vocabBack').onclick=menu;
 $('vocabReading').onclick=()=>open(vocabTest);
 $('vocabReveal').onclick=()=>{$('vocabMeaning').hidden=false;$('vocabReveal').hidden=true;};
 $('vocabPrev').onclick=()=>{if(vocabIndex>0)vocabIndex--;word();};
 $('vocabNext').onclick=()=>{if(vocabIndex<vocabTest.vocabulary.length-1)vocabIndex++;word();};
 $('vocabKnown').onclick=()=>mark(true);$('vocabAgain').onclick=()=>mark(false);
 $('vocabFlashTab').onclick=()=>{$('vocabFlash').hidden=false;$('vocabList').hidden=true;$('vocabFlashTab').setAttribute('aria-pressed','true');$('vocabListTab').setAttribute('aria-pressed','false');};
 $('vocabListTab').onclick=()=>{$('vocabFlash').hidden=true;$('vocabList').hidden=false;$('vocabFlashTab').setAttribute('aria-pressed','false');$('vocabListTab').setAttribute('aria-pressed','true');};
 $('examBack').onclick=menu;
 $('examSubmit').onclick=()=>submit(false);
 $('examRestart').onclick=()=>{if(confirm('Start a new 20-minute attempt and clear the current answers? Your first submitted score will be kept.'))open(active,true);};
 $('examRetry').onclick=()=>open(active,true);
 $('examNextFlag').onclick=()=>{const ids=active.questions.map((_,i)=>i).filter(i=>state.flags[i]);if(ids.length)go(ids.find(i=>i>lastFlag)??ids[0]);};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)timer();});
 window.addEventListener('pageshow',timer);
 // Keep legacy storage keys and collection IDs so existing attempts and links survive regrouping.
 fetch('reading-collections.json').then(r=>{if(!r.ok)throw Error('Unable to load');return r.json();}).then(async catalog=>{
  const collection=catalog.find(c=>c.id===(collectionId||'reading-1-student'));
  if(!collection)throw Error('Unknown collection');
  currentCollection=collection;
  $('practiceTests').classList.toggle('explorer-tests',collection.group==='reading-explorer');
  const response=await fetch(collection.dataFile);if(!response.ok)throw Error('Unable to load collection');
  const readings=await response.json();
  tests=collection.legacyNumericIds?readings:readings.map(t=>({...t,number:t.id,id:collection.id+'-'+t.id}));
  $('practiceCollectionTitle').textContent=collection.exam;
  $('practiceCollectionSubtitle').replaceChildren(el('strong',collection.title));
  document.title=collection.title+' | '+collection.exam+' | ENGL010';
  $('practiceIntro').textContent=tests.length+' '+(collection.itemLabel||'readings')+'. Each '+(collection.itemLabel==='units'?'unit':'reading')+' has a 20-minute timer. Choose a reading to start or resume. The timer continues if you leave the page, and answers are submitted automatically when time runs out.';
  $('loadStatus').textContent='';menu();
  const v=tests.find(t=>String(t.number??t.id)===params.get('vocabulary')),r=tests.find(t=>String(t.number??t.id)===params.get('reading'));
  if(v&&v.vocabulary.length)vocab(v);else if(r)open(r);
 }).catch(()=>{$('loadStatus').replaceChildren(el('p','The readings could not be loaded.'),btn('Try again',()=>location.reload()));});
})();
