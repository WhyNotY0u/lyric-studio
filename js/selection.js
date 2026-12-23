export function segments(text,granularity='word'){
  if(typeof Intl.Segmenter==='function'){
    return Array.from(new Intl.Segmenter(undefined,{granularity}).segment(text),p=>({start:p.index,end:p.index+p.segment.length,word:p.isWordLike??true}))
  }
  const re=granularity==='sentence'?/[^.!?。！？\n]+[.!?。！？]*|./gsu:
  granularity==='grapheme'?/\p{Regional_Indicator}{2}|.\p{M}*\p{Emoji_Modifier}?(?:\u200d.\p{M}*\p{Emoji_Modifier}?)*/gsu:
  /[\p{L}\p{M}\p{N}]+(?:['’ʻ][\p{L}\p{M}\p{N}]+)*|./gsu
  return Array.from(text.matchAll(re),m=>({start:m.index,end:m.index+m[0].length,word:granularity!=='word'||/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(m[0])}))
}
