import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import {Box3,Group,Texture,Vector3} from 'three'
import {figure,keyboardScale} from './figure.js'
import {seatedBody} from './seated.js'

for(const mobile of [false,true])test(`both hands reach the keys on ${mobile?'mobile':'desktop'}`,()=>{
  const {body,fingers}=seatedBody(new Texture(),new Texture(),new Texture(),new Texture(),mobile)
  assert.equal(fingers.length,8)
  for(const digit of fingers)digit.rotation.x=.075
  body.updateMatrixWorld()
  for(const [i,digit] of fingers.entries()){
    const tip=new Box3().setFromObject(digit)
    const center=tip.getCenter(new Vector3())
    assert.ok(center.x*(i%2?-1:1)>.1&&Math.abs(center.x)<.85*keyboardScale)
    assert.ok(tip.min.z>1.225-.29*keyboardScale&&tip.max.z<1.225+.29*keyboardScale)
    assert.ok(Math.abs(tip.min.y-.162*keyboardScale)<.008,'pressed fingertip meets the keycap')
  }
})

test('the opening portrait stays intact on forward and reverse scroll',()=>{
  const room=new Group(),art=new Texture({naturalWidth:1254})
  const outfit=new Texture(),side=new Texture(),mark=new Texture(),maskArt=new Texture()
  const draw=figure(room,art,new Vector3(0,1.29,2.27),outfit,side,mark,maskArt)
  const face=room.children.find(o=>o.isPoints)
  const garment=face.children.find(o=>o.material.uniforms.front?.value===outfit)
  assert.equal(garment.material.transparent,false)
  assert.equal(garment.material.uniforms.time,face.material.uniforms.time)
  assert.equal(garment.material.uniforms.reveal,face.material.uniforms.reveal)
  const {press,uv,position}=garment.geometry.attributes
  const contacts=new Set()
  for(let i=0;i<press.count;i++){
    if(press.getY(i)<.95)continue
    assert.ok(uv.getY(i)>.1&&uv.getY(i)<.15,'only the fingertips depress the keys')
    const width=position.getX(i)*638/(uv.getX(i)*1254-635)
    assert.ok(Math.abs(width-1.7*keyboardScale)<.005,'front and side keyboards have the same width')
    contacts.add(press.getX(i))
  }
  assert.equal(contacts.size,8,'four separate keystrokes on each hand')
  const sleeves=[],panels=[]
  let hood,drape
  room.traverse(part=>{
    const uniforms=part.material?.uniforms
    if(uniforms?.sleeve?.value)sleeves.push(part)
    if(uniforms?.hood?.value)hood=part
    else if(uniforms?.drape?.value)drape=part
    else if(uniforms?.pigment?.value.x<0&&!uniforms.sleeve.value)panels.push(part)
  })
  assert.equal(hood.material.uniforms.side.value,side)
  assert.equal(hood.material.uniforms.portrait.value,maskArt,'the side mask is separate from the opening portrait')
  assert.equal(hood.material.uniforms.time,face.material.uniforms.time)
  assert.equal(hood.material.transparent,false)
  assert.equal(drape.material.uniforms.lift,panels[0].material.uniforms.lift)
  assert.equal(drape.material.uniforms.portrait.value,maskArt,'the collar continues the hood fabric')
  assert.equal(drape.material.transparent,false)
  const {position:shape,fabricUV}=hood.geometry.attributes
  assert.equal(fabricUV.count,shape.count)
  const lenses=hood.children.filter(o=>o.isMesh&&o.material.transparent&&!o.material.map)
  assert.equal(lenses.length,2,'two tinted lenses follow the hood')
  const frames=lenses.map(o=>new Box3().setFromBufferAttribute(o.geometry.attributes.position))
  assert.ok(frames[0].max.x<0&&frames[1].min.x>0,'lenses sit on either side of the nose')
  const headset=new Set(),badges=[]
  hood.traverse(o=>{
    if(o!==hood)headset.add(o)
    if(o.material?.map===mark)badges.push(o)
  })
  assert.equal(badges.length,2,'each earcup has a JJ badge')
  assert.ok(badges[0].parent.position.x*badges[1].parent.position.x<0)
  const binding=new Box3().setFromBufferAttribute(fabricUV)
  assert.ok(binding.min.z<0&&binding.max.z>0,'the illuminated rim surrounds a recessed opening')
  const crown=1254*(1-fabricUV.getY(0)),collar=1254*(1-fabricUV.getY(fabricUV.count-1))
  assert.ok(Math.abs(crown-45)<.01&&Math.abs(collar-664)<.01,'hood maps from crown to collar in jj-hood.png')
  const cols=hood.geometry.parameters.widthSegments
  const rim=shape.count-1-cols
  const neck=new Vector3().fromBufferAttribute(shape,rim)
    .lerp(new Vector3().fromBufferAttribute(shape,rim+cols/2),.5)
  let brow=-Infinity,mask=-Infinity
  for(let i=cols/2;i<shape.count;i+=cols+1){
    const row=1254*(1-fabricUV.getY(i))
    if(row>155&&row<225)brow=Math.max(brow,shape.getZ(i))
    if(row>405&&row<465)mask=Math.max(mask,shape.getZ(i))
    if(row>330&&row<369){
      let hem=i
      while(hem<i+cols/2&&fabricUV.getZ(hem)<0)hem++
      assert.ok(Math.abs(fabricUV.getX(hem)*1254-540)<12,'hood rim follows the temple in the side reference')
      assert.ok(shape.getZ(i)-shape.getZ(hem)>.27,'the glasses stay clear of the hood')
    }
  }
  assert.ok(brow>mask&&brow-mask<.075,'the brow sits just ahead of the mask')
  assert.equal(panels.length,2)
  assert.equal(sleeves.length,2)
  for(const {material} of [...panels,...sleeves]){
    assert.equal(material.uniforms.front.value,outfit,'the shirt shares the opening artwork')
    assert.equal(material.transparent,true)
    const alpha=material.uniforms.opacity.value
    assert.ok(alpha>=.9&&alpha<1,'the fabric is only slightly translucent')
  }
  const edges=[]
  for(const panel of panels){
    assert.equal(panel.material.uniforms.side.value,side)
    const {position}=panel.geometry.attributes
    const width=panel.geometry.parameters.widthSegments
    for(let row=0;row<position.count;row+=width+1){
      edges.push(new Vector3().fromBufferAttribute(position,row),new Vector3().fromBufferAttribute(position,row+width))
    }
  }
  for(const sleeve of sleeves){
    assert.equal(sleeve.material.uniforms.side.value,side)
    const {fabricUV,position}=sleeve.geometry.attributes
    assert.equal(fabricUV.count,position.count)
    assert.equal(sleeve.material.uniforms.lift,panels[0].material.uniforms.lift,'the seam moves together during breathing')
    for(let i=0;i<=sleeve.geometry.parameters.widthSegments;i++){
      const point=new Vector3().fromBufferAttribute(position,i)
      assert.ok(edges.some(edge=>edge.distanceTo(point)<1e-6),'sleeve joins the torso at every stitch')
    }
    const shoulder=1453*(1-fabricUV.getY(0)),cuff=1453*(1-fabricUV.getY(fabricUV.count-1))
    assert.ok(shoulder>=506&&shoulder<=538&&cuff>=655&&cuff<=765,'sleeve runs from shoulder to cuff in side.png')
    const bounds=new Box3().setFromObject(sleeve)
    assert.ok(bounds.max.y>.75&&bounds.min.z<1.7,'fabric extends from shoulder to cuff')
    assert.equal(sleeve.material.uniforms.time,face.material.uniforms.time)
  }
  const renderer={domElement:{width:1280,height:720}}
  const eye=new Vector3(-.41,1.46,.54)
  for(const p of [0,.5,1.45,2.8,3.45,4.99,5,14,17,14,4.99,3.45,2.8,.5,0]){
    eye.y=1.46+Math.min(p,4)*.25
    draw(p,0,0,12+p,renderer,{x:0,y:0,active:0},eye)
    assert.equal(sleeves[0].material.uniforms.time.value,12+p)
    assert.equal(face.visible,p<5)
    const visible=[]
    room.traverseVisible(o=>visible.push(o))
    assert.equal(visible.includes(garment),p>0&&p<5)
    assert.equal(visible.includes(sleeves[0]),p>=5)
    assert.equal(visible.includes(hood),p>=5)
    assert.equal(visible.includes(drape),p>=5)
    for(const badge of badges)assert.equal(visible.includes(badge),p>=5)
    assert.equal(hood.rotation.y,0,'hood stays directed at the screen')
    hood.updateMatrix()
    const joint=neck.clone().applyMatrix4(hood.matrix)
    const breath=panels[0].material.uniforms.lift.value
    assert.ok(joint.distanceTo(new Vector3(0,.816+breath,.166+.5*breath))<.001,
      'the base of the hood stays centred in the shirt as the head moves')
    if(!face.visible)continue
    assert.equal(face.material.uniforms.art.value,art)
    const {start,count}=face.geometry.drawRange
    assert.equal(start,0)
    assert.equal(count,627**2,'keep every particle of the opening portrait')
    const reveal=face.material.uniforms.reveal.value
    if(p===0)assert.equal(reveal,0)
    else if(p<2)assert.ok(reveal>0&&reveal<1)
    else assert.equal(reveal,1)
    const axis=face.getWorldDirection(new Vector3())
    assert.ok(axis.dot(eye.clone().sub(face.position).normalize())>.99999)
  }
  draw(16,0,0,0,renderer,{x:0,y:0,active:0},eye)
  assert.equal(sleeves[0].material.uniforms.time.value,0)
  const shoulders=new Box3(),head=new Box3(),v=new Vector3()
  room.updateMatrixWorld()
  const folds=new Box3().setFromObject(drape)
  assert.ok(folds.min.y<.8&&folds.max.y>.9&&folds.max.y<1.2,'the folds overlap the shoulders and stay below the headset')
  room.traverseVisible(part=>{
    if(!part.isMesh&&!part.isPoints)return
    if(headset.has(part)||part===drape)return
    const points=part.geometry.attributes.position
    for(let i=0;i<points.count;i++){
      v.fromBufferAttribute(points,i).applyMatrix4(part.matrixWorld)
      if(v.y>1.1){
        assert.ok(part===hood,'only the hood is visible above the shoulders')
        head.expandByPoint(v)
      }
      if(v.y>.5&&v.y<.8)shoulders.expandByPoint(v)
    }
  })
  const span=shoulders.getSize(new Vector3()),profile=head.getSize(new Vector3())
  const front=face.material.uniforms.width.value*.63 // hair spans 63% of the cover
  assert.ok(span.x/front>2.15&&span.x/front<2.45,'front shoulder width')
  assert.ok(span.x/profile.x>2.45&&span.x/profile.x<2.8,'rear shoulder width')
  assert.ok(span.z/profile.z>.8&&span.z/profile.z<1,'side profile depth')
  for(const sleeve of sleeves){
    // A world-height slice also catches the raised forearm in the typing pose.
    // Follow one cross-section of each sleeve just above the elbow instead.
    const arm=new Box3()
    const {position,uv}=sleeve.geometry.attributes
    const stride=sleeve.geometry.parameters.widthSegments+1
    const start=Math.round(.42/uv.getY(stride))*stride
    for(let i=start;i<start+stride;i++)arm.expandByPoint(v.fromBufferAttribute(position,i))
    const thickness=arm.getSize(v).z/profile.x
    assert.ok(thickness>.37&&thickness<.5,'upper arm thickness')
  }
})

