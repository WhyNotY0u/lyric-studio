import test from 'node:test'
import assert from 'node:assert/strict'
import {song,filterSongs} from '../js/library.js'
import {toggle,revise} from '../js/annotations.js'
import {segments} from '../js/selection.js'
import {prompt,marked} from '../js/prompt-builder.js'
import {timeline,restore,checkpoint} from '../js/history.js'
import {encode,decode} from '../js/backup.js'
import {merge,compare} from '../js/comparison.js'
import {lyrics} from '../js/editor.js'
const make=()=>song('Пример','мир  мир\nночь')
test('creation, search, favorites',()=>{
  const s=make()
  assert.equal(filterSongs([s],0,'НОЧЬ','updated')[0],s)
  assert.deepEqual(filterSongs([s],1,'','created'),[])
})
test('word, nonadjacent duplicate, toggle off',()=>{
  const s=make()
  for(const p of segments(s.text).filter(p=>p.word).slice(0,2))toggle(s,p.start,p.end,'IMPROVE')
  assert.deepEqual(s.marks.map(m=>m.start),[0,5])
  toggle(s,0,3,'IMPROVE')
  assert.equal(s.marks[0].start,5)
})
test('letter, color, comment',()=>{
  const s=make()
  toggle(s,1,2,'REPLACE')
  toggle(s,1,2,'COMMENT','ритм')
  assert.equal(marked(s),'м[[COMMENT: и | ритм]]р  мир\nночь')
})
test('line, conflict, preservation of whitespace',()=>{
  const s=make()
  toggle(s,0,3,'IMPROVE')
  toggle(s,0,8,'PRESERVE')
  assert.equal(marked(s),'[[PRESERVE: мир  мир]]\nночь')
  assert.equal(s.text,make().text)
})
test('undo redo',()=>{
  const s=make(),t=timeline()
  t.record(s);toggle(s,0,3,'IMPROVE');t.move(s,false)
  assert.equal(s.marks.length,0)
  t.move(s,true);assert.equal(s.marks.length,1)
})
test('shift and ambiguous edit',()=>{
  const s=make()
  toggle(s,5,8,'REPLACE')
  revise(s,'а '+s.text)
  assert.equal(s.marks[0].start,7)
  revise(s,'а мир  мэр\nночь')
  assert.ok(s.marks[0].review)
  assert.equal(marked(s),s.text)
})
test('prompt escaping and commands',()=>{
  const s=song('t','[Verse]\n[[a|b]] \\')
  assert.equal(toggle(s,0,4,'REPLACE'),false)
  assert.ok(prompt(s).startsWith('Измени только отмеченные фрагменты.'))
  assert.ok(prompt(s).includes('\\[\\[a\\|b\\]\\] \\\\'))
})
test('protected, command, outside',()=>{
  const s=song('t','[Verse] night rain')
  toggle(s,8,13,'PRESERVE')
  const p=compare(s,'[Outro] day snow')
  const flags=p.flatMap(x=>x.flags||[])
  for(const flag of ['Защищено','Команда','Вне выделения'])assert.ok(flags.includes(flag))
  assert.equal(merge(p),s.text)
  p.forEach(x=>{if(x.flags)x.accept=true})
  assert.equal(merge(p),'[Outro] day snow')
  p.forEach(x=>x.accept=false)
  assert.equal(merge(p),s.text)
})
test('version limit and restore',()=>{
  const s=make()
  toggle(s,0,3,'IMPROVE')
  checkpoint(s,1);checkpoint(s,1)
  revise(s,'')
  restore(s,s.versions[0])
  assert.equal(s.marks[0].quote,'мир')
  assert.equal(s.versions.length,1)
  assert.equal(s.original.text,s.text)
})
test('backup round trip, duplicate and corruption',()=>{
  const s=make()
  toggle(s,0,3,'IMPROVE');checkpoint(s,2)
  const raw=encode([s])
  assert.deepEqual(decode(raw).songs,[s])
  assert.notEqual(decode(raw,[s]).songs[0].id,s.id)
  assert.throws(()=>decode(raw.replace('IMPROVE','__proto__')))
})
test('Unicode, fallback, escaping HTML',()=>{
  const text='  салом қазақ 안녕 😍 👩🏽‍💻\n Oʻzbek <img>'
  const saved=Intl.Segmenter
  try{
    for(const engine of [saved,undefined]){
      Intl.Segmenter=engine
      const parts=segments(text,'grapheme').map(p=>text.slice(p.start,p.end))
      assert.equal(parts.join(''),text)
      assert.ok(parts.includes('👩🏽‍💻'))
      assert.ok(!lyrics(song('t',text),'word').includes('<img>'))
    }
  }finally{Intl.Segmenter=saved}
})
test('diff round trips',()=>{
  for(const a of ['','a','a a','\n💜a','x\ny'])
  for(const b of ['','a b','  a','\n💜','x\n\nz'])
  for(const mode of ['word','grapheme']){
    const p=compare(song('t',a),b,mode)
    assert.equal(merge(p),a)
    p.forEach(x=>{if(x.flags)x.accept=true})
    assert.equal(merge(p),b)
    assert.equal(p.map(x=>x.old).join(''),a)
  }
})
test('repeated words keep individual positions and decisions',()=>{
  const s=song('t',Array(7).fill('ТЕСТ').join(' '))
  for(const start of [0,30])toggle(s,start,start+4,'REPLACE')
  const p=compare(s,'БЛЕСК ГЛАЗ ТЕСТ ТЕСТ ТЕСТ ТЕСТ ВАЛЬС')
  assert.deepEqual(p.filter(x=>x.flags).map(x=>[x.start,x.accept]),[[0,true],[5,false],[30,true]])
  assert.equal(merge(p),'БЛЕСК ТЕСТ ТЕСТ ТЕСТ ТЕСТ ТЕСТ ВАЛЬС')
})
test('single grapheme replacement without splitting emoji',()=>{
  const s=song('t','мир 👩🏽‍💻')
  toggle(s,1,2,'IMPROVE')
  const p=compare(s,'мэр 💜','grapheme')
  assert.equal(merge(p),'мэр 👩🏽‍💻')
  assert.deepEqual(p.filter(x=>x.flags).map(x=>x.old),['и','👩🏽‍💻'])
})
test('word deletion, blank lines and spaces round trip',()=>{
  const s=song('t','Я люблю тебя\n\n  Припев\n')
  const next='Я тебя\n\n  Припев\nНовая строка\n'
  const p=compare(s,next)
  const changes=p.filter(x=>x.flags)
  assert.equal(changes.length,2)
  assert.equal(changes[0].old,'люблю ')
  assert.equal(changes[1].add,'Новая строка\n')
  assert.equal(merge(p),s.text)
  changes[1].accept=true
  assert.equal(merge(p),s.text+'Новая строка\n')
  changes[0].accept=true
  assert.equal(merge(p),next)
})
