export async function register(safe){
  if(!('serviceWorker' in navigator))return
  const sw=navigator.serviceWorker
  const button=document.querySelector('#update')
  let requested=false
  sw.addEventListener('controllerchange',()=>{if(requested&&safe())location.reload()})
  try{
    const reg=await sw.register('./sw.js')
    const offer=()=>{
      if(!sw.controller)return
      button.hidden=false
      button.onclick=()=>{
        if(!safe())return alert('Дождитесь сохранения или скачайте копию.')
        if(!confirm('Обновить приложение? Незавершённые действия в открытых окнах будут сброшены.'))return
        requested=true
        if(reg.waiting)reg.waiting.postMessage('activate')
        else location.reload()
      }
    }
    if(reg.waiting)offer()
    const watch=()=>{
      const worker=reg.installing
      worker?.addEventListener('statechange',()=>{if(worker.state==='installed')offer()})
    }
    watch();reg.addEventListener('updatefound',watch)
  }catch{document.querySelector('#status').textContent='Кеш недоступен'}
}
