import {desktop,ramp,smooth} from './display.js'

import {projectSigns,stops} from './projects.js'
import {accessPass} from './access-pass.js'

const $=selector=>document.querySelector(selector)
const sections=Array.from(document.querySelectorAll('main section'))
const points=[0,15,52,stops[0],100]
const details=Array.from(document.querySelectorAll('#about p,#about .primary'))
const nav=Array.from(document.querySelectorAll('nav a'))
const cover=$('#cover'), shade=$('#shade'), world=$('#world')
const pass=$('#contact .pass')
const mobile=matchMedia(cover.querySelector('source').media).matches
const tour=$('.tour'), scrollButton=$('.scroll')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const weather=$('#weather'), ctx=weather.getContext('2d')
const drops=Array.from({length:160},()=>[Math.random(),Math.random(),Math.random()])
const meter=sections.map((section,i)=>{
  const button=document.createElement('button')
  button.ariaLabel=['Home','Workstation','About','Projects','Contact'][i]
  button.onclick=()=>travel(points[i])
  $('.meter div').append(button)
  return button
})
let feedback
$('.copy').onclick=async()=>{
  const mail=$('.mail'),status=$('.email [role="status"]')
  clearTimeout(feedback)
  try{
    await navigator.clipboard.writeText(mail.href.slice('mailto:'.length))
    status.textContent='Email copied'
  }catch{
    getSelection().selectAllChildren(mail)
    status.textContent='Address selected · Copy manually'
  }
  feedback=setTimeout(()=>status.textContent='',2400)
}
const screen=desktop()
const projects=projectSigns(stop,travel)
accessPass(pass,projects.links,reduced)
let draw, dirty=true
const pointer={x:0,y:0,active:0}
let hovering=false
function fallback(){
  document.body.classList.remove('immersive')
  const work=$('.work')
  work.removeAttribute('style')
  for(const a of projects.links){
    a.removeAttribute('style')
    a.inert=false
  }
  work.replaceChildren(...projects.links)
  world.replaceChildren()
  $('#fallback').append(screen.canvas)
  draw=p=>screen.paint(p)
  dirty=true
}
const context=document.createElement('canvas').getContext('webgl2',{antialias:!mobile||devicePixelRatio<1.5})
if(context){
  context.canvas.addEventListener('webglcontextlost',fallback)
  import('./world.js').then(async ({createWorld})=>{
    draw=await createWorld(world,screen,context,projects,cover.querySelector('img'),mobile)
    document.body.classList.add('immersive')
    dirty=true
  }).catch(error=>{console.warn('Using canvas mode',error);fallback()})
}else fallback()

