import {open,commit} from './database.js'
import {defaults,options} from './settings.js'
import {song,filterSongs} from './library.js'
import {id,checkpoint,restore,timeline} from './history.js'
import {types,toggle,revise,commands,overlaps} from './annotations.js'
import {editor,symbols,lyrics} from './editor.js'
import {prompt,marked} from './prompt-builder.js'
import {compare} from './comparison.js'
import {showComparison,updateComparison} from './comparison-view.js'
import {encode,decode,download} from './backup.js'
import {$,icon,esc,btn,field,date,toast,sheet,close,copy} from './ui.js'
import {register} from './pwa.js'

let songs=[],prefs={...defaults},s,page=0,tab=0,query='',sort='updated',ready=false
let draft='',parts=[],level='word',rangeStart,editHint,selected,viewed,pending,failed=false
const states=new Map(),dirty=new Set(),deleted=new Set(),scrolls={}
const status=$('#status'),main=$('main'),dialog=$('dialog')
const tabs=['Мои песни','Редактор','История','Настройки']
const state=()=>states.get(s.id)
const row=html=>'<div class="row">'+html+'</div>'
const card=html=>'<section>'+html+'</section>'
const link=(url,title)=>'<a class="button" target="_blank" rel="noopener noreferrer" href="https://'+url+'/">'+title+' ↗</a>'
const check=(k,label,value)=>'<label class="check"><input type="checkbox" data-key="'+k+'" '+(value?'checked':'')+'>'+esc(label)+'</label>'
const menu=(...items)=>items.map(a=>btn(...a)).join('')
const warn='danger'
let revision=0,writing=false

function save(item,delay=0){
  if(item){item.updated=Date.now();dirty.add(item)}
  if(!ready){status.textContent='Без сохранения';return}
  status.textContent='Сохранение…'
  revision++
  clearTimeout(pending)
  pending=setTimeout(flush,delay)
}

async function flush(){
  if(writing||!ready)return
  writing=true
  const n=revision,batch=[...dirty],remove=[...deleted]
  dirty.clear();deleted.clear()
  try{
    await commit(batch,prefs,remove)
    failed=false
    if(n===revision)status.innerHTML=icon('cloud')+'Сохранено'
  }catch(e){
    failed=true
    for(const x of batch)if(songs.includes(x))dirty.add(x)
    remove.forEach(i=>deleted.add(i))
    status.textContent='Ошибка записи'
    toast(e?.name==='QuotaExceededError'?'Хранилище заполнено. Экспортируйте копию':'Ошибка записи. Скачайте резервную копию')
  }finally{writing=false;if(n!==revision)flush()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty.size)flush()})
window.addEventListener('pagehide',()=>{if(dirty.size)flush()})
window.addEventListener('beforeunload',e=>{if(failed||writing||dirty.size){e.preventDefault();e.returnValue=true}})

function current(x){
  s=x
  if(!x)return
  if(!states.has(x.id))states.set(x.id,{mode:'edit',unit:'word',tool:'REPLACE',stack:timeline(),draft:''})
  prefs.current=x.id
}

function go(n){
  scrolls[page]=window.scrollY
  page=n;close();paint()
  window.scrollTo(0,scrolls[n]||0)
}

function activate(x,n=1){
  current(x);save();scrolls[n]=0;go(n)
}

function add(x){
  songs.unshift(x);current(x);save(x);close();page=1;paint();window.scrollTo(0,0)
}

function library(){
  return row('<h1>Мои песни</h1>'+btn('new','Новая песня','plus','primary'))+
  '<div class="row search"><div>'+icon('search')+'<input id="query" type="search" placeholder="Название или текст" aria-label="Поиск" value="'+esc(query)+'"></div>'+btn('sort','Сортировка','sort','surface',true)+'</div>'+
  '<div class="filters">'+['Все','Избранное','Корзина'].map((t,i)=>btn('tab-'+i,t,['music','star','trash'][i],tab===i?'chosen':'')).join('')+'</div><div id="list"></div>'
}

function list(){
  const items=filterSongs(songs,tab,query,sort)
  $('#list').innerHTML=items.length?(tab===2?btn('empty','Очистить корзину','trash',warn):'')+
  '<div class="grid">'+items.map(x=>'<section class="row song">'+
  '<button class="open" data-act="open-'+x.id+'"><span class="tile">'+icon('music')+'</span><span><strong>'+esc(x.title)+'</strong><small>'+date(x.updated)+' · Меток '+x.marks.length+'</small></span></button>'+
  (x.trash?'':btn('fav-'+x.id,x.favorite?'Из избранного':'В избранное','star',x.favorite?'gold':'',true))+
  btn('menu-'+x.id,'Действия','more','',true)+'</section>').join('')+'</div>':
  empty(query?'Ничего не найдено':['Здесь будут ваши песни','Нет избранных песен','Корзина пуста'][tab],query?'Попробуйте другой запрос':['Создайте первую песню, чтобы начать работу с текстом','Нажмите на звезду рядом с песней','Здесь появятся удалённые песни'][tab],!query&&!tab)
}

