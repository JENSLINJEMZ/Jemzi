import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

test('production tour, navigation and fallback', async t => {
  const server = await preview({preview:{host:'127.0.0.1',port:0,open:false}})
  t.after(()=>server.close())
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  const errors=[]
  for(const mode of ["desktop","phone","fallback"]){
    const mobile=mode!=="desktop",fallback=mode==="fallback"
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},reducedMotion:'reduce'}:{})
    page.setDefaultTimeout(7000)
    page.on('pageerror',error=>errors.push(error.message))
    page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
    if(fallback)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args)
      }
    })
    await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
    await page.locator(fallback?'#fallback canvas':'body.immersive #world canvas').waitFor({state:'attached'})
    if(!mobile){
      await page.click('.tour')
      await page.waitForFunction(()=>scrollY>30)
      await page.click('.tour')
      assert.equal(await page.getAttribute('.tour','aria-pressed'),'false')
    }
    await page.click('#home .primary')
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#projects')).opacity==='1')
    assert.equal(await page.locator('.work a[href^="https://github.com/JENSLINJEMZ/"]').count(),4)
    if(fallback){
      assert.ok(await page.locator('.work').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight))
    }else{
      const names=['Sudo Society','ScreenSYNC','Nebula','ORBits']
      for(let i=0;i<4;i++){
        if(i&&(mobile||i===2))await page.click('[aria-label="Next project"]')
        const link=page.locator('.work a').nth(i)
        await link.click()
        assert.equal(await page.textContent('#project-title'),names[i])
        assert.equal(await page.getAttribute('dialog a','href'),await link.getAttribute('href'))
        await page.waitForTimeout(520)
        await page.keyboard.press('Escape')
        await page.waitForSelector('dialog',{state:'hidden'})
        await page.waitForTimeout(800)
      }
    }
    await page.keyboard.press('End')
    await page.waitForSelector('#contact:not([inert]) .mail')
    await page.keyboard.press('Home')
    await page.waitForSelector('#home:not([inert]) .primary')
    await page.click('nav a[href="#about"]')
    await page.waitForSelector('#about:not([inert]) .primary')
    await page.close()
  }
  assert.deepEqual(errors,[])
})
