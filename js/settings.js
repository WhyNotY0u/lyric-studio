export const defaults={theme:'system',limit:20}
export const options={rhyme:'Сохранить рифму',rhythm:'Сохранить ритм',syllables:'Сохранить количество слогов по возможности',meaning:'Сохранить смысл',commands:'Сохранить музыкальные команды'}
export const initial=()=>({...Object.fromEntries(Object.keys(options).map(k=>[k,true])),custom:'',protect:true})
