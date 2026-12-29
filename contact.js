import * as T from 'three'
import { panel } from './display.js'

// A single closed outline keeps the swept rim continuous through the tail.
function atSign(){
  const s=new T.Shape()
  s.moveTo(.687,-.725)
  s.bezierCurveTo(.51,-.91,.28,-1,0,-1)
  s.bezierCurveTo(-.56,-1,-1,-.58,-1,0)
  s.bezierCurveTo(-1,.56,-.56,1,0,1)
  s.bezierCurveTo(.6,1,1,.59,1,.052)
  s.bezierCurveTo(1,-.266,.835,-.49,.58,-.49)
  s.bezierCurveTo(.45,-.49,.345,-.433,.31,-.322)
  s.bezierCurveTo(.224,-.44,.123,-.5,-.05,-.5)
  s.bezierCurveTo(-.341,-.5,-.519,-.301,-.519,-.031)
  s.bezierCurveTo(-.519,.29,-.313,.531,-.036,.531)
  s.bezierCurveTo(.125,.531,.24,.464,.309,.355)
  s.lineTo(.328,.49)
  s.lineTo(.511,.49)
  s.lineTo(.451,-.107)
  s.bezierCurveTo(.42,-.402,.835,-.354,.835,.043)
  s.bezierCurveTo(.835,.485,.495,.831,0,.831)
  s.bezierCurveTo(-.468,.831,-.831,.466,-.831,0)
  s.bezierCurveTo(-.831,-.487,-.472,-.831,0,-.831)
  s.bezierCurveTo(.227,-.831,.419,-.748,.56,-.602)
  s.closePath()
  const hole=new T.Path()
  hole.absellipse(-.02,.014,.30,.335,0,Math.PI*2,true,-.32)
  s.holes.push(hole)
  const body=new T.ExtrudeGeometry(s,{depth:.23,curveSegments:24,bevelSegments:6,bevelSize:.027,bevelThickness:.032})
  body.translate(0,0,-.115)

  const {canvas,c,box}=panel(768,768)
  const gradient=c.createLinearGradient(160,0,500,768)
  gradient.addColorStop(0,'#f3ffca')
  gradient.addColorStop(.33,'#d7ff4a')
  gradient.addColorStop(.72,'#a4e600')
  gradient.addColorStop(1,'#62940d')
  box(0,0,768,768,gradient)
  for(let y=0;y<768;y+=7)for(let x=0;x<768;x+=7)box(x,y,2.5,2.5,'#132b1240')
  const face=new T.CanvasTexture(canvas)
  face.colorSpace=T.SRGBColorSpace
  face.repeat.set(.48,.48)
  face.offset.set(.5,.5)
  const metal=panel(256,256)
  const stripe=metal.c.createLinearGradient(0,0,75,256)
  const stops=['#050b07','#abfd14','#f9ffed','#39451c','#090f09','#85a82c','#080b0a','#0c1609','#e0ff99','#3f551d','#071009','#b4e553']
  stops.forEach((color,i)=>stripe.addColorStop(i/(stops.length-1),color))
  metal.box(0,0,256,256,stripe)
  const matcap=new T.CanvasTexture(metal.canvas)
  matcap.colorSpace=T.SRGBColorSpace
  return new T.Mesh(body,[new T.MeshBasicMaterial({map:face}),new T.MeshMatcapMaterial({matcap})])
}

export function contact(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.5,-.5,.01,10)
  camera.position.z=3
  const dim=new T.MeshBasicMaterial({color:0x020602,transparent:true,depthWrite:false})
  const backdrop=new T.Mesh(new T.PlaneGeometry(1,1),dim)
  backdrop.position.z=-2
  backdrop.renderOrder=-1
  const symbol=atSign(),group=new T.Group()
  scene.add(backdrop,group)
  group.add(symbol)
  const dust=[]
  for(let i=0;i<1100;i++){
    const angle=i*2.4,r=1+Math.random()**2*1.32
    dust.push(r*Math.cos(angle),r*Math.sin(angle),Math.random()-.5)
  }
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3))
  const sparks=new T.Points(geo,new T.PointsMaterial({color:0xcdff65,size:1.4,transparent:true,opacity:.55}))
  group.add(sparks)
  const tracks=[1.38,1.54].map((r,i)=>{
    const orbit=new T.Group()
    orbit.rotation.set(1.24+i*.49,0,.38-i*.26,'ZXY')
    group.add(orbit)
    const ring=new T.Mesh(new T.TorusGeometry(r,.0025,5,180),new T.MeshBasicMaterial({color:0xbfff3f,transparent:true,opacity:.52}))
    const beacon=new T.Mesh(new T.SphereGeometry(.03,16,12),new T.MeshBasicMaterial({color:0xeaff9a}))
    orbit.add(ring,beacon)
    return angle=>beacon.position.set(r*Math.cos(angle),r*Math.sin(angle),0)
  })
  return (renderer,aspect,amount,x,y,t)=>{
    const portrait=aspect<=1
    camera.left=-aspect/2
    camera.right=aspect/2
    camera.updateProjectionMatrix()
    backdrop.scale.x=aspect
    dim.opacity=amount*.68
    group.position.set(portrait?0:aspect*.228,(portrait?.226:0)+.012*Math.sin(t*1.7),0)
    group.scale.setScalar(amount*(portrait?Math.min(aspect*.246,.154):Math.min(.165*aspect,.276)))
    symbol.rotation.set(.13+y*.46,-.37+x*.68+Math.sin(t*.84)*.1+(1-amount)*2,-.11+y*.16)
    sparks.rotation.z=t*.038
    tracks.forEach((move,i)=>move(t+i*3))
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=true
  }
}
