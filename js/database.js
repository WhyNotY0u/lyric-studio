const stores=['Songs','Annotations','Versions','Settings','Trash']
let db

export async function open(){
  db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('LyricStudio:'+new URL('../',import.meta.url).pathname,1)
    r.onupgradeneeded=e=>{if(e.oldVersion<1)for(const k of stores)r.result.createObjectStore(k)}
    r.onsuccess=()=>resolve(r.result)
    r.onerror=r.onblocked=()=>reject(r.error||Error('Закройте другие вкладки'))
  })
  db.onversionchange=()=>db.close()
  const tx=db.transaction(stores)
  const [songs,marks,versions,settings,trash]=await Promise.all(stores.map(k=>new Promise((resolve,reject)=>{
    const r=tx.objectStore(k).getAll()
    r.onsuccess=()=>resolve(r.result)
    r.onerror=()=>reject(r.error)
  })))
  const byId=a=>new Map(a.map(o=>[o.id,o]))
  const m=byId(marks),v=byId(versions),t=new Set(trash)
  return {songs:songs.map(s=>({...s,marks:m.get(s.id).marks,...v.get(s.id),trash:t.has(s.id)})),settings:settings[0]}
}

export function commit(changes,settings,removed=[]){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,'readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const obj=k=>tx.objectStore(k)
    try{
      obj('Settings').put(settings,'main')
      for(const id of removed)for(const k of stores)if(k!=='Settings')obj(k).delete(id)
      for(const {marks,versions,original,trash,...s} of changes){
        const id=s.id
        obj('Songs').put(s,id)
        obj('Annotations').put({id,marks},id)
        obj('Versions').put({id,versions,original},id)
        if(trash)obj('Trash').put(id,id)
        else obj('Trash').delete(id)
      }
    }catch(e){tx.abort();reject(e)}
  })
}