function empty(title,desc,create=true){
  return '<div class="empty"><img src="./assets/studio.svg" alt=""><h2>'+title+'</h2><p>'+desc+'</p>'+(create?btn('new','Создать песню','plus','primary'):'')+'</div>'
}

function historyPage(){
  return '<h1>История</h1>'+row('<h2>'+esc(s.title)+'</h2>'+btn('version','Версия','plus','primary'))+
  card(row('<strong>Текущий черновик</strong>'+btn('edit','Открыть'))+date(s.updated))+
  [s.original,...s.versions].map((v,i)=>card(row('<strong>'+esc(v.name)+'</strong>'+btn('view-'+i,'Просмотр'))+'<small>'+date(v.date)+' · Меток '+v.marks.length+'</small><p>'+esc(v.note)+'</p>')).join('')
}

function settings(){
  const size=new Blob([encode(songs,prefs)]).size
  navigator.storage?.estimate?.().then(v=>{if($('#usage')&&v.usage)$('#usage').textContent='Занято на сайте ≈ '+(v.usage/1048576).toFixed(2)+' МБ, включая кеш'}).catch(()=>{})
  return '<h1>Настройки</h1>'+card('<label>Тема<select id="theme"><option value="system">Системная</option><option value="dark">Тёмная</option><option value="light">Светлая</option></select></label>'+
  '<label>Исторических версий на песню (1–200)<input type="number" min="1" max="200" id="limit" value="'+prefs.limit+'"></label>'+btn('prune','Удалить версии сверх лимита','trash',warn))+
  card('<h2>Локальные данные</h2><p>Библиотека ≈ '+(size/1024).toFixed(1)+' КБ</p><p id="usage"></p>'+menu(['backup','Скачать резервную копию'],['import','Импорт JSON'],['retry','Повторить запись'],['empty','Очистить корзину','trash',warn]))+
  card('<h2>Установка на iPhone</h2><p>Откройте сайт в Safari, нажмите «Поделиться» → «На экран Домой» → «Добавить». Если доступно, включите «Открывать как веб-приложение».</p><p>Данные хранятся в этом браузере. Регулярно скачивайте копии.</p><small>Lyric Studio 1.0</small>')
}

function paint(){
  rangeStart=null
  editHint=null
  document.documentElement.dataset.theme=prefs.theme
  $('nav').innerHTML=tabs.map((t,i)=>btn('page-'+i,t,['music','edit','history','settings'][i],i===page?'active':'')).join('')
  main.innerHTML=page===0?library():page===3?settings():!s?empty('Сначала выберите песню','Откройте её в разделе «Мои песни» или создайте новую'):page===1?editor(s,state()):historyPage()
  if(!page)list()
  if($('#lyrics')){$('#lyrics').value=s.text;$('#lyrics').scrollTop=state().scroll||0}
  if($('#unit'))$('#unit').value=state().unit
  if($('#theme'))$('#theme').value=prefs.theme
  if($('#lyrics')){
    const active=state()
    $('#lyrics').onscroll=e=>active.scroll=e.target.scrollTop
  }
}

function editText(el){
  const st=state()
  st.stack.record(s)
  const before=editHint
  editHint=null
  revise(s,el.value,before)
  st.scroll=el.scrollTop
  save(s,280)
  const button=$('[data-act="marks"]')
  button.lastChild.textContent='Метки · '+s.marks.length+(s.marks.some(m=>m.review)?' ⚠':'')
}
document.addEventListener('beforeinput',e=>{
  if(e.target.id!=='lyrics')return
  const el=e.target
  let start=el.selectionStart,end=el.selectionEnd
  editHint=start!==end||e.inputType?.startsWith('insert')?{start,end}:undefined
})
document.addEventListener('input',e=>{
  const el=e.target,k=el.id
  if(k==='query'){query=el.value;list()}
  if(k==='lyrics')editText(el)
  if(['notes','language','style'].includes(k)){s[k]=el.value;save(s,300)}
  if(k==='custom'){s.prefs.custom=el.value;save(s,300);preview()}
  if(k==='answer')state().draft=el.value
})
document.addEventListener('change',e=>{
  const el=e.target,k=el.id
  if(k==='theme'){prefs.theme=el.value;save();paint()}
  if(k==='limit'){
    const n=el.valueAsNumber
    if(Number.isInteger(n)&&n>=1&&n<=200){prefs.limit=n;save()}
    el.value=prefs.limit
  }
  if(k==='unit'){state().unit=el.value;paint()}
  if(el.dataset.key){
    s.prefs[el.dataset.key]=el.checked;save(s)
    if($('#preview'))preview()
  }
  if(el.type==='file')importFile(el)
})

