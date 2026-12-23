import {spawn} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
let update=false
const server=createServer((req,res)=>{
  const path=req.url==='/'?'index.html':req.url.slice(1)
  const mime={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.css':'text/css','.png':'image/png'}[extname(path)]
  if(!mime||!/^([a-z0-9-]+\/)*[a-z0-9-]+\.[a-z]+$/i.test(path)){res.writeHead(404);res.end();return}
  try{
    const data=readFileSync(path)
    res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store'})
    res.end(path==='sw.js'&&update?data.toString().replace('1.0.2','1.0.3'):data)
  }catch{res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(8177,'127.0.0.1',resolve))
const profile=mkdtempSync(join(tmpdir(),'lyric-test-'))
try{
  await session(false)
  await session(true)
}finally{server.close()}

async function session(restart){
const browser=spawn(process.env.BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--user-data-dir='+profile,'--headless=new','--no-first-run','--disable-gpu','--in-process-gpu','--remote-debugging-port=0','--disable-extensions','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-component-update','http://127.0.0.1:8177/'],{windowsHide:true})
const timeout=setTimeout(()=>{browser.kill();process.exit(1)},30000)
try{
  const url=await new Promise((resolve,reject)=>{
    browser.on('exit',code=>reject(Error('Exit '+code)))
    browser.stderr.on('data',buf=>{
      const match=String(buf).match(/DevTools listening on ws:\/\/([^/]+)/)
      if(match)resolve('http://'+match[1]+'/json')
      else if(String(buf).includes('FATAL'))console.error(String(buf).slice(0,240))
    })
  })
  await wait(1200);const pages=await (await fetch(url)).json()
  const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl)
  await new Promise(resolve=>ws.onopen=resolve)
  let id=0
  const queue=new Map(),errors=[]
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data)
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description)
    if(queue.has(msg.id))queue.get(msg.id)(msg)
  }
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    queue.set(++id,m=>{queue.delete(m.id);m.error?reject(m.error):resolve(m.result)})
    ws.send(JSON.stringify({id,method,params}))
  })
  const run=async expression=>{
    const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description)
    return r.result.value
  }
  await call('Runtime.enable')
  await call('Network.enable')
  await call('Emulation.setDeviceMetricsOverride',{width:375,height:812,mobile:true,deviceScaleFactor:2})
  await call('Page.navigate',{url:'http://127.0.0.1:8177/'})
  await wait(1400)
  console.log(await run('document.body.innerText'),errors)
  if(restart){
    await run("document.querySelector('.open').click()")
    assert.equal(await run("document.querySelector('#lyrics').value"),'Здравствуй мир')
    assert.deepEqual(errors,[])
    console.log('PASS restart')
    await call('Browser.close')
    ws.close()
    return
  }
  assert.equal(await run('document.documentElement.scrollWidth'),375)
  const widths=async()=>{
    for(const width of [320,390,1440,375]){
      await call('Emulation.setDeviceMetricsOverride',{width,height:812,mobile:width<600,deviceScaleFactor:1})
      assert.equal(await run('document.documentElement.scrollWidth<=document.documentElement.clientWidth'),true)
    }
  }
  await widths()
  await run('navigator.serviceWorker.ready.then(()=>true)')
  await run(`window.clickAct=a=>document.querySelector('[data-act="'+a+'"]').click();
  clickAct('new');document.querySelector('#name').value='Тест';document.querySelector('#body').value='Привет мир';clickAct('create');clickAct('select');document.querySelector('span[data-range]').click()`)
  await wait(400)
  assert.equal(await run('document.querySelector("#status").innerText'),'Сохранено')
  await widths()
  assert.equal(await run('document.documentElement.scrollWidth'),375)
  await run("clickAct('prompt')")
  assert.ok(await run('document.querySelector("#preview").textContent.includes("[[REPLACE: Привет]]")'))
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await call('Page.reload')
  await wait(1200)
  console.log(await run('document.body.innerText'),errors)
  assert.ok(await run('document.body.innerText.includes("Меток 1")'))
  await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
  await run(`window.clickAct=a=>document.querySelector('[data-act="'+a+'"]').click();
  document.querySelector('.open').click();clickAct('compare')
  document.querySelector('#answer').value='Здравствуй свет';clickAct('diff')`)
  assert.equal(await run("document.querySelectorAll('.change').length"),2)
  assert.deepEqual(await run("Array.from(document.querySelectorAll('.song-text'),e=>e.textContent)"),['Привет мир','Здравствуй свет','Здравствуй мир'])
  assert.equal(await run("document.querySelectorAll('.song-text button,.song-text .change').length"),0)
  assert.equal(await run("document.querySelectorAll('.warning').length"),1)
  assert.deepEqual(await run("Array.from(document.querySelectorAll('#counts b'),e=>e.textContent)"),['2','1','1'])
  await run("Promise.all(document.querySelector('dialog').getAnimations().map(a=>a.finished)).then(()=>true)")
  for(const width of [320,375,390,1440]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:650,mobile:width<600,deviceScaleFactor:1})
    assert.ok(await run(`['dialog','.review-body','.review-footer'].every(k=>{
      const el=document.querySelector(k);return el.scrollWidth<=el.clientWidth
    })`))
    assert.ok(await run(`(()=>{
      const body=document.querySelector('.review-body'),footer=document.querySelector('.review-footer')
      body.scrollTop=0
      const top=footer.getBoundingClientRect().top
      body.scrollTop=body.scrollHeight
      return footer.getBoundingClientRect().top===top&&footer.getBoundingClientRect().bottom<=innerHeight+1
    })()`))
  }
  await run("clickAct('chars');clickAct('words');clickAct('yes')")
  assert.equal(await run("document.querySelector('#final-text .song-text').textContent"),'Здравствуй свет')
  await run("clickAct('no')")
  assert.equal(await run("document.querySelector('#final-text .song-text').textContent"),'Привет мир')
  await run("clickAct('pick-0');clickAct('previewDiff');clickAct('asVersion');clickAct('snapshot-asVersion');clickAct('page-2');clickAct('view-1')")
  assert.ok(await run("document.querySelector('dialog').innerText.includes('Здравствуй мир')"))
  await run("window.confirm=()=>true;clickAct('restore');clickAct('page-1')")
  assert.equal(await run("document.querySelector('#lyrics').value"),'Здравствуй мир')
  await run(`clickAct('select')
  const unit=document.querySelector('#unit');unit.value='grapheme';unit.dispatchEvent(new Event('change',{bubbles:true}))
  const letter=document.querySelector('span[data-range]');letter.click();letter.click()`)
  assert.equal(await run("document.querySelector('.marked').textContent"),'З')
  await run("clickAct('undo');clickAct('redo');clickAct('marks')")
  assert.ok(await run("document.querySelector('dialog').innerText.includes('Комментарий')"))
  await run("clickAct('close');clickAct('page-3')")
  await widths()
  await wait(400)
  update=true
  await run("navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)")
  await wait(1200)
  assert.equal(await run("document.querySelector('#update').hidden"),false)
  await run("document.querySelector('#update').click()")
  await wait(1500)
  assert.ok(await run("caches.keys().then(keys=>keys.some(k=>k.endsWith('1.0.3')))"))
  await run("document.querySelector('.open').click()")
  assert.equal(await run("document.querySelector('#lyrics').value"),'Здравствуй мир')
  assert.deepEqual(errors,[])
  console.log('PASS')
  await call('Browser.close')
  ws.close()
}finally{
  clearTimeout(timeout)
  for(let i=0;i<30&&browser.exitCode===null;i++)await wait(100)
  if(browser.exitCode===null)browser.kill()
}
}
