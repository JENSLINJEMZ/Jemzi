import * as T from 'three'
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { panel, smooth } from './display.js'

function facade(){
  const {canvas,box,c}=panel(512,1536)
  box(0,0,512,1536,'#091617')
  for(let i=0;i<22;i++){
    const x=i*23+5
    box(x,0,19,1536,i%5?'#162422':'#071012')
    for(let j=0;j<90;j++){
      const lit=Math.random()
      c.globalAlpha=.2+Math.random()*.8
      box(x+1,17*j,16,12,lit>.95?'#eaffec':lit>.855?'#86ae9a':'#091312')
    }
  }
  c.globalAlpha=1
  for(let j=0;j<6;j++){
    box(0,j*255,512,25,'#091314')
    box(0,j*255,512,2,'#647578')
  }
  for(const x of [1,46,384,503]){
    box(x,0,6,1536,'#31403e')
    box(x+2,0,2,1536,'#6d7975')
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function towers(city){
  const blocks=[],lights=[]
  const build=(x,z,w,h,d)=>{
    blocks.push([x,h/2,z,w,h,d])
    for(let i=1;i<4;i++)blocks.push([x,h+i*.46,z,w*(1-i*.18),1,d*(1-i*.18)])
    blocks.push([x,h+2.5,z,w*.075,2.4,d*.075])
    lights.push([x,h+3.72,z,.05,.13,.05,0xff472a])
    const color=Math.random()<.6?0xc0ff22:0xcdfff1
    for(const s of [-1,1]){
      lights.push([x+w*.46*s,h*.62,z+d*.5,w*.014,h*.69,.018,color])
      lights.push([x+w*.501*s,h*.52,z+d*.34,.025,h*.81,.03,color])
    }
    lights.push([x,h+.09,z+d*.5,w,.032,.026,color])
  }
  // Keep the camera corridor and the building fronts free of other towers.
  for(const side of [-1,1])for(let i=0;i<21;i++)for(let j=0;j<3;j++){
    const z=10-i*7+Math.random()*2
    if(j===0&&z < -40 && z > -116)continue
    const x=side*(6.2+j*6+Math.random()*2)
    build(x,z,2.5+Math.random()*3,5+Math.random()*(j?26:14),3.1+Math.random()*2.4)
  }
  for(const side of [-1,1])for(const z of [-74,-103]){
    build(side*6.5,z-3.1,8.5,15+Math.random()*7,6)
    for(const y of [3.41,8.59])lights.push([side*6.5,y,z,8.1,.04,.1,0xbaff26])
    for(const a of [-1,1])lights.push([side*6.5+4.03*a,6,z,.034,5.13,.1,0xbbff51])
  }
  const add=(instances,material)=>{
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,instances.length)
    const mat=new T.Matrix4()
    instances.forEach(([x,y,z,w,h,d,color],i)=>{
      mesh.setMatrixAt(i,mat.makeScale(w,h,d).setPosition(x,y,z))
      if(color)mesh.setColorAt(i,new T.Color(color))
    })
    city.add(mesh)
  }
  add(blocks,new T.MeshLambertMaterial({map:facade()}))
  add(lights,new T.MeshBasicMaterial())
  const light=new T.DirectionalLight(0xe4fffb,2.2)
  light.position.set(-5,4,8)
  city.add(light,new T.AmbientLight(0x9dbbc0,.94))
}

function highway(city){
  const floor=new Reflector(new T.PlaneGeometry(64,170),{textureWidth:640,textureHeight:380,color:0x252f30})
  floor.rotation.x=-Math.PI/2
  floor.position.z=-58
  city.add(floor)
  const rails=[],streaks=[]
  for(const s of [-1,1]){
    for(const x of [2.12,2.25,2.3])rails.push(s*x,.025,21,s*x,.025,-139)
    for(let i=0;i<80;i++){
      const x=s*(.6+Math.random()*1.5),z=17-Math.random()*160
      streaks.push(x,.11,z,x,.11,z+Math.random()*3.5)
    }
  }
  function lines(vertices,color){
    const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const line=new T.LineSegments(geo,new T.LineBasicMaterial({color}))
    city.add(line)
    return line
  }
  lines(rails,0xc9ff4c)
  return lines(streaks,0xe5fff8)
}

function binaryRain(city){
  const group=new T.Group()
  city.add(group)
  for(let bit=0;bit<2;bit++){
    const digit=panel(64,80)
    digit.text(bit,10,64,'#caff53',70)
    const positions=[]
    for(let i=0;i<1750;i++)positions.push((Math.random()-.5)*18,Math.random()*26,14-Math.random()*61)
    const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3))
    group.add(new T.Points(geo,new T.PointsMaterial({map:new T.CanvasTexture(digit.canvas),size:.24,transparent:true,depthWrite:false,blending:T.AdditiveBlending})))
  }
  return group
}

