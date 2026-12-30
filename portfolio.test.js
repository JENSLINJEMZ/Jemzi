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
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',error=>errors.push(error.message))
    page.on('download',file=>errors.push('Unexpected download '+file.suggestedFilename()))
    page.on('request',request=>{
      if(/\.(bin|points)$/i.test(new URL(request.url()).pathname))errors.push(request.url())
    })
    page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
    if(fallback)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args)
      }
    })
    await page.addInitScript(deny=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
        if(deny)throw new Error('Clipboard unavailable')
        window.copied=value
      }}})
    },fallback)
    await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
    await page.locator(fallback?'#fallback canvas':'body.immersive #world canvas').waitFor({state:'attached'})
    const portrait=page.locator('#cover img')
    assert.match(await portrait.getAttribute('src'),/binary-rain\.png$/)
    assert.equal(await portrait.evaluate(img=>img.naturalWidth),1254)
    assert.equal(await portrait.isVisible(),fallback)
    if(!mobile){
      await page.reload({waitUntil:'networkidle'})
      await page.waitForSelector('body.immersive #world canvas')
      await page.goto(new URL('avatar.html',page.url()).href)
      const previews=new Set()
      for(let i=1;i<=4;i++){
        await page.locator('#styles button').nth(i-1).click()
        assert.equal(await page.locator('#try').getAttribute('href'),'./?look='+i)
        previews.add((await page.locator('canvas').screenshot()).toString('base64'))
      }
      assert.equal(previews.size,4)
      for(const name of ['Side','Back','Full body','Face']){
        const button=page.getByRole('button',{name,exact:true})
        await button.click()
        assert.equal(await button.getAttribute('aria-pressed'),'true')
      }
      await page.click('#try')
      await page.waitForSelector('body.immersive #world canvas')
      assert.ok(page.url().endsWith('?look=4'))
      await page.evaluate(()=>scrollTo(0,(document.body.offsetHeight-innerHeight)*.163))
      await page.waitForSelector('#lab:not([inert])')
      await page.keyboard.press('Home')
      await page.waitForSelector('#home:not([inert]) .primary')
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
        if(i)await page.click('[aria-label="Next project"]')
        const link=page.locator('.work a').nth(i)
        await page.waitForFunction(i=>{
          const a=document.querySelectorAll('.work a')[i]
          return !a.inert&&a.style.opacity==='1'&&a.getBoundingClientRect().width>innerWidth*.4
        },i)
        await page.waitForTimeout(360)
        const rect=await link.boundingBox()
        const center=(rect.x+rect.width/2)/page.viewportSize().width
        assert.ok(mobile?Math.abs(center-.5)<.07:i%2?center>.6:center<.4)
        assert.equal(await page.locator('.work a:not([inert])').count(),1)
        assert.equal(await page.textContent('.district span'),'0'+(i+1)+' / 04')
        await link.click()
        assert.equal(await page.textContent('#project-title'),names[i])
        assert.equal(await page.getAttribute('dialog a','href'),await link.getAttribute('href'))
        await page.waitForTimeout(520)
        await page.keyboard.press('Escape')
        await page.waitForSelector('dialog',{state:'hidden'})
        await page.waitForTimeout(800)
      }
      await page.click('[aria-label="Previous project"]')
      await page.waitForFunction(()=>document.querySelector('.district span').textContent==='03 / 04')
    }
    await page.keyboard.press('End')
    await page.waitForSelector('#contact:not([inert]) .mail')
    const mail=await page.getAttribute('#contact .mail','href')
    assert.equal(mail,'mailto:jenslinjemz123@gmail.com')
    assert.equal(await page.locator('#contact .links a[href^="https://"]').count(),3)
    await page.getByRole('button',{name:'Copy email address'}).click()
    const address=await page.evaluate(()=>window.copied||getSelection().toString().trim())
    assert.equal(address,mail.slice(7))
    assert.match(await page.textContent('.email [role=status]'),fallback?/selected/:/copied/)
    await page.keyboard.press('Home')
    await page.waitForSelector('#home:not([inert]) .primary')
    if(!mobile){
      const scrollToPercent=p=>page.evaluate(n=>scrollTo(0,(document.body.offsetHeight-innerHeight)*n/100),p)
      await scrollToPercent(46)
      await page.waitForFunction(()=>document.querySelector('#weather').style.opacity==='1')
      await scrollToPercent(49)
      await page.waitForSelector('#about:not([inert]) h2')
      assert.equal(await page.locator('#about .primary').isVisible(),false)
    }
    await page.click('nav a[href="#about"]')
    await page.waitForSelector('#about:not([inert]) .primary')
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#about .primary')).opacity==='1')
    assert.ok(await page.evaluate(()=>scrollY/(document.body.offsetHeight-innerHeight)<.54))
    await page.close()
  }
  assert.deepEqual(errors,[])
})
