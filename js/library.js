import {id,snapshot} from './history.js'
import {initial} from './settings.js'

export function song(title,text=''){
  const s={id:id(),title,text,style:'',notes:'',language:'',created:Date.now(),updated:Date.now(),favorite:false,trash:false,marks:[],versions:[],prefs:initial()}
  s.original=snapshot(s,'Первоначальная')
  return s
}

export function filterSongs(songs,tab,query,sort){
  return songs.filter(s=>(tab===2?s.trash:!s.trash&&(!tab||s.favorite))&&
  (s.title+'\n'+s.text).toLowerCase().includes(query.toLowerCase()))
  .sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'ru'):b[sort]-a[sort])
}
