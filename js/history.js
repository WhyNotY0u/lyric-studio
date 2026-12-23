export const id=()=>crypto.randomUUID()

export function snapshot(s,name,note=''){
  return {id:id(),name,note,date:Date.now(),text:s.text,marks:structuredClone(s.marks)}
}

export function checkpoint(s,limit,name='Перед изменением',note=''){
  s.versions.unshift(snapshot(s,name,note))
  s.versions.length=Math.min(s.versions.length,limit)
}

export function restore(s,v){
  s.text=v.text
  s.marks=structuredClone(v.marks)
}

export function timeline(){
  const past=[],future=[]
  const state=s=>({text:s.text,marks:structuredClone(s.marks)})
  return {record(s){past.push(state(s));if(past.length>60)past.shift();future.length=0},
    move(s,redo){const [from,to]=redo?[future,past]:[past,future]
      if(!from.length)return false
      to.push(state(s));restore(s,from.pop());return true}}
}
