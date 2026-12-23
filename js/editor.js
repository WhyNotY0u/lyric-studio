import {esc,btn} from './ui.js'
import {commands,types} from './annotations.js'
import {segments} from './selection.js'
export const symbols={REPLACE:'×',IMPROVE:'↑',PRESERVE:'=',COMMENT:'…'}

export function lyrics(s,mode,readonly=false){
  let offset=0
  const tags=commands(s.text),marks=s.marks.filter(m=>!m.review).sort((a,b)=>a.start-b.start)
  let mi=0,ti=0
  return '<div class="lyrics">'+s.text.split('\n').map((line,i)=>{
    const start=offset,end=start+line.length
    offset=end+1
    let html=''
    for(const p of segments(line,mode)){
      const a=start+p.start,b=start+p.end
      for(let n=a;n<b;){
        while(tags[ti]?.end<=n)ti++
        while(marks[mi]?.end<=n)mi++
        const tag=tags[ti],mark=marks[mi]
        const inside=tag?.start<=n,active=mark?.start<=n
        const stop=Math.min(b,(inside?tag.end:tag?.start)??b,(active?mark.end:mark?.start)??b)
        const cl=(inside?'command ':'')+(active?'marked '+mark.type:'')
        const range=!readonly&&p.word?' data-range="'+a+','+b+'"':''
        html+='<span class="'+cl+'"'+range+(active&&mark.start===n?' data-symbol="'+symbols[mark.type]+'"':'')+'>'+esc(s.text.slice(n,stop))+'</span>'
        n=stop
      }
    }
    const number=readonly?'<small>'+(i+1)+'</small>':'<button data-range="'+start+','+end+'">'+(i+1)+'</button>'
    return '<div class="line">'+number+'<div dir="auto">'+html+'</div></div>'
  }).join('')+'</div>'
}

export function editor(s,state){
  const edit=state.mode==='edit',count=s.marks.filter(m=>m.review).length
  return `<div class="row"><h1>${esc(s.title)}</h1>${btn('menu','Действия','more','surface',true)}</div>
  <div class="row"><div class="tabs">${btn('edit','Текст','edit',edit?'chosen':'')}${btn('select','Метки','mark',edit?'':'chosen')}</div>
  ${btn('undo','Отменить','undo','',true)}${btn('redo','Повторить','redo','',true)}</div>
  ${edit?'<textarea dir="auto" id="lyrics" aria-label="Текст песни" placeholder="Введите текст песни…"></textarea>':
    `<div class="tools">${Object.keys(types).map(k=>btn('tool-'+k,symbols[k]+' '+types[k],'',k+(state.tool===k?' on':''))).join('')}</div>
    <div class="row"><select id="unit" aria-label="Единица выделения"><option value="word">Слова</option><option value="sentence">Предложения в строке</option><option value="grapheme">Произвольный диапазон</option></select>
    ${btn('clear','Снять все')}</div>
    <p id="hint">${state.unit==='grapheme'?'Коснитесь первого и последнего символа. Для одной буквы коснитесь её дважды.':'Коснитесь текста или номера строки. Повторное касание снимает метку.'}</p>
    ${lyrics(s,state.unit)}`}
  <div class="row actions">${btn('marks','Метки · '+s.marks.length+(count?' ⚠ '+count:''),'mark')}${btn('version','Версия','plus')}${edit?btn('paste','Вставить'):''}</div>
  <div class="row actions">${btn('prompt','ChatGPT','spark','primary')}${btn('compare','Сравнить')}${btn('suno','Suno','music')}</div>`
}