const extent=()=>document.body.offsetHeight-innerHeight
const progress=()=>scrollY/extent()*100
const seek=p=>window.scrollTo(0,p*extent()/100)
let playing=false,current=-1,p=progress(),prev=performance.now(),jump
let mx=0,my=0,x=0,y=0
function stop(){
  playing=false
  jump=null
  tour.ariaPressed='false'
  tour.lastElementChild.textContent='Play tour'
}
function travel(end){
  stop()
  if(reduced.matches){seek(end);return}
  jump={start:p,end,t:performance.now(),duration:Math.min(1850,500+Math.abs(p-end)*18)}
}
for(const link of document.querySelectorAll('a[href^="#"]')){
  link.onclick=e=>{
    e.preventDefault()
    travel(points[sections.indexOf($(link.hash))])
  }
}
scrollButton.onclick=()=>travel(points[(current+1)%5])
tour.onclick=()=>{
  if(playing)return stop()
  if(p>=99){seek(0);p=0}
  jump=null
  playing=true
  tour.ariaPressed='true'
  tour.lastElementChild.textContent='Pause tour'
}
for(const type of ['wheel','touchstart','keydown','pointerdown']){
  addEventListener(type,e=>{
    if(e.target.closest?.('.tour')&&(type!=='keydown'||[' ','Enter'].includes(e.key)))return
    if(type!=='keydown'||['ArrowUp','ArrowDown','PageUp','PageDown','End','Home',' ','Escape'].includes(e.key))stop()
  },{passive:true})
}
addEventListener('pointermove',e=>{
  if(e.isPrimary){
    hovering=true
    pointer.x=e.clientX/innerWidth-.5
    pointer.y=e.clientY/innerHeight-.5
    if(e.pointerType!=='touch'){
      mx=pointer.x
      my=pointer.y
    }
  }
})
document.addEventListener('pointerleave',()=>hovering=false)
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')hovering=false})
addEventListener('pointercancel',()=>hovering=false)
addEventListener('resize',()=>{dirty=true})
document.fonts.ready.then(()=>dirty=true)
function chapter(i){
  current=i
  sections.forEach((s,j)=>{
    s.inert=j!==i
    if(j===i)meter[j].setAttribute('aria-current','step')
    else meter[j].removeAttribute('aria-current')
  })
  nav.forEach(a=>{
    if(a.hash==='#'+sections[i===1?0:i].id)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  $('.meter strong').textContent='0'+(i+1)
  scrollButton.lastElementChild.textContent=['Scroll to explore','Skip to about','Next projects','Get in touch','Back to top'][i]
}
function atmosphere(t,intro,portal){
  if(weather.width!==innerWidth||weather.height!==innerHeight){
    weather.width=innerWidth
    weather.height=innerHeight
  }
  ctx.clearRect(0,0,innerWidth,innerHeight)
  for(const [a,b,k] of drops){
    if(intro){
      ctx.fillStyle='rgba(221,255,151,'+(.04+k*.19)+')'
      const xx=(innerWidth<700?a:.5+.5*a)*innerWidth
      ctx.fillRect(xx,((b+t*(k+.22)*.55)%1)*innerHeight*.32,1,k*16)
    }else{
      const depth=(k+portal*1.15+t*.085)%1
      ctx.fillStyle='rgba(186,255,76,'+depth+')'
      ctx.font=(9+depth**4*56)+'px monospace'
      const scale=.18+depth**3*2.2
      const u=(a-.5)*scale,v=(b-.5)*scale
      const posX=(.5+u)*innerWidth,posY=(.5+v)*innerHeight
      ctx.fillText(k>.5?'1':'0',posX,posY)
      ctx.strokeStyle='rgba(186,255,76,'+depth*.36+')'
      ctx.beginPath()
      ctx.moveTo(posX,posY)
      ctx.lineTo(posX-u*innerWidth*.24,posY-v*innerHeight*.24)
      ctx.stroke()
    }
  }
}
function frame(now){
  requestAnimationFrame(frame)
  // Keep idle animations at 30 fps on phones. Swipes and tours use every frame.
  if(mobile&&!dirty&&!playing&&!jump&&!hovering&&now-prev<32&&Math.abs(progress()-p)<.012)return
  const dt=Math.min((now-prev)*.001,.16)
  prev=now
  const still=reduced.matches&&!playing
  if(playing&&!draw)return
  if(playing){
    const reading=(p>27&&p<40)||(p>44&&p<55)
    const typing=smooth(p,2.05,2.7)*(1-smooth(p,3.61,3.99))
    p=Math.min(100,p+dt*(reading?1.65:2.8-2.2*typing))
    seek(p)
    if(p===100)stop()
  }else if(jump){
    const t=ramp(now,jump.t,jump.t+jump.duration)
    p=jump.start+(jump.end-jump.start)*smooth(t,0,1)
    seek(p)
    if(t===1)jump=null
  }else{
    const diff=progress()-p
    if(still||Math.abs(diff)<.012){
      if(!diff&&!dirty&&(still||p>=26&&p<42))return
      p=progress()
    }else{
      const orbit=smooth(p,12,14)*(1-smooth(p,18.5,21))
      if(mobile){
        // Limit a flick through the desk orbit, but catch up on long swipes.
        const step=Math.min(dt,.05)
        const speed=12-5*orbit+Math.abs(diff)*2.5
        p+=Math.sign(diff)*Math.min(speed*step,Math.abs(diff)*(1-Math.exp(-step*9)))
      }else p+=diff*(1-Math.exp(-dt*(10-5.5*orbit)))
    }
  }
  dirty=false
  const time=still?0:now*.001
  x=still?0:x+(mx-x)*(1-Math.exp(-dt*6))
  y=still?0:y+(my-y)*(1-Math.exp(-dt*6))
  pointer.active+=((hovering&&!still?1:0)-pointer.active)*(1-Math.exp(-dt*9))
  projects.update(p,dt,still)
  const i=p<4?0:p<48?1:p<56?2:p<91?3:4
  if(i!==current)chapter(i)
  const alpha=[
    1-smooth(p,0,innerWidth/innerHeight<.8?2.45:3.9),
    smooth(p,4,7)*(1-smooth(p,43,46)),
    smooth(p,47.6,49.4)*(1-smooth(p,54.5,56)),
    smooth(p,55.8,58)*(1-smooth(p,88,91)),
    smooth(p,90,95)
  ]
  sections.forEach((s,j)=>{
    const a=alpha[j]
    s.style.visibility=a>0?'visible':'hidden'
    if(!a)return
    s.style.opacity=a
    const shift=(1-a)*(p>points[j]?-42:42)
    if(j===4){
      s.style.setProperty('--drop',still?0:1-a)
      pass.style.setProperty('--x',x.toFixed(3))
      pass.style.setProperty('--y',y.toFixed(3))
    }else s.style.transform=(!still&&j!==1)?'translateY('+shift+'px)':'none'
  })
  if(alpha[2])details.forEach((item,j)=>{
    const reveal=still?1:smooth(p,49+j*.55,50.4+j*.55)
    item.style.opacity=reveal
    item.style.visibility=reveal?'inherit':'hidden'
    item.style.translate='0 '+(1-reveal)*22+'px'
  })
  const intro=1-smooth(p,0,6)
  cover.style.opacity=intro
  if(intro>0){
    cover.style.transform=still?'none':'scale('+(1.019+(1-intro)*.15)+') translate('+(-x*.9)+'%,'+(-y*.85)+'%)'
  }
  const portal=smooth(p,42,45)*(1-smooth(p,47,49.5))
  if(!still&&(intro||portal))atmosphere(time,intro,ramp(p,42,49.5))
  weather.style.opacity=still?0:intro+portal
  const flash=still?0:smooth(p,43,45)*(1-smooth(p,47.1,49))
  shade.style.backgroundColor=flash?'rgba(3,5,8,'+flash+')':''
  const immersive=document.body.classList.contains('immersive')
  shade.style.opacity=Math.max(flash,alpha[2],immersive?0:alpha[3]*.8)
  const scene=still?(p<4?0:p<25?points[1]:p<45?Math.min(p,40):p<56?points[2]:p<91?stops[projects.index]:100):p
  if(draw&&alpha[4]<1)draw(scene,x,y,time,pointer)
  const label=p<25?'01   /   Workstation':p<31?'02   /   Proxy':p<39?'03   /   Repeater':''
  if($('.scene-label').textContent!==label)$('.scene-label').textContent=label
  $('.scene-label').hidden=!label
}
requestAnimationFrame(frame)