test('production tour, navigation and fallback', async t => {
  const server = await preview({preview:{host:'127.0.0.1',port:0,open:false}})
  t.after(()=>server.close())
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  t.after(()=>browser.close())
  const errors=[]
  for(const mode of ["desktop","phone","fallback"]){
    const mobile=mode!=="desktop",fallback=mode==="fallback"
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{})
    page.setDefaultTimeout(7000)
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',error=>errors.push(error.message))
    let expectingResume=false
    page.on('download',file=>{
      if(!expectingResume)errors.push('Unexpected download '+file.suggestedFilename())
      expectingResume=false
    })
    page.on('request',request=>{
      const url=new URL(request.url())
      if(/\.(bin|points)$/i.test(url.pathname)||url.hostname==='target.com')errors.push(request.url())
    })
    page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
    if(fallback)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:get.call(this,type,...args)
      }
    })
    if(!mobile)await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.fillText
      window.displayText=new Set()
      CanvasRenderingContext2D.prototype.fillText=function(value,...args){
        if(this.canvas.width===720||this.canvas.width===2100)window.displayText.add(String(value))
        return draw.call(this,value,...args)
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
    assert.match(await portrait.evaluate(img=>img.currentSrc),mobile?/mobile\/binary-rain\.webp$/:/binary-rain\.png$/)
    assert.equal(await portrait.evaluate(img=>img.naturalWidth),mobile?864:1254)
    assert.equal(await portrait.isVisible(),fallback)
    const resume=page.getByRole('link',{name:'Download résumé (PDF)'})
    const download=page.waitForEvent('download')
    expectingResume=true
    if(mobile)await resume.tap()
    else await resume.click()
    const pdf=await download
    assert.equal(pdf.suggestedFilename(),'Jenslin-S-Resume.pdf')
    assert.deepEqual(await readFile(await pdf.path()),await readFile('public/Jenslin-S-Resume.pdf'))
    assert.equal(page.url(),server.resolvedUrls.local[0])
    if(mode==='phone'){
      const width=await page.locator('#world canvas').evaluate(canvas=>canvas.width)
      assert.ok(width>=390&&width<=527,'phone render resolution is bounded even at 3x density')
      await page.emulateMedia({reducedMotion:'no-preference'})
      await page.evaluate(()=>scrollTo(0,(document.body.offsetHeight-innerHeight)*.028))
      await page.waitForFunction(()=>{
        const opacity=Number(document.querySelector('#home').style.opacity)
        return opacity>0&&opacity<1
      })
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#home')).visibility==='hidden')
      await page.evaluate(()=>scrollTo(0,0))
      await page.waitForFunction(()=>document.querySelector('#home').style.opacity==='1')
      await page.emulateMedia({reducedMotion:'reduce'})
    }
    if(!mobile){
      await page.reload({waitUntil:'networkidle'})
      await page.waitForSelector('body.immersive #world canvas')
      await page.click('.tour')
      await page.waitForFunction(()=>scrollY>30)
      await page.click('.tour')
      assert.equal(await page.getAttribute('.tour','aria-pressed'),'false')
    }
    if(!fallback){
      if(mobile)await page.evaluate(()=>scrollTo(0,(document.body.offsetHeight-innerHeight)*.15))
      else await page.click('button[aria-label="Workstation"]')
      await page.waitForFunction(()=>Math.abs(scrollY/(document.body.offsetHeight-innerHeight)-.15)<.0005)
      await page.waitForSelector('button[aria-label="Workstation"][aria-current]',{state:'attached'})
      const assets=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname))
      if(mobile){
        for(const name of ['binary-rain','window','skyline','front','side','jj-hood'])
          assert.ok(assets.includes('/mobile/'+name+'.webp'),name)
        assert.ok(!assets.some(url=>url.endsWith('.png')&&url!=='/logos/minecraft.png'||url==='/window.webp'||url==='/skyline.webp'))
      }else{
        assert.ok(assets.includes('/side.png'))
        assert.ok(assets.includes('/jj-hood.png'))
      }
      assert.ok(!assets.includes('/shirt.png'))
      assert.ok(!assets.includes('/turnaround.png'))
      await page.keyboard.press('Home')
      await page.waitForSelector('#home:not([inert]) .primary')
    }
    await page.click('#home .primary')
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#projects')).opacity==='1')
    const repos=['BountyBastion','Minecraft-Server','Orbix','Nabula']
    assert.deepEqual(await page.locator('.work a').evaluateAll(links=>links.map(a=>a.href)),
      repos.map(repo=>'https://github.com/JENSLINJEMZ/'+repo))
    const logos=await page.locator('.work a').evaluateAll(links=>links.map(a=>
      [...a.querySelectorAll('img')].map(img=>img.naturalWidth&&new URL(img.src).pathname.split('/').pop())))
    assert.deepEqual(logos,[['bounty-bastion.svg'],['minecraft.png','minecraft.svg'],['orbits.svg'],['nebula.svg']])
    if(fallback){
      assert.ok(await page.locator('.work').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight))
    }else{
      const names=['BountyBastion','Minecraft Server','ORBits','Nebula']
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
        assert.ok((await page.textContent('dialog p')).includes(['Telegram','MinePulse','ORBits','Nebula'][i]))
        assert.equal(await page.getAttribute('dialog a','href'),await link.getAttribute('href'))
        await page.waitForTimeout(520)
        await page.keyboard.press('Escape')
        await page.waitForSelector('dialog',{state:'hidden'})
        await page.waitForTimeout(800)
      }
      await page.click('[aria-label="Previous project"]')
      await page.waitForFunction(()=>document.querySelector('.district span').textContent==='03 / 04')
    }
    if(mobile)await page.tap('nav a[href="#contact"]')
    else await page.keyboard.press('End')
    await page.waitForFunction(()=>document.querySelector('#contact').style.opacity==='1')
    const pass=page.locator('#contact .pass')
    const badge=await pass.locator('.badge').first().boundingBox()
    const title=await page.locator('#contact h2').boundingBox()
    assert.ok(mobile?badge.y+badge.height<title.y:badge.x>title.x+title.width,'the access pass clears the heading')
    assert.equal(await page.locator('.badge picture img').evaluate(img=>img.currentSrc),await portrait.evaluate(img=>img.currentSrc))
    const cx=badge.x+badge.width/2,cy=badge.y+badge.height/2
    const extension=()=>pass.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--dy')))
    await page.mouse.move(cx,cy)
    await page.mouse.down()
    await page.mouse.move(cx-35,cy+95,{steps:4})
    assert.ok(await extension()>40,'dragging stretches the lanyard')
    await page.mouse.up()
    if(mobile)assert.equal(await extension(),0,'reduced motion resets without bouncing')
    else{
      await page.waitForFunction(()=>parseFloat(document.querySelector('.pass').style.getPropertyValue('--dy'))<0)
      await page.waitForFunction(()=>document.querySelector('.pass').style.getPropertyValue('--dy')==='0px')
    }
    assert.ok(await pass.locator('.pass-back').evaluate(el=>el.inert),'dragging does not flip the pass')
    if(mobile)await page.touchscreen.tap(cx,cy)
    else await page.mouse.click(cx,cy)
    await page.getByRole('button',{name:'View résumé'}).click()
    assert.equal(await page.locator('#pass-profile li').count(),4)
    await page.keyboard.press('Escape')
    await page.locator('.pass-back .turn').press('Enter')
    assert.ok(await pass.locator('.pass-back').evaluate(el=>el.inert))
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
      await scrollToPercent(18)
      await page.waitForFunction(()=>displayText.has('Reconnaissance...')&&displayText.has('Inspector'))
      await page.evaluate(()=>displayText.clear())
      await page.waitForFunction(()=>displayText.has('Generating report...'))
      await scrollToPercent(31.8)
      await page.waitForFunction(()=>document.querySelector('.scene-label').textContent.includes('Repeater'))
      assert.ok(await page.evaluate(()=>displayText.has('"admin@123"')))
      await page.evaluate(()=>displayText.clear())
      await scrollToPercent(34.3)
      await page.waitForFunction(()=>displayText.has('""'))
      await page.evaluate(()=>displayText.clear())
      await scrollToPercent(40)
      await page.waitForFunction(()=>displayText.has('"success",'))
      const reply=await page.evaluate(()=>Array.from(displayText))
      const session=reply.find(s=>s.startsWith('session='))
      assert.match(session,/^session=[0-9a-f]{16};$/)
      assert.ok(reply.includes(`"' OR 1=1--"`))
      for(const value of ['HTTP/1.1 200 OK','"admin@target.com",','"admin",','"full"'])assert.ok(reply.includes(value),value)
      assert.ok(!reply.includes('"ACCESS GRANTED"'))
      await page.evaluate(()=>displayText.clear())
      await scrollToPercent(25)
      await page.waitForFunction(()=>displayText.has('HTTP history')&&displayText.has('"admin@123"'))
      assert.ok(await page.evaluate(s=>displayText.has(s),session),'same simulated session on reverse scroll')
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
