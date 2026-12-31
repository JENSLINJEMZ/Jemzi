import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {panel,codeScreen,smooth} from './display.js'

import { Reflector } from 'three/addons/objects/Reflector.js'
import { alienware } from './alienware.js'
import { cabinet } from './cabinet.js'
import { figure,portraitSize } from './figure.js'

const lime = 0xc1ff0a
function texture(source){
  const map=new T.CanvasTexture(source)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function studio(screen,city,art,turn,shirt,front,side) {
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
    const o=add(station,new T.SphereGeometry(1,40,24),m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function cable(points,r=.016,material=black){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    return add(room,new T.TubeGeometry(curve,30,r,r>.1?24:7,false),material,0,0,0)
  }
  city.wrapS=T.RepeatWrapping
  city.repeat.set(4,1)
  const backdrop=add(room,new T.CylinderGeometry(15,15,14,80,1,true),
    new T.MeshBasicMaterial({map:city,side:T.BackSide,color:0x959990}),0,2,0)
  const glass=new Reflector(new T.CircleGeometry(14.99,96),{
    textureWidth:640,textureHeight:384,color:0x596360,clipBias:.002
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
  lamp(lime,2,0,.2,3.2)
  lamp(lime,4,-.65,2.1,2)
  // The front pose already includes the desktop, keyboard and mouse.
  const station=new T.Group()
  room.add(station)
  const desk=new T.MeshStandardMaterial({color:0x0a0c0b,roughness:.18,bumpMap:weave,bumpScale:.001})
  bar(station,desk,.32,-.14,.5,8.34,.27,3,.07)
  bar(station,glow,.32,-.15,.5,8.35,.012,3.01)
  const pad=panel(1024,360)
  pad.box(0,0,1024,360,'#151817')
  for(let i=0;i<1024;i+=24)pad.box(i,10,2,i%96===0?16:6,'#868b7a')
  pad.text('// JEMZ',840,330,'#c1ff0a',30)
  const mat=add(station,new T.PlaneGeometry(3.67,1.29),new T.MeshBasicMaterial({map:texture(pad.canvas)}),.26,.005,1.21)
  mat.rotation.x=-Math.PI/2
  for(const x of [-3.45,4.09])bar(station,steel,x,-1.4,.5,.23,2.4,2.6)
  for(let i=0;i<5;i++){
    const x=i*.21-.6
    cable([[x,.95,-.12],[x*.5,.13,-.2],[x*.95,.025,-.5],[x+.62,.02,-.8],[x+.8,-.35,-1.12],[x+.68,-2,-1.28]])
  }
  const screenMap=texture(screen.canvas)
  screenMap.minFilter=T.LinearFilter
  screenMap.generateMipmaps=false
  const main=new T.Group(),vertical=new T.Group()
  room.add(main,vertical)
  main.position.y=1.26
  vertical.position.set(-2.68,1.26,.57)
  vertical.rotation.y=.52
  alienware(main,screenMap)
  alienware(vertical,texture(codeScreen()),true)
  // Backlit keyboard with one instanced key mesh.
  bar(station,black,0,.045,1.16,1.7,.09,.58,.04)
  bar(station,glow,0,.093,1.16,1.64,.012,.54)
  const keys=new T.InstancedMesh(new RoundedBoxGeometry(.087,.064,.088,1,.009),black,80)
  for(let i=0;i<80;i++)keys.setMatrixAt(i,new T.Matrix4().makeTranslation((i%16-7.5)*.102,.13,.95+Math.floor(i/16)*.105))
  station.add(keys)
  const caps=panel(1024,320)
  const rows=[' 1234567890-= ← ',' QWERTYUIOP[]   ',' ASDFGHJKL;   ↵ ',' ZXCVBNM,./  ↑  ','             ←↓→']
  rows.forEach((row,j)=>[...row].forEach((key,i)=>caps.text(key,i*64+23,j*64+37,'#cbdb9d',26)))
  add(station,new T.PlaneGeometry(16*.102,5*.105),new T.MeshBasicMaterial({
    map:texture(caps.canvas),transparent:true,depthWrite:false
  }),0,.163,1.16).rotation.x=-Math.PI/2
  oval(black,1.24,.056,1.25,.16,.08,.25)
  oval(glow,1.24,.036,1.25,.161,.006,.251)
  oval(glow,1.24,.128,1.16,.012,.012,.047)
  const pc=cabinet(room)
  pc.group.position.set(3.18,0,.26)
  pc.group.rotation.y=-.49
  const seat=new T.Group()
  room.add(seat)
  bar(seat,black,0,.05,3.06,1.71,1.64,.27,.12).rotation.x=.15
  bar(seat,steel,0,.04,3.22,.34,1.69,.05,.02).rotation.x=.15
  bar(seat,black,0,-.86,2.42,1.92,.23,1.65,.11)
  bar(seat,steel,0,-1.62,2.62,.19,1.32,.19,.075)
  for(const sign of [-1,1]){
    bar(seat,glow,sign*.78,.04,3.2,.018,1.4,.01).rotation.x=.15
    bar(seat,black,sign*.93,-.23,2.47,.18,.12,.89,.06)
    bar(seat,steel,sign*.93,-.51,2.47,.09,.62,.1)
  }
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
  const eye=position.points[0],center=focus.points[0]
  const avatar=figure(room,art,turn,shirt,center,front,side)
  let w,h,opening,offsetX,offsetY
  return function render(renderer,camera,p,x,y,time,pointer){
    const narrow=camera.aspect<1.25
    const home=1-smooth(p,0,6)
    // Spend more scroll on the turn, then rejoin the monitor shot at its original cue.
    const dolly=p-1.15*smooth(p,14,18)*(1-smooth(p,19,24))
    const t=p<7?.3*smooth(p,0,7):.3+.7*smooth(dolly,7,25)
    if(screen.paint(p))screenMap.needsUpdate=true
    pc.animate(time)
    if(w!==innerWidth||h!==innerHeight){
      w=innerWidth
      h=innerHeight
      const crop=Math.max(0,1.25-camera.aspect)
      focus.points[6].x=path[6][3]+1.32*crop
      focus.points[7].x=path[7][3]-.58*crop
      const img=art.image
      offsetX=w/2-img.offsetLeft
      offsetY=h/2-img.offsetTop
      opening=T.MathUtils.radToDeg(2*Math.atan(portraitSize*h/(2*eye.distanceTo(center)*img.width)))
    }
    glass.visible=p>.6&&p<21
    backdrop.material.color.setScalar(.006+.233*smooth(p,3.3,6))
    seams.material.opacity=smooth(p,5,6)
    trim.visible=p>5
    station.visible=p>=4.25
    seat.visible=p>=5
    const point=position.getPoint(t)
    const aim=focus.getPoint(t)
    // Round the near edge of the tower at desk height, with the keys in frame.
    const exit=1-smooth(p,14.23,16.65)
    const sideView=smooth(p,12.45,14.16)*exit
    point.x+=sideView*(3.18-point.x)
    point.y+=sideView*(1.27-point.y)
    point.z+=smooth(p,12.47,13.24)*exit*(1.57+.3*(p-14)-point.z)
    aim.x+=sideView*(.28-aim.x)
    aim.y+=sideView*(.86-aim.y)
    aim.z+=sideView*((narrow?1.92:1.66)-aim.z)
    // Keep the case in the shot before passing behind the chair.
    const wide=smooth(p,14.55,16.2)*(1-smooth(p,16.2,17.85))
    point.x+=1.04*wide
    aim.x+=.38*wide
    // Leave room for the cuffs before the top of the panel crosses the shot.
    aim.y-=.098*smooth(p,.45,3.35)*(1-smooth(p,3.38,4.4))
    aim.y+=.31*smooth(p,3.25,4.11)*(1-smooth(p,4.55,5.9))
    const read=smooth(dolly,18.4,24)
    const menu=smooth(p,24,27)*(1-smooth(p,29,32))
    const response=smooth(p,38.4,40)
    const zoom=smooth(p,41.4,45.25)
    const offset=narrow?read*(-1.092+menu*.492+response*1.303):.211*zoom
    point.x+=offset+x*.21*(1-t)
    point.y+=y*.13*(1-t)-zoom*.198
    aim.x+=offset
    aim.y-=zoom*.198
    point.z=T.MathUtils.lerp(point.z,.044,zoom)
    avatar(p,x,y,time,renderer,pointer,point)
    camera.position.copy(point)
    camera.lookAt(aim)
    const width=narrow?1.88+menu*.34:4.67
    const height=Math.max(2.43,width/camera.aspect)
    const fov=2*Math.atan(height/(2*1.53))*180/Math.PI
    camera.fov=T.MathUtils.lerp(T.MathUtils.lerp(46+Math.max(0,1.28-camera.aspect)*35,opening,home),fov,read)
    camera.setViewOffset(w,h,offsetX*home,offsetY*home,w,h)
    camera.updateProjectionMatrix()
    renderer.render(room,camera)
  }
}
