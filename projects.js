import {panel} from './display.js'

// Oscilloscope-style marks for the four illuminated facades.
function artwork(i) {
  const {c,canvas}=panel(400,400)
  c.translate(200,200)
  if(i===3)c.translate(-58,-97)
  c.lineWidth=1.7
  for(let j=0;j<49;j++){
    const t=j/48
    c.strokeStyle='rgba(200,255,95,'+(.35+.64*t)+')'
    c.beginPath()
    if(i===0){
      const k=165-t*91
      for(let v=0;v<=6;v++){
        const a=v*Math.PI/3+t*1.03
        c.lineTo(k*Math.sin(a),k*Math.cos(a))
      }
    }else if(i===1){
      const x=300*t-150,h=30+120*Math.pow(Math.sin(7*t),2)*Math.sin(t*3)
      c.roundRect(x,-h,3,h*2,2)
    }else if(i===2){
      c.ellipse(0,0,59+24*Math.sin(t*13),160,t*Math.PI,0,Math.PI*2)
    }else{
      c.ellipse(0,0,158*Math.cos((t-.5)*2.9),27+15*Math.sin(t*12),-.54,0,Math.PI*2)
      c.stroke()
      c.translate(2.43,4.05)
    }
    c.stroke()
  }
  return canvas
}

export function projectSigns(stop,seek){
  const links=Array.from(document.querySelectorAll('.work a'))
  const modal=document.querySelector('dialog')
  const district=document.querySelector('.district')
  const stops=[73,78,84,88.5]
  const state={links,focus:0,selected:0}
  let index=0,opened=false
  const mobile=()=>innerWidth/innerHeight<1.08
  const details=[
    'Form a team, pick a security challenge and track your position on the leaderboard. Sudo Society is my capture-the-flag competition platform.',
    'ScreenSYNC samples colors around the edges of a phone or desktop display and maps them to individual Bluetooth LEDs for ambient lighting.',
    'Nebula brings group conversations, replies and voice rooms together. It uses Socket.IO for messaging and WebRTC for live audio.',
    'ORBits is a floating desktop companion for Windows. Share a screen, then ask questions by voice or text while keeping your workspace in view.'
  ]
  links.forEach((a,i)=>{
    const mark=artwork(i)
    mark.setAttribute('aria-hidden','true')
    a.prepend(mark)
    a.dataset.number='0'+(i+1)
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!document.body.classList.contains('immersive'))return
      e.preventDefault()
      stop()
      state.selected=i
      modal.querySelector('.eyebrow').textContent=a.querySelector('small').textContent
      modal.querySelector('h2').textContent=a.querySelector('strong').textContent
      modal.querySelector('p').textContent=details[i]
      modal.querySelector('a').href=a.href
      opened=true
      modal.showModal()
    }
  })
  modal.querySelector('button').onclick=()=>modal.close()
  modal.onclick=e=>{if(e.target===modal&&!modal.matches(':hover'))modal.close()}
  modal.onclose=()=>{opened=false}
  function step(dir){
    const count=mobile()?4:2
    const next=(index+dir+count)%count
    seek(stops[next*(mobile()?1:2)])
  }
  district.firstElementChild.onclick=()=>step(-1)
  district.lastElementChild.onclick=()=>step(1)
  state.update=(p,dt,still)=>{
    index=mobile()?(p<75.5?0:p<81?1:p<86.5?2:3):Number(p>=81)
    const label=mobile()?'0'+(index+1)+' / 04':index?'03 — 04':'01 — 02'
    if(district.children[1].textContent!==label)district.children[1].textContent=label
    const target=Number(opened&&!still)
    state.focus+=(target-state.focus)*(1-Math.exp(-dt*6))
  }
  return state
}
