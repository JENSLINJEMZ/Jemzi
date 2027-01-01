import * as T from 'three'
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js'
import { panel, smooth } from './display.js'
import { stops } from './projects.js'

function facade(){
  const {canvas,box,c}=panel(512,2048)
  box(0,0,512,2048,'#040b0e')
  for(let i=0;i<32;i++){
    const x=i*16
    const brightness=Math.random()
    box(x,0,15,2048,brightness>.8?'#193131':'#0d1b1b')
    for(let j=0;j<128;j++){
      const lit=Math.random()
      c.globalAlpha=.25+Math.random()*.75
      box(x+1,16*j,11,11,lit>.96?'#fdffe3':lit>.88?'#a8d9c6':'#030708')
    }
    c.globalAlpha=1
    if(i%4===0){
      box(x,0,7,2048,'#010809')
      box(x,0,1,2048,'#73918b')
    }
  }
  for(let y=0;y<2048;y+=128){
    box(0,y,512,14,'#091112')
    box(0,y,512,1,'#416560')
  }
  for(const x of [0,462]){
    box(x,0,50,2048,'#070f12')
    for(let i=0;i<5;i++)box(x+10*i,0,3,2048,'#294644')
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// The tower number stays lit when the interactive board fades out.
function standby(board,i){
  const {canvas,c,box,text}=panel(512,320)
  box(0,0,512,320,'#031110')
  for(let x=0;x<512;x+=17){
    const y=Math.random()*450
    for(let k=0;k<20;k++){
      c.globalAlpha=(1-k/20)**2
      text(Math.random()<.5?0:1,x,y-k*17,'#9ffa68',15)
    }
  }
  c.globalAlpha=.87
  c.shadowColor='#8dff35'
  c.shadowBlur=16
  c.lineWidth=3
  c.font='bold 166px Arial'
  c.strokeStyle='#daff92'
  c.textAlign='center'
  c.strokeText('0'+(i+1),256,220)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const screen=new T.Mesh(new T.PlaneGeometry(8,5.08),new T.MeshBasicMaterial({map}))
  screen.position.copy(board.position)
  screen.rotation.copy(board.rotation)
  return screen
}

function towers(city,panels){
  const blocks=[],trim=[]
  const matrix=new T.Matrix4()
  // Each building and all its fittings share one local coordinate system.
  function tower(x,y,z,w,d,angle,sign=false){
    const base=new T.Matrix4().makeRotationY(angle).setPosition(x,sign?y:0,z)
    function part(dx,dy,dz,width,height,depth,color){
      matrix.makeScale(width,height,depth).setPosition(dx,dy,dz).premultiply(base)
      if(color)trim.push([matrix.clone(),new T.Color(color)])
      else blocks.push([matrix.clone()])
    }
    const top=sign?4.15:y
    const led=sign?0xbaff36:Math.random()<.55?0xa8e636:0xb7fff1
    const dark=0x081314
    const h=sign?36:top+36
    part(0,top-h/2,-d/2,w,h,d)
    // Stepped crown, fins and mast above the rooftop.
    const crown=w*(sign?.38:.5+Math.random()*.95)
    part(0,top+crown*.45,-d*.5,w*.67,crown*.9,d*.73,dark)
    part(0,top+crown,-d*.5,w*.34,crown*.65,d*.43,0x0e1b1b)
    for(let j=-4;j<=4;j++){
      const k=crown*(1.4-.14*Math.abs(j))
      part(j*w*.063,top+k*.5,-d*.133,w*.048,k,.06,0x112321)
      part(j*w*.063,top+k*.5,-d*.133-.04,w*.05,k*1.05,.05,0x354740)
      part(j*w*.063,top+k*.5,-d*.133+.04,.014,k,.02,j%2?0x719184:led)
    }
    part(0,top+1.42*crown,-d*.5,.078,crown*.94,.078,0x1f3531)
    part(0,top+1.9*crown,-d*.5,.055,.11,.055,0xff5b3c)
    for(const s of [-1,1]){
      part(w*.285*s,top+crown*.45,-d*.135,w*.016,crown,.035,led)
      part(w*.474*s,top-h*.54,0,w*.045,h*1.08,.11,dark)
      part(w*.47*s,top-h*.43,.06,.024,h*.85,.012,led)
      part(w*.5*s,top-h*.48,-d*.17,.05,h*.9,d*.075,dark)
      part(w*.5*s,top-h*.42,-d*.17,.065,h*.81,.025,led)
    }
    for(let i=0;i<3;i++)part(0,top-.12*i,-d*.5,w+.12,.064,d+.1,i===1?0x506d61:dark)
    if(sign){
      part(0,0,.036,8.45,5.56,.14,0x071110)
      for(const s of [-1,1]){
        part(0,2.66*s,.15,8.28,.036,.045,0xc9ff44)
        for(let i=0;i<12;i++)part(3.94-i*.18,2.89*s,0,.09,.06,.14,led)
      }
    }
  }
  for(const [i,board] of panels.entries()){
    city.add(standby(board,i))
    const {x,y,z}=board.position
    tower(x,y,z-.16,9.22,5,board.rotation.y,true)
  }
  for(const s of [-1,1])for(let i=0;i<24;i++){
    const z=19-i*6.8
    const w=2+Math.random()*3
    tower(s*(15+Math.random()*6),Math.random()*21-12,z,w,w*1.1,s*.18)
    // Portrait cameras move all the way across to face each sign.
    if(panels.some(b=>s*b.position.x>0&&z>b.position.z-10&&z<b.position.z+19))continue
    tower(s*(7.5+Math.random()*3),Math.random()*11-10,z,w*.7,w,-s*.16)
  }
  for(const [list,material] of [[blocks,new T.MeshLambertMaterial({map:facade()})],[trim,new T.MeshBasicMaterial()]]){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,list.length)
    list.forEach(([m,color],i)=>{
      mesh.setMatrixAt(i,m)
      if(color)mesh.setColorAt(i,color)
    })
    city.add(mesh)
  }
  const light=new T.DirectionalLight(0xe3ffeb,2.3)
  light.position.set(-5,4,8)
  city.add(light,new T.AmbientLight(0xb6e2e1,1.24))
}

// Luminous data lanes arc through the gaps between the towers.
function dataLanes(city){
  const {canvas,box,c,text}=panel(2048,512)
  for(let row=0;row<16;row++){
    const y=row*32
    const color=row%3?'#caff5a':'#aaffff'
    c.shadowColor=color
    c.shadowBlur=10
    if(row%4===1){
      for(let i=0;i<128;i++)text(Math.random()<.5?0:1,i*16,y+24,color,23)
    }else{
      box(0,y,2048,2,color+'40')
      for(let i=0;i<4;i++){
        const x=Math.random()*1750
        const line=c.createLinearGradient(x,0,x+230,0)
        line.addColorStop(0,color+'00')
        line.addColorStop(1,color)
        box(x,y,230,2+Math.random()*3,line)
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.RepeatWrapping
  map.repeat.x=8
  map.anisotropy=8
  const material=new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  material.forceSinglePass=true
  for(const s of [-1,1]){
    const shape=new T.PlaneGeometry(172,2.1,250,1)
    const pos=shape.attributes.position
    for(let i=0;i<pos.count;i++){
      const z=-pos.getX(i)-63,t=pos.getY(i)
      const bend=Math.sin(z*.23)
      pos.setXYZ(i,s*(2.7+bend+t),-4.8+Math.sin(z*.26+s)+t*bend*.65,z)
    }
    city.add(new T.Mesh(shape,material))
  }
  return map
}

export function binaryCity(sky,projects){
  const city=new T.Scene()
  city.fog=new T.FogExp2(0x3d6360,.021)
  city.background=sky
  const overlay=new CSS3DRenderer({element:document.querySelector('.work')})
  const signs=new T.Scene()
  const spacing=28
  const panels=projects.links.map((a,i)=>{
    const board=new CSS3DObject(a)
    const side=i%2?1:-1
    board.position.set(side*6.1,[0,1.8,-.6,1.3][i],-24-i*spacing)
    board.rotation.y=-side*.14
    board.scale.setScalar(.01)
    signs.add(board)
    return board
  })
  towers(city,panels)
  const lanes=dataLanes(city)
  let mounted=false,lastWidth,lastHeight
  const blend=T.MathUtils.lerp
  return (renderer,camera,p,x,y,time)=>{
    if(innerWidth!==lastWidth||innerHeight!==lastHeight){
      lastWidth=innerWidth
      lastHeight=innerHeight
      overlay.setSize(lastWidth,lastHeight)
      const k=sky.image.width/sky.image.height/camera.aspect
      sky.repeat.set(Math.min(1,1/k),Math.min(1,k))
      sky.offset.set((1-sky.repeat.x)*.5,(1-sky.repeat.y)*.5)
    }
    const entry=smooth(p,45,52),approach=smooth(p,53,59),exit=smooth(p,86,95)
    const viewing=approach*(1-exit)
    let index=0,height=0
    for(let i=1;i<stops.length;i++){
      const t=smooth(p,stops[i-1]+1.55,stops[i]-1.55)
      index+=t
      height=blend(height,panels[i].position.y,t)
    }
    const mobile=camera.aspect<1.15
    // Center the camera before passing each facade, including the last one.
    const side=(-Math.cos(Math.PI*index))**(mobile?1:3)*(1-smooth(p,86,89))
    const width=mobile?9.8:Math.max(18.6,10.8*camera.aspect)
    const cx=blend(1.6*Math.sin(p*.27),side*(mobile?6.1:2.36),viewing)+x*.31
    const cy=blend(12-entry*7.5,height+.14,approach)+exit*13+y*.22
    const cz=blend(16-entry*11,-12-spacing*index,approach)-exit*25
    const anchor=panels[projects.selected].position
    const focus=projects.focus
    camera.position.set(blend(cx,anchor.x,focus),blend(cy,anchor.y,focus),blend(cz,anchor.z+4.4,focus))
    camera.fov=blend(65+17*(1-entry),2*Math.atan(width/(24*camera.aspect))*180/Math.PI,viewing)
    camera.updateProjectionMatrix()
    camera.lookAt(camera.position.x+(1-viewing)*x,camera.position.y-(1-viewing)*2,camera.position.z-15)
    const bank=.042*Math.sin(p*.7)*(1-viewing)+.027*Math.sin(index*Math.PI)
    camera.rotateZ(bank*(mobile?.4:1))
    lanes.offset.x=time*.42
    renderer.render(city,camera)
    // Mount the links in reading order before hiding off-camera signs.
    if(!mounted){
      overlay.render(signs,camera)
      mounted=true
    }
    if(p>=55&&p<92){
      panels.forEach((board,i)=>{
        const distance=camera.position.z-board.position.z
        board.visible=distance>2&&distance<28
        const a=board.element
        a.inert=!board.visible||projects.index!==i
        a.style.opacity=String(smooth(distance,2,7)*(1-smooth(distance,19,28)))
      })
      overlay.render(signs,camera)
    }
  }
}
