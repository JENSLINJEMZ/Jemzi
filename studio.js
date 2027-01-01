import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {panel,codeScreen,smooth} from './display.js'

import { Reflector } from 'three/addons/objects/Reflector.js'
import { alienware } from './alienware.js'
import { cabinet } from './cabinet.js'
import { figure,portraitSize,keyboardScale } from './figure.js'

const lime = 0xc1ff0a
function texture(source){
  const map=new T.CanvasTexture(source)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function studio(screen,city,art,front,side,mark,mask,mobile) {
  const room = new T.Scene()
  const glow = new T.MeshBasicMaterial({color:lime})
  const black = new T.MeshStandardMaterial({color:0x101314,roughness:.68})
  const steel = new T.MeshStandardMaterial({color:0x333836,roughness:.43,metalness:.4})
  const noise=new Uint8Array(256*256)
  for(let i=0;i<noise.length;i++)noise[i]=Math.random()*255
  const weave=new T.DataTexture(noise,256,256,T.RedFormat)
  weave.needsUpdate=true
  weave.wrapS=weave.wrapT=T.RepeatWrapping
  weave.repeat.set(5,4)
  function add(parent,geo,material,x,y,z) {
    const obj=new T.Mesh(geo,material)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  function bar(parent,m,x,y,z,w,h,d,r=0){
    const geometry=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)
    return add(parent,geometry,m,x,y,z)
  }
  function oval(m,x,y,z,w,h,d){
    const o=add(controls,new T.SphereGeometry(1,40,24),m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function cable(points,r=.016,material=black,parent=room){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    return add(parent,new T.TubeGeometry(curve,30,r,r>.1?24:7,false),material,0,0,0)
  }
  city.wrapS=T.RepeatWrapping
  city.repeat.set(4,1)
  const backdrop=add(room,new T.CylinderGeometry(15,15,14,80,1,true),
    new T.MeshBasicMaterial({map:city,side:T.BackSide,color:0x959990}),0,2,0)
  const glass=new Reflector(new T.CircleGeometry(14.99,96),{
    textureWidth:mobile?192:640,textureHeight:mobile?320:384,multisample:mobile?0:4,
    color:0x596360,clipBias:.002
  })
  glass.position.y=-2.45
  glass.rotation.x=-Math.PI/2
  room.add(glass)
  const trim=add(room,new T.TorusGeometry(14.93,.014,6,100),new T.MeshBasicMaterial({color:0x56684b}),0,-2.395,0)
  trim.rotation.x=Math.PI/2
  const seams=new T.GridHelper(30,12,0x35452c,0x222d22)
  seams.material.transparent=true
  seams.position.y=-2.44
  room.add(seams)
  room.add(new T.HemisphereLight(0xdbe9dd,0x333831,.62))
  function lamp(color,power,x,y,z) {
    const light=new T.PointLight(color,power)
    light.position.set(x,y,z)
    room.add(light)
  }
  lamp(lime,10,-1.75,2.25,1)
  lamp(0xdfffab,6,2,2.65,.9)
  lamp(0x96b377,19,0,3.5,-2)
  lamp(0xecff37,3.3,-.85,1.84,3.51)
  lamp(lime,4,-.65,2.1,2)
  // The front pose already includes the desktop, keyboard and mouse.
  const station=new T.Group()
  room.add(station)
  const desk=new T.MeshStandardMaterial({color:0x0a0c0b,roughness:.18,bumpMap:weave,bumpScale:.001})
  bar(station,desk,.32,-.14,.5,8.34,.27,3,.07)
  bar(station,glow,.32,-.15,.5,8.35,.012,3.01)
  const pad=panel(1024,360)
  pad.box(0,0,1024,360,'#151817')
  // Bake the keyboard's light spill into the desk mat, beneath the keycaps.
  pad.c.save()
  pad.c.shadowColor='#bfff00'
  for(const blur of [68,22]){
    pad.c.shadowBlur=blur
    pad.box(266,127,346,115,'#536309')
  }
  pad.c.restore()
  for(let i=0;i<1024;i+=24)pad.box(i,10,2,i%96===0?16:6,'#868b7a')
  pad.text('// JEMZ',840,330,'#c1ff0a',30)
  const mat=add(station,new T.PlaneGeometry(3.67,1.29),new T.MeshBasicMaterial({map:texture(pad.canvas)}),.26,.005,1.21)
  mat.rotation.x=-Math.PI/2
  const notebook=new T.Group()
  station.add(notebook)
  notebook.position.set(1.6,.006,1.156)
  notebook.rotation.y=-.17
  bar(notebook,black,0,.015,0,.7,.03,.94,.014)
  bar(notebook,new T.MeshStandardMaterial({color:0xc9bfab}),0,.044,0,.672,.042,.91,.008)
  const notes=panel(540,730)
  notes.box(0,0,540,730,'#fff4de')
  for(let i=0;i<15;i++)notes.box(47,101+i*42,470,2,'#c3c4bc')
  notes.box(82,0,2,730,'#e6bab1')
  notes.c.fillStyle='#192029'
  notes.c.font='bold italic 34px "Segoe Print", Arial'
  notes.c.fillText('Engagement - target.com',68,80,443)
  notes.box(68,90,443,4,'#22232a')
  const list=['Recon','Enum','Exploit','Privilege Esc','Report']
  list.forEach((label,i)=>{
    const y=181+i*84
    notes.c.strokeStyle='#273038'
    notes.c.lineWidth=4
    notes.c.strokeRect(108,y-32,31,31)
    notes.c.font='bold italic 36px "Segoe Print", Arial'
    notes.c.fillStyle='#161e2b'
    notes.c.fillText(label,163,y,244)
    if(i<3){
      notes.c.strokeStyle='#19733b'
      notes.c.lineWidth=9
      notes.c.beginPath()
      notes.c.moveTo(436,y-22)
      notes.c.lineTo(450,y-6)
      notes.c.lineTo(483,y-46)
      notes.c.stroke()
    }
  })
  const page=texture(notes.canvas)
  page.anisotropy=4
  add(notebook,new T.PlaneGeometry(.67,.908),new T.MeshBasicMaterial({map:page,color:0xe3dac6}),0,.066,0).rotation.x=-Math.PI/2
  const rings=new T.InstancedMesh(new T.TorusGeometry(.042,.007,6,18),steel,15)
  for(let i=0;i<15;i++)rings.setMatrixAt(i,new T.Matrix4().makeTranslation(-.334,.051,i*.059-.413))
  notebook.add(rings)
  for(const x of [-3.45,4.09])bar(station,steel,x,-1.4,.5,.23,2.4,2.6)
  for(let i=0;i<5;i++){
    const x=i*.21-.6
    cable([[x,.95,-.12],[x*.5,.13,-.2],[x*.95,.025,-.5],[x+.62,.02,-.8],[x+.8,-.35,-1.12],[x+.68,-2,-1.28]])
  }
  const editor=codeScreen()
  const screenMap=texture(screen.canvas),editorMap=texture(editor.canvas)
  screenMap.anisotropy=editorMap.anisotropy=4
  const main=new T.Group(),vertical=new T.Group()
  room.add(main,vertical)
  main.position.y=1.26
  vertical.position.set(-2.68,1.26,.57)
  vertical.rotation.y=.52
  alienware(main,screenMap)
  alienware(vertical,editorMap,true)
  // Match the opening artwork's keyboard, mouse and gap as one desk layout.
  const controls=new T.Group()
  station.add(controls)
  controls.position.z=1.225
  controls.scale.setScalar(keyboardScale)
  lamp(lime,.072,0,.115,controls.position.z)
  bar(controls,black,0,.045,0,1.7,.09,.58,.04)
  bar(controls,glow,0,.093,0,1.64,.012,.54)
  const keys=new T.InstancedMesh(new RoundedBoxGeometry(.087,.064,.088,1,.009),black,80)
  for(let i=0;i<80;i++)keys.setMatrixAt(i,new T.Matrix4().makeTranslation((i%16-7.5)*.102,.13,(Math.floor(i/16)-2)*.105))
  controls.add(keys)
  const caps=panel(1024,320)
  const rows=[' 1234567890-= ← ',' QWERTYUIOP[]   ',' ASDFGHJKL;   ↵ ',' ZXCVBNM,./  ↑  ','             ←↓→']
  rows.forEach((row,j)=>[...row].forEach((key,i)=>caps.text(key,i*64+23,j*64+37,'#cbdb9d',26)))
  add(controls,new T.PlaneGeometry(16*.102,5*.105),new T.MeshBasicMaterial({
    map:texture(caps.canvas),transparent:true,depthWrite:false
  }),0,.163,0).rotation.x=-Math.PI/2
  const mouseX=1.7*(621-176)/638
  oval(black,mouseX,.056,.09,.16,.08,.25)
  oval(glow,mouseX,.036,.09,.161,.006,.251)
  oval(glow,mouseX,.128,0,.012,.012,.047)
  const pc=cabinet(room)
  pc.group.position.set(3.18,0,.26)
  pc.group.rotation.y=-.49
  const seat=new T.Group()
  room.add(seat)
  const back=new T.Group()
  seat.add(back)
  back.position.z=2.89
  back.rotation.x=.084
  const leather=new T.MeshStandardMaterial({color:0x090a0c,roughness:.76,metalness:.25,bumpMap:weave,bumpScale:.001})
  const shell=new T.Shape()
  shell.moveTo(-.37,.715)
  for(const sign of [1,-1]){
    const points=[[.37,.715],[.54,.701],[.685,.62],[.738,.498],[.721,.29],
      [.64,-.13],[.694,-.485],[.686,-.638],[.608,-.766]]
    if(sign<0)points.reverse()
    const edge=points.map(([x,y])=>new T.Vector2(sign*x,y))
    shell.lineTo(edge[0].x,edge[0].y)
    shell.splineThru(edge.slice(1))
    cable(edge.map(p=>[p.x+sign*.048,p.y,-.042]),.003,glow,back)
    bar(seat,black,sign*.841,-.124,2.46,.224,.124,.77,.06)
    bar(seat,steel,sign*.841,-.45,2.5,.114,.66,.15,.042).rotation.x=-.17
  }
  shell.closePath()
  add(back,new T.ExtrudeGeometry(shell,{depth:.137,bevelSegments:5,
    bevelThickness:.069,bevelSize:.047,curveSegments:6}),leather,0,0,-.068)
  const inset=[[.29,.563],[.51,.546],[.62,.47],[.63,.302],[.55,-.14],[.604,-.518],[.57,-.745]]
  cable([...inset.map(([x,y])=>[-x,y]).reverse(),...inset].map(([x,y])=>[x,y,.138]),.014,glow,back)
  bar(back,leather,0,1.011,0,.722,.712,.265,.088)
  bar(back,glow,0,1.012,.025,.726,.716,.265,.088).scale.z=.039
  const logo=new T.MeshBasicMaterial({map:mark,transparent:true})
  add(back,new T.PlaneGeometry(.245,.154),logo,0,1.115,.134)
  bar(seat,leather,0,-.86,2.42,1.76,.23,1.65,.11)
  bar(seat,steel,0,-1.62,2.62,.19,1.32,.19,.075)
  for(let i=0;i<5;i++){
    const spoke=new T.Group()
    seat.add(spoke)
    spoke.rotation.y=i*2*Math.PI/5
    spoke.position.z=2.62
    bar(spoke,steel,0,-2.23,.55,.13,.08,1.1)
    bar(spoke,black,0,-2.355,1,.19,.19,.22,.075)
  }
  // One continuous dolly rises over the panel, orbits the desk and follows the shoulder.
  const path=[
    [-.41,1.46,.54, 0,1.29,2.27],
    [-.135,2.38,.39, 0,1.3,2.28],
    [-.12,2.65,-1.03, 0,1.12,1.08],
    [.08,1.62,-4.21, 0,1.05,-.24],
    [2.56,2.37,-4.85, 0,.87,.41],
    [6.46,2.72,2.58, 2.1,1.02,.77],
    [4.15,1.84,4.3, 1.55,1.12,.65],
    [1.89,2.02,4.85, .28,1.21,.84],
    [.66,1.67,2.74, .15,1.31,.19],
    [.51,1.45,1.76, 0,1.26,0],
    [0,1.26,1.53, 0,1.26,0]
  ]
  const track=i=>new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v.slice(i,i+3))))
  const position=track(0),focus=track(3)
  // Pan from the tower to the keyboard within the narrower field of view.
  const phoneFocus=track(3)
  phoneFocus.points[5].set(3.08,1,.45)
  phoneFocus.points[6].set(.23,.9,1.82)
  phoneFocus.points[7].set(.05,1.12,1.32)
  const eye=position.points[0],center=focus.points[0]
  // Reflect the room on phones without drawing the detailed character twice.
  if(mobile)room.traverse(item=>item.layers.enable(1))
  const avatar=figure(room,art,center,front,side,mark,mask,mobile)
  let w,h,opening,offsetX,offsetY
  return function render(renderer,camera,p,x,y,time,pointer){
    const narrow=camera.aspect<1.25
    const portrait=1-smooth(camera.aspect,.62,1.36)
    const home=1-smooth(p,0,6)
    // Spend more scroll on the turn, then rejoin the monitor shot at its original cue.
    const dolly=p-1.15*smooth(p,14,18)*(1-smooth(p,19,24))
    const trackTime=p<7?.3*smooth(p,0,7):.3+.7*smooth(dolly,7,25)
    // In portrait, trade the pause behind the monitor for a slower sweep past the PC.
    const sweep=portrait*smooth(p,4.8,8.4)*(1-smooth(p,15.5,19))
    const t=T.MathUtils.lerp(trackTime,.5+(p-13)*.03,sweep)
    if(screen.paint(p))screenMap.needsUpdate=true
    if(editor.paint(p>=11.8&&p<=23?time:0))editorMap.needsUpdate=true
    if(p>4&&p<24)pc.animate(time)
    if(w!==innerWidth||h!==innerHeight){
      w=innerWidth
      h=innerHeight
      if(mobile)glass.getReflectionCamera(camera).layers.set(1)
      const crop=Math.max(0,1.25-camera.aspect)
      focus.points[6].x=path[6][3]+1.32*crop
      focus.points[7].x=path[7][3]-.58*crop
      const img=art.image
      offsetX=w/2-img.offsetLeft
      offsetY=h/2-img.offsetTop
      opening=T.MathUtils.radToDeg(2*Math.atan(portraitSize*h/(2*eye.distanceTo(center)*img.width)))
    }
    glass.visible=mobile?p>4.2&&p<18.5:p>.6&&p<21
    backdrop.material.color.setScalar(.006+.233*smooth(p,3.3,6))
    seams.material.opacity=smooth(p,5,6)
    trim.visible=p>5
    station.visible=p>=4.25
    seat.visible=p>=5
    const point=position.getPoint(t)
    const aim=focus.getPoint(t)
    if(portrait){
      aim.lerp(phoneFocus.getPoint(t),portrait)
      point.x+=1.6*portrait*smooth(t,.38,.455)*(1-smooth(t,.46,.545))
      point.y-=.66*portrait*smooth(t,.45,.5)*(1-smooth(t,.5,.59))
    }
    // Leave room for the cuffs before the top of the panel crosses the shot.
    aim.y-=.098*smooth(p,.45,3.35)*(1-smooth(p,3.38,4.4))
    aim.y+=.31*smooth(p,3.25,4.11)*(1-smooth(p,4.55,5.9))
    const read=smooth(dolly,18.4,24)
    const menu=smooth(p,24,27)*(1-smooth(p,29,32))
    const response=smooth(p,38.4,40)
    const zoom=smooth(p,41.4,45.25)
    // Centre the camera on the inline "success" at (1092, 469) in the 2100 × 900 display.
    const requestX=T.MathUtils.lerp(-1.092-.178*portrait,-.6,menu)
    const offset=narrow?read*T.MathUtils.lerp(requestX,.076,response):.076*zoom
    point.x+=offset+x*.21*(1-t)
    point.y+=y*.13*(1-t)-zoom*.035
    aim.x+=offset
    aim.y-=zoom*.035
    point.z=T.MathUtils.lerp(point.z,.044,zoom)
    avatar(p,x,y,time,renderer,pointer,point)
    camera.position.copy(point)
    camera.lookAt(aim)
    const width=narrow?1.88+menu*.34-portrait*(.2+.26*response):4.67
    const height=Math.max(2.43,width/camera.aspect)
    const fov=2*Math.atan(height/(2*1.53))*180/Math.PI
    const lens=46+Math.max(0,1.28-camera.aspect)*35-11*portrait*smooth(t,.52,.6)*(1-smooth(t,.69,.8))
    camera.fov=T.MathUtils.lerp(T.MathUtils.lerp(lens,opening,home),fov,read)
    // Keep the chair and hands in frame between the tower and the shoulder.
    const sideShot=smooth(p,12.3,14.95)*(1-smooth(p,15.15,18.6))*(1-portrait)
    camera.setViewOffset(w,h,offsetX*home-h*.268*sideShot,offsetY*home+h*.116*sideShot,w,h)
    renderer.render(room,camera)
  }
}