async function importFile(el){
  const file=el.files[0];el.value=''
  if(!file)return
  try{
    const data=decode(await file.text(),songs)
    if(!confirm('Добавить песен: '+data.songs.length+'? Совпадения будут сохранены как копии.'))return
    if(data.settings&&!songs.length)prefs=data.settings
    for(const x of data.songs){songs.push(x);dirty.add(x)}
    if(!s)current(songs.find(x=>!x.trash&&x.id===prefs.current)||songs.find(x=>!x.trash))
    save();tab=0;query='';go(0)
  }catch{toast('Не удалось прочитать резервную копию')}
}

function remove(items){
  if(!items.length)return toast('Корзина пуста')
  if(!confirm('Удалить навсегда вместе с историей? Песен: '+items.length))return
  for(const x of items){dirty.delete(x);deleted.add(x.id);states.delete(x.id)}
  songs=songs.filter(x=>!deleted.has(x.id));save();close();paint()
}

function songMenu(x){
  selected=x
  sheet(x.title,x.trash?menu(['recover','Восстановить'],['delete','Удалить навсегда','trash',warn]):
  menu(['rename','Переименовать','edit'],['duplicate','Дублировать','copy'],['versions','История','history'],['txt','Скачать TXT'],['json','Скачать JSON'],['trash','В корзину','trash',warn]))
}

function showMarks(){
  sheet('Метки',check('protect','Защищать команды от выделения',s.prefs.protect)+
  (s.marks.map((m,i)=>card('<strong class="'+m.type+'">'+symbols[m.type]+' '+types[m.type]+'</strong>'+(m.review?' ⚠ Проверьте и выделите заново':'')+'<p>'+esc(m.quote)+'</p>'+field('note'+i,'Комментарий',m.note,true)+row(btn('note-'+i,'Применить')+btn('delmark-'+i,'Удалить','trash',warn)))).join('')||'<p>Пока нет меток</p>'))
}
let target

function mark(a,b,note=''){
  const st=state()
  st.stack.record(s)
  toggle(s,a,b,st.tool,note)
  close();save(s);paint()
}

function selectRange(raw,el){
  let [a,b]=raw.split(',').map(Number)
  if(a===b)return
  const st=state()
  if(st.unit==='grapheme'&&el.tagName!=='BUTTON'){
    if(!rangeStart){rangeStart={a,b};el.classList.add('first');$('#hint').textContent='Коснитесь последнего символа';return}
    a=Math.min(rangeStart.a,a);b=Math.max(rangeStart.b,b)
  }
  if(st.unit==='sentence'&&el.tagName!=='BUTTON'){
    while(b>a&&/\s/u.test(s.text[b-1]))b--
    while(a<b&&/\s/u.test(s.text[a]))a++
    if(a===b)return
  }
  rangeStart=null
  const hits=s.marks.filter(m=>!m.review&&overlaps(m,{start:a,end:b}))
  if(s.prefs.protect&&commands(s.text).some(c=>overlaps(c,{start:a,end:b}))){
    paint();return toast('Команда защищена. Настройка доступна в «Метки»')
  }
  const exact=hits.find(m=>m.start===a&&m.end===b)
  if(hits.length&&!exact&&!confirm('Заменить пересекающиеся метки целиком?'))return paint()
  if(st.tool==='COMMENT'&&exact?.type!=='COMMENT'){
    target=[a,b];paint();return sheet('Комментарий',field('comment','Пожелание',exact?.note,true)+btn('comment','Добавить','','primary'))
  }
  mark(a,b)
}

function preview(){$('#preview').textContent=prompt(s)}

function build(){
  sheet('Запрос для ChatGPT',(s.marks.some(m=>m.review)?'<p class="danger">Метки на проверке пропущены</p>':'')+
  '<details><summary>Настроить инструкцию</summary>'+Object.entries(options).map(([k,t])=>check(k,t,s.prefs[k])).join('')+field('custom','Своя инструкция',s.prefs.custom,true)+'</details><pre id="preview"></pre>'+
  menu(['full','Копировать промпт','copy','primary'],['plain','Копировать оригинал'],['marked','Копировать с метками'])+
  (navigator.share?btn('share','Поделиться'):'')+link('chatgpt.com','Открыть ChatGPT')+'<p>Вставьте и отправьте запрос самостоятельно.</p>'+btn('compare','Сравнить ответ'))
  preview()
}

