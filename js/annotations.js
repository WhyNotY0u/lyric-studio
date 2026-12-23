import {id} from './history.js'
export const types={REPLACE:'Заменить',IMPROVE:'Улучшить',PRESERVE:'Сохранить',COMMENT:'Комментарий'}
export const commands=text=>Array.from(text.matchAll(/\[[^\]\n]*\]/gu),m=>({start:m.index,end:m.index+m[0].length}))
export const overlaps=(a,b)=>a.start<b.end&&a.end>b.start

export function anchor(text,m){
  return {...m,quote:text.slice(m.start,m.end),before:text.slice(Math.max(0,m.start-20),m.start),after:text.slice(m.end,m.end+20)}
}

export function toggle(s,start,end,type,note=''){
  if(start>=end)return
  const range={start,end}
  if(s.prefs.protect&&commands(s.text).some(c=>overlaps(c,range)))return false
  const hit=s.marks.find(m=>!m.review&&m.start===start&&m.end===end)
  s.marks=s.marks.filter(m=>m.review||!overlaps(m,range))
  if(hit?.type!==type||note)s.marks.push(anchor(s.text,{...range,id:hit?.id||id(),type,note:note||hit?.note||'',review:false}))
  return true
}
// A known edit location disambiguates repeated substrings.

export function revise(s,next,hint){
  const old=s.text
  if(old===next)return
  let a=0,b=old.length,c=next.length
  while(a<b&&a<c&&old[a]===next[a]&&a<(hint?.start??Infinity))a++
  while(b>a&&c>a&&old[b-1]===next[c-1]&&b>(hint?.end??0)){b--;c--}
  let left=a,right=b
  if(!hint){
    while(left>0&&old[left-1]===next[left-1+c-b])left--
    while(right<old.length&&old[right]===next[right])right++
  }
  s.marks=s.marks.map(m=>{
    if(m.review)return m
    if(m.end<=left)return anchor(next,m)
    if(m.start>=right)return anchor(next,{...m,start:m.start+c-b,end:m.end+c-b})
    return {...m,review:true}
  })
  s.text=next
}
