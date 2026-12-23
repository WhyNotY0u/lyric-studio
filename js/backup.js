import {options} from './settings.js'
import {types,overlaps} from './annotations.js'
import {id} from './history.js'
export const encode=(songs,settings)=>JSON.stringify({format:'Lyric Studio',version:1,songs,settings})

function check(ok){if(!ok)throw Error('Неверная структура резервной копии')}
const str=v=>typeof v==='string'
const strings=(o,keys)=>keys.split(' ').every(k=>str(o[k]))
const validId=v=>str(v)&&/^[a-f0-9-]{36}$/i.test(v)
const date=v=>Number.isSafeInteger(v)&&v>=0&&v<8640000000000000

function validate(v,version=false){
  check(str(v.text)&&!v.text.includes('\r')&&Array.isArray(v.marks))
  if(version)check(date(v.date)&&validId(v.id)&&strings(v,'name note'))
  const ids=new Set()
  let prev
  for(const m of [...v.marks].sort((a,b)=>a.start-b.start)){
    check(validId(m.id)&&!ids.has(m.id)&&Object.hasOwn(types,m.type)&&strings(m,'note quote before after')&&typeof m.review==='boolean')
    ids.add(m.id)
    check(Number.isSafeInteger(m.start)&&Number.isSafeInteger(m.end)&&m.start>=0&&m.end>m.start&&m.end-m.start===m.quote.length)
    if(!m.review){
      check(m.end<=v.text.length&&m.quote===v.text.slice(m.start,m.end)&&(!prev||!overlaps(prev,m)))
      prev=m
    }
  }
}

export function decode(raw,existing=[]){
  const {format,version,songs,settings}=JSON.parse(raw,(k,v)=>{
    if(['__proto__','prototype','constructor'].includes(k))throw Error('Недопустимое поле')
    return v
  })
  check(format==='Lyric Studio'&&version===1&&Array.isArray(songs))
  if(settings!==undefined)check(['system','dark','light'].includes(settings.theme)&&Number.isInteger(settings.limit)&&settings.limit>=1&&settings.limit<=200)
  const ids=new Set(existing.map(s=>s.id))
  for(const s of songs){
    validate(s)
    check(validId(s.id)&&strings(s,'title style notes language')&&s.title.trim()&&date(s.created)&&date(s.updated)&&typeof s.favorite==='boolean'&&typeof s.trash==='boolean')
    check(str(s.prefs.custom)&&[...Object.keys(options),'protect'].every(k=>typeof s.prefs[k]==='boolean'))
    check(Array.isArray(s.versions)&&s.versions.length<=200)
    check(new Set([s.original,...s.versions].map(v=>v.id)).size===s.versions.length+1)
    validate(s.original,true)
    s.versions.forEach(v=>validate(v,true))
    if(ids.has(s.id)){s.id=id();s.title+=' (копия)'}
    ids.add(s.id)
  }
  return {songs,settings}
}

export function download(name,data){
  const url=URL.createObjectURL(new Blob([data],{type:name.endsWith('.json')?'application/json':'text/plain;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
