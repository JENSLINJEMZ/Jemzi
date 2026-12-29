import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {panel,codeScreen,smooth} from './display.js'

import { Reflector } from 'three/addons/objects/Reflector.js'
import { alienware } from './alienware.js'
import { figure } from './figure.js'

const lime = 0xc1ff0a
function texture(source){
  const map=new T.CanvasTexture(source)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export async function studio(screen,city) {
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
  const cloth = new T.MeshStandardMaterial({color:0x080909,roughness:.93,side:T.DoubleSide,bumpMap:weave,bumpScale:.002})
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
    const o=add(room,new T.SphereGeometry(1,40,24),m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function cable(points,r=.016,material=black){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    return add(room,new T.TubeGeometry(curve,30,r,material===cloth?24:7,false),material,0,0,0)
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
  const desk=new T.MeshStandardMaterial({color:0x0a0c0b,roughness:.18,bumpMap:weave,bumpScale:.001})
  bar(room,desk,0,-.14,.5,7.7,.27,3,.07)
  bar(room,glow,0,-.15,.5,7.71,.012,3.01)
  const pad=panel(1024,360)
  pad.box(0,0,1024,360,'#151817')
  for(let i=0;i<1024;i+=24)pad.box(i,10,2,i%96===0?16:6,'#868b7a')
  pad.text('// JEMZ',840,330,'#c1ff0a',30)
  const mat=add(room,new T.PlaneGeometry(3.67,1.29),new T.MeshBasicMaterial({map:texture(pad.canvas)}),.26,.005,1.21)
  mat.rotation.x=-Math.PI/2
  for(const x of [-3.45,3.45])bar(room,steel,x,-1.4,.5,.23,2.4,2.6)
  for(let i=0;i<5;i++){
    const x=i*.21-.6
    cable([[x,.95,-.12],[x*.5,.13,-.2],[x*.95,.025,-.5],[x+.62,.02,-.8],[x+.8,-.35,-1.12],[x+.68,-2,-1.28]])
  }
  const screenMap=texture(screen.canvas)
  screenMap.minFilter=T.LinearFilter
  screenMap.generateMipmaps=false
  function monitor(x,y,z,w,h,angle,map,curve) {
    const stand=new T.Group()
    room.add(stand)
    stand.position.set(x,y,z)
    stand.rotation.y=angle
    if(curve){
      alienware(stand)
      const surface=new T.PlaneGeometry(w,h,48,1)
      const pos=surface.attributes.position
      for(let i=0;i<pos.count;i++)pos.setZ(i,curve*pos.getX(i)**2)
      add(stand,surface,new T.MeshBasicMaterial({map}),0,0,.002)
      return
    }
    bar(stand,steel,0,-y/2,-.17,.19,y,.2,.035)
    bar(stand,black,0,-y+.04,-.1,1.05,.08,.68,.035)
    bar(stand,black,0,0,-.086,w+.09,h+.1,.16)
    add(stand,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),0,0,.002)
    bar(stand,steel,0,0,-.16,w*.74,h*.73,.19,.09)
    bar(stand,glow,0,0,-.26,w*.68,h*.66,.02,.009)
    bar(stand,black,0,0,-.271,w*.68-.035,h*.66-.035,.02,.009)

  }
  monitor(0,1.26,0,3.2,1.371,0,screenMap,.049)
  monitor(-2.29,1.24,.43,1.2,2.14,.52,texture(codeScreen()),0)
  // Backlit keyboard with one instanced key mesh.
  bar(room,black,0,.045,1.16,1.7,.09,.58,.04)
  bar(room,glow,0,.093,1.16,1.64,.012,.54)
  const keys=new T.InstancedMesh(new T.BoxGeometry(.087,.064,.088),black,80)
  for(let i=0;i<80;i++)keys.setMatrixAt(i,new T.Matrix4().makeTranslation((i%16-7.5)*.102,.13,.95+Math.floor(i/16)*.105))
  room.add(keys)
  oval(black,1.24,.056,1.25,.16,.08,.25)
  const pc=new T.Group()
  room.add(pc)
  bar(pc,black,2.82,.98,.08,.99,1.96,1.88,.05)
  for(let i=0;i<3;i++){
    const y=.39+i*.59
    add(pc,new T.TorusGeometry(.258,.017,8,56),glow,2.82,y,1.04)
    add(pc,new T.TorusGeometry(.22,.006,8,56),steel,2.82,y,1.04)
    pc.add(oval(steel,2.82,y,1.04,.09,.09,.035))
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      bar(pc,black,2.82+.13*Math.cos(a),y+.13*Math.sin(a),1.044,.23,.09,.01).rotation.z=a+.4
    }
  }
  pc.position.set(.17,-2.44,-.09)
  const suit=[oval(cloth,0,.14,2.56,.82,.66,.415)]
  for(const sign of [-1,1]){
    const handX=sign>0?1.21:-.46
    suit.push(cable([[.51*sign,.68,2.46],[.8*sign,.56,2.42],[.97*sign,.24,2.15],[handX,.23,1.6]],.212,cloth))
    oval(cloth,handX,.23,1.6,.212,.215,.12)
    oval(black,handX,.22,1.55,.188,.178,.13)
    suit.push(oval(black,handX,.205,1.39,.167,.099,.29))
    for(let i=-2;i<3;i++)suit.push(oval(black,handX+i*.062,.17,1.19+.025*i*i,.034,.04,.17))
  }
  const avatar=await figure(room,suit)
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
    oval(cloth,.43*sign,-.56,1.96,.38,.29,.88)
    oval(cloth,.43*sign,-1.39,1.36,.24,.86,.276)
    oval(black,.43*sign,-2.23,1.08,.26,.19,.52)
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
    [-.33,2.56,.39, 0,1.3,2.28],
    [-.21,2.65,-1.03, 0,1.12,1.08],
    [.08,1.52,-3.52, 0,1.05,-.24],
    [2.44,1.94,-3.97, 0,.72,.41],
    [5.64,2.84,.08, 0,.46,1.2],
    [4.13,2.4,4.38, 0,1.03,1.45],
    [1.54,1.92,4.3, 0,1.22,1.17],
    [.66,1.67,2.74, .15,1.31,.19],
    [.51,1.45,1.76, 0,1.26,0],
    [0,1.26,1.53, 0,1.26,0]
  ]
  const track=i=>new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v.slice(i,i+3))))
  const position=track(0),focus=track(3)
  return function render(renderer,camera,p,x,y,time,pointer){
    const narrow=camera.aspect<1.25
    const home=1-smooth(p,0,6)
    const t=p<7?.3*smooth(p,0,7):.3+.7*smooth(p,7,25)
    if(screen.paint(p))screenMap.needsUpdate=true
    avatar(p,x,y,time,renderer,pointer)
    glass.visible=p>.6&&p<21
    backdrop.material.color.setScalar(.029+.21*(1-home))
    trim.visible=p>3
    seat.position.y=-.14*home
    const point=position.getPoint(t)
    const aim=focus.getPoint(t)
    const read=smooth(p,18.4,24)
    const menu=smooth(p,24,27)*(1-smooth(p,29,32))
    const response=smooth(p,38.4,40)
    const zoom=smooth(p,41.4,45.25)
    const offset=narrow?read*(-.91+menu*.41+response*1.086):.176*zoom
    point.x+=offset+x*.21*(1-t)
    point.y+=y*.13*(1-t)-zoom*.165
    aim.x+=offset
    aim.y-=zoom*.165
    point.z=T.MathUtils.lerp(point.z,.044,zoom)
    camera.position.copy(point)
    camera.lookAt(aim)
    const width=narrow?1.46+menu*.28:3.62
    const height=Math.max(2.01,width/camera.aspect)
    const fov=2*Math.atan(height/(2*1.53))*180/Math.PI
    const portrait=camera.aspect<.81
    const opening=portrait?76:51
    camera.fov=T.MathUtils.lerp(T.MathUtils.lerp(46+Math.max(0,1.28-camera.aspect)*35,opening,home),fov,read)
    const w=innerWidth,h=innerHeight
    camera.setViewOffset(w,h,portrait?0:-.222*w*home,portrait?.157*h*home:0,w,h)
    camera.updateProjectionMatrix()
    renderer.render(room,camera)
  }
}