export function binaryCity(sky,projects){
  const city=new T.Scene()
  city.fog=new T.FogExp2(0x416369,.021)
  city.background=sky
  const tracks=highway(city),digits=binaryRain(city)
  towers(city)
  const overlay=new CSS3DRenderer({element:document.querySelector('.work')})
  const signs=new T.Scene()
  const panels=projects.links.map((a,i)=>{
    const board=new CSS3DObject(a)
    board.position.set(i%2?6.5:-6.5,6,i<2?-73.96:-102.96)
    board.scale.setScalar(.01)
    signs.add(board)
    return board
  })
  // Mount every sign in reading order before filtering by the camera frustum.
  let mounted=false,lastWidth,lastHeight
  return (renderer,camera,p,x,y,time)=>{
    if(innerWidth!==lastWidth||innerHeight!==lastHeight){
      lastWidth=innerWidth
      lastHeight=innerHeight
      overlay.setSize(lastWidth,lastHeight)
      const k=sky.image.width/sky.image.height/camera.aspect
      sky.repeat.set(Math.min(1,1/k),Math.min(1,k))
      sky.offset.set((1-sky.repeat.x)*.5,(1-sky.repeat.y)*.5)
    }
    const enter=smooth(p,44,55),rise=smooth(p,53,63)
    const approach=smooth(p,66,72),next=smooth(p,79,83),leave=smooth(p,89,96)
    const viewing=approach*(1-leave)
    const mobile=camera.aspect<1.08
    const pan=2*(smooth(p,74,77)-next+smooth(p,85,88))-1
    const cross=smooth(p,79,80.1)*(1-smooth(p,82.25,83))
    const offset=pan*(mobile?6.5:.35)*(1-cross)*(1-smooth(p,89,90.4))
    const focus=projects.focus
    const travel=13-39*enter-16*rise
    const width=mobile?9.8:Math.max(24,11*camera.aspect)
    const z= -74-29*next
    const distance=width/(2*camera.aspect*Math.tan(Math.PI/6))
    const height=10-7.6*enter+13*rise
    const anchor=panels[projects.selected].position
    const blend=T.MathUtils.lerp
    const cx=blend(Math.sin(.45*p)*1.4,offset,viewing)+x*.32
    const cy=blend(height,6.15,approach)+leave*16+y*.2
    const cz=blend(travel,z+Math.min(distance,22),approach)-leave*34
    camera.position.set(blend(cx,anchor.x,focus),blend(cy,6,focus),blend(cz,anchor.z+4.4,focus))
    camera.fov=blend(60+24*(1-enter),2*Math.atan(width/(2*Math.min(distance,22)*camera.aspect))*180/Math.PI,viewing)
    camera.updateProjectionMatrix()
    camera.lookAt(camera.position.x+(1-viewing)*(Math.sin(p*.29)*1.2+x*.48),camera.position.y+(1-viewing)*(1.6-3*rise),camera.position.z-15)
    camera.rotateZ(.085*Math.sin(p*.65)*(1-rise))
    tracks.position.z=time*6%9
    digits.position.y=-(time%6)
    digits.visible=p<58
    for(const sprite of digits.children)sprite.material.opacity=1-smooth(p,49,57)
    renderer.render(city,camera)
    if(!mounted){
      overlay.render(signs,camera)
      mounted=true
    }
    if(p>68&&p<93){
      panels.forEach((board,i)=>{
        const distance=board.position.z-camera.position.z
        board.visible=distance<-.1&&(!mobile||Math.abs(board.position.x-camera.position.x)<8)
        const a=board.element
        const parked=board.visible&&distance< -2&&distance> -26
        a.inert=!parked
        a.style.opacity=String(smooth(-distance,.2,3)*(1-smooth(-distance,24,33)))
      })
      overlay.render(signs,camera)
    }
  }
}
