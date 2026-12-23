const paths={
  plus:'M12 5v14M5 12h14',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  music:'M9 17V6l12-3v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  edit:'M14 5l5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z',
  history:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v6l4 2',
  settings:'M10 2h4l1 3 3 .8 2-.5 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2l-2-2 2-4 3 1 2-1z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  sort:'M7 21V3L3 7M17 3v18l4-4M7 3l4 4M17 21l-4-4',
  close:'M6 6l12 12M18 6L6 18',undo:'M9 4L3 10l6 6M3 10h11q7 0 7 10',
  redo:'M15 4l6 6-6 6M21 10H10q-7 0-7 10',
  more:'M5 12h.5M12 12h.5M19 12h.5',
  cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 5 5 0 0 1 0 9M9 15l2 2 5-6',
  copy:'M8 8h13v13H8zM4 16H3V3h13v1',mark:'M5 3h14v18l-7-5-7 5z',
  spark:'M10 3Q11 12 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3M19 2v6m-3-3h6',
}
export const icon=k=>k?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>':''
export const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const btn=(act,label,key='',cls='',only=false)=>`<button class="${cls}" data-act="${act}" title="${esc(label)}" aria-label="${esc(label)}">${icon(key)}${only?'':esc(label)}</button>`
export const field=(key,label,value='',area=false)=>`<label>${esc(label)}${area?`<textarea id="${key}">${esc(value).replace(/^\n/,'&#10;&#10;')}</textarea>`:`<input id="${key}" value="${esc(value)}">`}</label>`
export const date=d=>new Date(d).toLocaleString('ru',{dateStyle:'medium',timeStyle:'short'})
export const $=q=>document.querySelector(q)
let timer

export function toast(t){
  const el=$('#toast')
  const dialog=$('dialog')
  ;(dialog.open?dialog:document.body).append(el)
  el.textContent=t
  clearTimeout(timer)
  timer=setTimeout(()=>el.textContent='',2600)
}

export function close(){
  document.body.append($('#toast'))
  $('dialog').close()
}

export function sheet(title,html){
  const el=$('dialog')
  close()
  el.innerHTML='<div class="row"><h2>'+esc(title)+'</h2>'+btn('close','Закрыть','close','',true)+'</div>'+html
  el.showModal()
  el.scrollTop=0
}

export async function copy(t){
  try{await navigator.clipboard.writeText(t);toast('Скопировано')}
  catch{sheet('Скопируйте вручную',field('manual','Выделите текст и нажмите «Скопировать»',t,true));$('#manual').select()}
}
