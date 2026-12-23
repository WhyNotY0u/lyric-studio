import {segments} from './selection.js'
import {commands,overlaps} from './annotations.js'

export function compare(s,next,mode='word'){
  // Keep individual spaces matchable even when a word between them disappears.
  const tokens=t=>segments(t,mode).flatMap(p=>{
    const part=t.slice(p.start,p.end)
    return mode==='word'&&/^\s+$/u.test(part)?Array.from(part):[part]
  })
  const a=tokens(s.text),b=tokens(next)
  let i=0,j=0,x=a.length,y=b.length,pos=0,dest=0
  const result=[],oldTags=commands(s.text),newTags=commands(next)
  const active=s.marks.filter(m=>!m.review)
  const same=()=>{
    const str=a[i++];j++
    result.push({old:str});pos+=str.length;dest+=str.length
  }
  while(i<x&&j<y&&a[i]===b[j])same()
  // Prefer the earliest matching line break. Only trim the suffix when
  // needed to fit the matrix, otherwise a final newline can shift an insertion.
  const maxCells=4000000
  while((x-i+1)*(y-j+1)>maxCells&&x>i&&y>j&&a[x-1]===b[y-1]){x--;y--}
  const w=y-j+1,h=x-i+1
  // Cap the LCS matrix at ~8 MB. Group long unmatched sections.
  const lcs=w*h<=maxCells?new Uint16Array(w*h):null
  const offset=(r,c)=>(r-base)*w+c-col,base=i,col=j
  if(lcs)for(let r=x-1;r>=i;r--)for(let c=y-1;c>=j;c--){
    const k=offset(r,c)
    lcs[k]=a[r]===b[c]?1+lcs[k+w+1]:Math.max(lcs[k+1],lcs[k+w])
  }
  while(i<x||j<y){
    if(i<x&&j<y&&a[i]===b[j]){same();continue}
    const from=i,to=j
    if(!lcs){i=x;j=y}
    else while((i<x||j<y)&&!(i<x&&j<y&&a[i]===b[j])){
      const k=offset(i,j)
      if(i<x&&(j===y||lcs[k+w]>=lcs[k+1]))i++
      else j++
    }
    const old=a.slice(from,i).join(''),add=b.slice(to,j).join('')
    const range={start:pos,end:pos+old.length},target={start:dest,end:dest+add.length}
    const flags=[]
    const covered=active.filter(m=>overlaps(m,range)).sort((a,b)=>a.start-b.start)
    let through=pos
    for(const m of covered)if(m.start<=through)through=Math.max(through,m.end)
    if(!covered.length||through<range.end)flags.push('Вне выделения')
    if(active.some(m=>m.type==='PRESERVE'&&overlaps(m,range)))flags.push('Защищено')
    if(oldTags.some(m=>overlaps(m,range))||newTags.some(m=>overlaps(m,target)))flags.push('Команда')
    const accept=!flags.includes('Вне выделения')&&!flags.includes('Защищено')
    result.push({...range,old,add,flags,accept})
    pos=range.end;dest=target.end
  }
  result.push({old:a.slice(x).join('')})
  return result
}
export const merge=parts=>parts.map(p=>p.accept?p.add:p.old).join('')
