export function accessPass(pass,projects,reduced){
  const [front,back]=pass.querySelectorAll('.badge')
  const profile=document.querySelector('#pass-profile')
  let x=0,y=0,grab,moved=false,frame

  function place(dx,dy){
    x=dx
    y=dy
    pass.style.setProperty('--dx',x+'px')
    pass.style.setProperty('--dy',y+'px')
    pass.style.setProperty('--stretch',1+y/innerHeight*1.8)
  }

  pass.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('.pass-resume'))return
    cancelAnimationFrame(frame)
    const card=pass.getBoundingClientRect()
    const space=document.querySelector('#contact h2').getBoundingClientRect().top-card.bottom+y
    const sideways=Math.min(innerWidth*.16,innerHeight*.28)
    const pull=innerHeight>=innerWidth?Math.max(22,space-8):innerHeight*.145
    // Start from the current extension even when grabbed mid-bounce.
    const offset=(value,limit)=>limit*Math.atanh(Math.max(-.98,Math.min(.98,value/limit)))
    grab={id:e.pointerId,left:e.clientX,top:e.clientY,sideways,pull,x:offset(x,sideways),y:offset(y,pull)}
    moved=false
    e.target.setPointerCapture(e.pointerId)
  }
  pass.onpointermove=e=>{
    if(grab?.id!==e.pointerId)return
    const dx=e.clientX-grab.left,dy=e.clientY-grab.top
    if(!moved&&Math.hypot(dx,dy)<5)return
    moved=true
    const {sideways,pull}=grab
    place(sideways*Math.tanh((grab.x+dx)/sideways),pull*Math.tanh((grab.y+dy)/pull))
  }
  pass.onlostpointercapture=e=>{
    if(grab?.id!==e.pointerId)return
    grab=null
    if(reduced.matches||(!x&&!y))return place(0,0)
    const start=performance.now(),dx=x,dy=y
    // The elastic recoils faster than the sideways pendulum swing.
    function settle(now){
      const t=(now-start)/1000
      if(t>=1.4||reduced.matches||pass.closest('[inert]'))return place(0,0)
      const spring=(rate,drag)=>Math.exp(-drag*t)*(Math.cos(rate*t)+drag/rate*Math.sin(rate*t))
      place(dx*spring(10,5),dy*spring(20,8))
      frame=requestAnimationFrame(settle)
    }
    frame=requestAnimationFrame(settle)
  }
  for(const face of [front,back]){
    face.querySelector('.turn').onclick=e=>{
      if(moved&&e.detail)return
      front.inert=face===front
      back.inert=face===back
      if(!e.detail)pass.querySelector('.badge:not([inert]) .turn').focus({preventScroll:true})
    }
  }
  pass.querySelector('.pass-resume').onclick=()=>{
    const list=profile.querySelector('ul')
    if(!list.childElementCount)for(const project of projects){
      const row=document.createElement('li')
      row.append(project.querySelector('strong').cloneNode(true),project.querySelector('small').cloneNode(true))
      list.append(row)
    }
    profile.showModal()
  }
}
