import {btn,esc,sheet,$} from './ui.js'
import {merge} from './comparison.js'

function panel(parts,original){
  const tag=original?'del':'ins'
  const text=parts.map(p=>{
    if(!p.flags)return esc(p.old)
    const fragment=original?p.old:p.add
    return fragment?'<'+tag+'>'+esc(fragment)+'</'+tag+'>':''
  }).join('')
  return '<section><h3>'+(original?'Оригинал':'Новая версия')+'</h3>'+
    '<div class="song-text" dir="auto">'+text+'</div></section>'
}

function visible(text){
  if(!text)return '<span class="missing">∅</span>'
  return esc(text).replaceAll('\n','↵').replaceAll('\t','⇥')
    .replace(/^ +| +$/g,spaces=>'·'.repeat(spaces.length))
}

function change(p,index,line){
  return `<li class="change">
    <div><small>Строка ${line}</small>
      <div class="pair"><del>${visible(p.old)}</del><span>→</span><ins>${visible(p.add)}</ins></div>
      ${p.flags.length?'<small class="warning">⚠ '+esc(p.flags.join(' · '))+'</small>':''}
    </div>
    <button type="button" role="switch" aria-checked="${p.accept}" data-act="pick-${index}"
      aria-label="Принять правку в строке ${line}: ${esc(p.old||'пусто')} → ${esc(p.add||'пусто')}"></button>
  </li>`
}

export function showComparison(parts,level){
  let line=1
  const rows=parts.map((p,i)=>{
    const item=p.flags?change(p,i,line):''
    line+=p.old.split('\n').length-1
    return item
  }).join('')
  sheet('Сравнение',`
    <div class="review-body">
      <div class="tabs">${btn('words','Слова','',level==='word'?'chosen':'')}
        ${btn('chars','Символы','',level==='grapheme'?'chosen':'')}</div>
      <div class="versions">${panel(parts,true)}${panel(parts,false)}</div>
      <section><h3>Изменения</h3>
        ${rows?'<div class="all-actions">'+btn('yes','Принять все')+btn('no','Отклонить все')+'</div><ol>'+rows+'</ol>':'<p>Тексты совпадают</p>'}
      </section>
      <section id="final-text" tabindex="-1"><h3>Итоговый текст</h3><div class="song-text" dir="auto"></div></section>
    </div>
    <footer class="review-footer">
      <div id="counts" aria-live="polite"></div>
      <div>${btn('previewDiff','Итог')}${btn('apply','Применить к черновику','','primary')}</div>
      <div>${btn('asVersion','Сохранить версию')}${btn('separate','Отдельная песня')}</div>
    </footer>`)
  updateComparison(parts)
}

export function updateComparison(parts){
  let accepted=0
  const switches=document.querySelectorAll('.change [role=switch]')
  for(const button of switches){
    const on=parts[Number(button.dataset.act.slice(5))].accept
    button.setAttribute('aria-checked',String(on))
    if(on)accepted++
  }
  $('#counts').innerHTML='<span>Всего <b>'+switches.length+'</b></span><span>Принято <b>'+
    accepted+'</b></span><span>Отклонено <b>'+(switches.length-accepted)+'</b></span>'
  $('#final-text .song-text').textContent=merge(parts)
}