function suno(){
  sheet('Suno',field('title','Title',s.title)+btn('titleSave','Сохранить название')+btn('copyTitle','Copy Title','copy')+
  '<details><summary>Lyrics</summary><pre>'+esc(s.text)+'</pre></details>'+btn('plain','Copy Lyrics','copy')+
  field('style','Style Prompt',s.style,true)+btn('copyStyle','Copy Style','copy')+field('notes','Notes',s.notes,true)+field('language','Language',s.language)+link('suno.com','Open Suno'))
}

function diff(){
  parts=compare(s,draft,level)
  showComparison(parts,level)
}

function result(){
  const out={text:s.text,marks:structuredClone(s.marks)}
  for(const p of [...parts].reverse())if(p.accept)revise(out,out.text.slice(0,p.start)+p.add+out.text.slice(p.end),p)
  return out
}

function replace(v){
  if(!confirm('Заменить черновик? Предыдущий текст останется в истории.'))return
  state().stack.record(s);checkpoint(s,prefs.limit);restore(s,v);save(s);close();paint()
}

// Ignore a click synthesized after a pan on a touch screen.
let touch,dragged=false
document.addEventListener('pointerdown',e=>{
  dragged=false
  touch=e.pointerType==='touch'?[e.clientX,e.clientY]:null
})
document.addEventListener('pointermove',e=>{
  if(touch&&Math.hypot(e.clientX-touch[0],e.clientY-touch[1])>10)dragged=true
})
document.addEventListener('pointercancel',()=>{dragged=true})
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-act],[data-range]')
  if(!el)return
  if(el.dataset.range){
    if(!dragged||e.detail===0)selectRange(el.dataset.range,el)
    return
  }
  const action=el.dataset.act
  const [k]=action.split('-'),value=action.slice(k.length+1),i=Number(value)
  const x=value?songs.find(t=>t.id===value):selected
  switch(k){
    case 'close':close();break
    case 'page':go(i);break
    case 'tab':tab=i;paint();break
    case 'sort':sheet('Сортировка',['По изменению','По созданию','По названию'].map((label,index)=>{
      const key=['updated','created','title'][index]
      return btn('order-'+key,label,'',sort===key?'chosen':'')
    }).join(''));break
    case 'order':sort=value;close();list();break
    case 'new':sheet('Новая песня',field('name','Название')+field('body','Текст песни (необязательно)','',true)+btn('pasteBody','Вставить из буфера')+btn('create','Создать','','primary'));$('#name').focus();break
    case 'create':add(song($('#name').value.trim()||'Без названия',$('#body').value));break
    case 'pasteBody':case 'paste':{
      const area=$(k==='paste'?'#lyrics':'#body')
      try{
        const v=await navigator.clipboard.readText()
        if(!area.isConnected)return
        if(k==='paste')editHint={start:area.selectionStart,end:area.selectionEnd}
        area.setRangeText(v.replace(/\r\n?/g,'\n'),area.selectionStart,area.selectionEnd,'end')
        if(k==='paste')editText(area)
      }catch{area.focus();toast('Используйте системную команду «Вставить»')}
      break}
    case 'open':if(x.trash)songMenu(x);else activate(x);break
    case 'fav':x.favorite=!x.favorite;save(x);list();break
    case 'menu':songMenu(value?x:s);break
    case 'versions':activate(x,2);break
    case 'duplicate':add({...structuredClone(x),id:id(),created:Date.now(),title:x.title+' (копия)'});break
    case 'rename':sheet('Переименовать',field('name','Название',x.title)+btn('renamed','Сохранить','','primary'));break
    case 'renamed':case 'titleSave':{
      const item=k==='renamed'?x:s
      const title=$(k==='renamed'?'#name':'#title').value.trim()
      if(!title)return toast('Введите название')
      item.title=title;save(item);close();paint();break}
    case 'trash':case 'recover':
      if(k==='trash'&&!confirm('Переместить песню в корзину?'))return
      x.trash=k==='trash'
      if(s?.trash||!s)current(songs.find(t=>!t.trash))
      save(x);go(0);break
    case 'delete':remove([x]);break
    case 'empty':remove(songs.filter(t=>t.trash));break
    case 'txt':download(x.title+'.txt',x.text);break
    case 'json':download(x.title+'.json',encode([x]));break
    case 'backup':download('LyricStudio.json',encode(songs,prefs));break
    case 'import':$('input[type=file]').click();break
    case 'retry':
      if(!ready)return toast('Скачайте копию и перезапустите приложение')
      flush();break
    case 'prune':
      if(confirm('Удалить старые версии сверх лимита во всей библиотеке?')){
      for(const item of songs)if(item.versions.length>prefs.limit){item.versions.length=prefs.limit;dirty.add(item)}
      save();paint()
    }break
    case 'edit':case 'select':state().mode=k;if(page===1)paint();else go(1);break
    case 'undo':case 'redo':
      if(state().stack.move(s,k==='redo')){save(s);paint()}else toast('Нет действий')
      break
    case 'clear':if(s.marks.length&&confirm('Удалить все метки и комментарии?')){
      state().stack.record(s);s.marks=[];save(s);paint()
    }break
    case 'tool':state().tool=value;paint();break
    case 'comment':mark(...target,$('#comment').value);break
    case 'marks':showMarks();break
    case 'note':case 'delmark':
      if(k==='delmark'&&!confirm('Удалить метку?'))return
      state().stack.record(s)
      if(k==='note')s.marks[i].note=$('#note'+i).value
      else s.marks.splice(i,1)
      save(s);paint();showMarks();break
    case 'prompt':build();break
    case 'suno':suno();break
    case 'copyTitle':copy($('#title').value);break
    case 'plain':copy(s.text);break
    case 'copyStyle':copy(s.style);break
    case 'marked':copy(marked(s));break
    case 'full':copy(prompt(s));break
    case 'share':try{await navigator.share({text:prompt(s)})}catch(err){if(err.name!=='AbortError')copy(prompt(s))}break
    case 'compare':sheet('Ответ ChatGPT',field('answer','Вставьте новый текст',state().draft,true)+btn('diff','Сравнить','','primary'));break
    case 'diff':draft=$('#answer').value;diff();break
    case 'words':case 'chars':{
      const next=k==='words'?'word':'grapheme'
      if(next!==level){level=next;diff()}
      break}
    case 'previewDiff':
      $('#final-text').scrollIntoView({block:'nearest'})
      $('#final-text').focus({preventScroll:true})
      break
    case 'pick':case 'yes':case 'no':
      if(k==='pick')parts[i].accept=!parts[i].accept
      else for(const p of parts)if(p.flags)p.accept=k==='yes'
      updateComparison(parts)
      break
    case 'apply':replace(result());break
    case 'separate':{
      const out=result(),item=song(s.title+' (вариант)',out.text)
      item.marks=out.marks;item.original.marks=structuredClone(item.marks)
      for(const key of ['style','language','notes','prefs'])item[key]=structuredClone(s[key])
      add(item);break}
    case 'version':case 'asVersion':
      sheet('Новая версия',field('name','Название',k==='version'?'Версия '+(s.versions.length+1):'Сравнение')+field('description','Что изменилось','',true)+btn('snapshot-'+k,'Сохранить','','primary'));break
    case 'snapshot':{
      const source=value==='version'?s:{...result(),versions:s.versions}
      checkpoint(source,prefs.limit,$('#name').value.trim()||'Версия',$('#description').value)
      save(s);close();paint();break}
    case 'view':
      viewed=[s.original,...s.versions][i]
      sheet(viewed.name,'<p>'+esc(viewed.note)+'</p>'+lyrics(viewed,'word',true)+
      viewed.marks.map(m=>'<p>'+esc(types[m.type]+' · '+m.quote+(m.note?' — '+m.note:'')+(m.review?' ⚠':''))+'</p>').join('')+
      menu(['vs','Сравнить с черновиком'],['restore','Восстановить'])+(i?btn('discard','Удалить версию','trash',warn):''));break
    case 'vs':draft=viewed.text;diff();break
    case 'restore':replace(viewed);break
    case 'discard':if(confirm('Удалить версию навсегда?')){s.versions.splice(s.versions.indexOf(viewed),1);save(s);close();paint()}break
  }
})
dialog.addEventListener('cancel',()=>document.body.append($('#toast')))
try{
  const data=await open()
  songs=data.songs;Object.assign(prefs,data.settings)
  current(songs.find(x=>x.id===prefs.current&&!x.trash)||songs.find(x=>!x.trash))
  ready=true;status.innerHTML=icon('cloud')+'Локально'
}catch{
  status.textContent='Без сохранения'
  toast('Хранилище недоступно. Экспортируйте работу в JSON')
}
paint()
register(()=>!failed&&!dirty.size&&!writing&&ready)
