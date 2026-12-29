import * as T from 'three'
import {panel} from './display.js'

function texture(canvas) {
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// A rotating circular insert leaves the metal fan frame stationary.
function impeller(lit){
  const {canvas,c}=panel(384,384)
  c.translate(192,192)
  const disc=(radius,color)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(0,0,radius,0,Math.PI*2)
    c.fill()
  }
  const gradient=c.createRadialGradient(0,0,0,0,0,192)
  const colors=lit?['#131e19','#255124','#40792a','#b1ff35','#4ce611','#14281b']
                  :['#0b0e10','#394140','#181e20','#242c2e','#76817e','#161a1b']
  const radii=[0,.3,.7,.86,.91,1]
  radii.forEach((v,i)=>gradient.addColorStop(v,colors[i]))
  disc(192,gradient)
  disc(161,'#060908')
  const blades=lit?11:9
  for(let i=0;i<blades;i++){
    c.rotate(Math.PI*2/blades)
    c.fillStyle=gradient
    c.strokeStyle=lit?'#76b541':'#586159'
    c.lineWidth=2
    c.beginPath()
    c.moveTo(0,-38)
    c.bezierCurveTo(10,-62,0,-96,-57,-142)
    c.quadraticCurveTo(-40,-156,17,-154)
    c.bezierCurveTo(56,-123,64,-69,24,-37)
    c.fill()
    c.stroke()
  }
  disc(48,lit?'#87ed2a':'#465050')
  disc(44,'#171c1a')
  disc(37,'#090d0c')
  for(let i=-1;i<=1;i++){
    c.fillStyle=lit?'#baff58':'#a8b6b1'
    c.fillRect(-14+i*12,-12,6,24)
  }
  const map=texture(canvas)
  map.center.set(.5,.5)
  return map
}

export function cabinet(room){
  const group=new T.Group()
  room.add(group)
  // Work in the plane of the component tray. Front is left, glass faces the viewer.
  const tray=new T.Group()
  tray.rotation.y=Math.PI/2
  group.add(tray)
  const dark=0x151a1a, steel=0x454e4f, edge=0x88918b, green=0x94ff28
  const metal=new T.MeshStandardMaterial({roughness:.47,metalness:.26,emissive:0x050706})
  const light=new T.MeshBasicMaterial()
  const cooler=impeller(true), gpu=impeller(false)
  const fanMaterial=map=>new T.MeshBasicMaterial({map})
  const rgb=fanMaterial(cooler), rotor=fanMaterial(gpu)
  const cube=new T.BoxGeometry()
  const disc=new T.CircleGeometry(.5,48)
  const batches=new Map()
  function part(material,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz))
    transform.scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    if(!batches.has(material))batches.set(material,[])
    batches.get(material).push([transform,new T.Color(color)])
  }
  function box(...args){part(metal,...args)}
  function led(...args){part(light,...args)}
  function add(geo,material,x,y,z){
    const mesh=new T.Mesh(geo,material)
    mesh.position.set(x,y,z)
    tray.add(mesh)
    return mesh
  }
  // Rubber feet, dual chamber, brushed rails and the exposed glass corner.
  for(const x of [-.8,.8])for(const z of [-.47,.47])box(dark,x,.05,z,.27,.1,.19)
  box(dark,0,.165,0,2,.13,1.25)
  box(dark,0,2.04,0,2,.12,1.25)
  box(dark,0,1.1,-.47,2,1.78,.31)
  box(dark,.962,1.1,0,.076,1.78,1.25)
  box(steel,-.99,1.1,-.315,.02,1.78,.04)
  for(const y of [.219,1.991]){
    box(steel,0,y,0,2,.018,1.25)
    box(edge,0,y,.625,2,.004,.001)
  }
  for(let i=0;i<45;i++){
    box(0x030504,-.887+i*.04,2.1,.05,.021,.003,.94)
    box(steel,.999,.33+i*.034,.1,.002,.011,.76)
  }
  for(let i=0;i<3;i++)box(0x010302,-1,.17,-.5+i*.087,.002,.029,.069)
  led(green,-1,.17,.504,.002,.027,.09)
  led(green,0,.127,.625,1.88,.006,.001)
  led(0x627062,-.999,1.1,.624,.004,1.76,.004)
  for(let i=0;i<9;i++)box(0x040706,-1,1.082,-.588+i*.027,.002,1.68,.013)

  // Intake, top-mounted radiator, bottom exhaust and rear vent.
  for(let i=-1;i<=1;i++){
    const y=1.1+i*.545
    box(dark,-.64,y,-.226,.54,.54,.15)
    part(rgb,0xffffff,-.64,y,-.148,.524,.524,1)
    box(dark,i*.55,.298,.211,.544,.12,.544)
    part(rgb,0xffffff,i*.55,.361,.211,.52,.52,1,-Math.PI/2)
    box(dark,i*.55,1.836,.211,.544,.12,.544)
    part(rgb,0xffffff,i*.55,1.773,.211,.52,.52,1,Math.PI/2)
    for(const h of [.292,1.838]){
      led(green,i*.55,h,.485,.407,.013,.002)
      led(0x4ab80a,i*.55,h+.024,.485,.407,.004,.002)
      led(green,-.823,h,.211,.002,.013,.407)
    }
    box(steel,-.898,y,-.224,.023,.518,.116)
    led(0x65cb15,-.911,y,-.224,.004,.456,.019)
  }
  box(steel,0,1.94,.211,1.68,.082,.548)
  for(let i=0;i<75;i++)box(dark,-.814+i*.022,1.942,.486,.012,.066,.003)
  box(dark,.86,1.466,.196,.11,.52,.52)
  part(rgb,0xffffff,.802,1.466,.196,.5,.5,1,0,-Math.PI/2)

  // Motherboard, VRM heatsinks, DIMMs and liquid cooler.
  box(0x1e2824,.286,1.074,-.291,1.225,1.41,.045)
  for(let i=0;i<23;i++){
    box(steel,.15+i*.028,1.666,-.211,.012,.144,.14)
    box(steel,.709,1.032+i*.023,-.174,.14,.012,.168)
    box(0x2a3932,.302,.58+i*.019,-.265,.795,.006,.01)
  }
  for(let i=0;i<4;i++){
    const x=-.256+.07*i
    box(steel,x,1.404,-.16,.052,.537,.222)
    led(i%2?green:0x548d20,x,1.404,-.046,.023,.461,.007)
  }
  const pump=new T.CylinderGeometry(.194,.194,.221,40)
  const black=new T.MeshStandardMaterial({color:0x1d2521,roughness:.39})
  add(pump,black,.344,1.37,-.145).rotation.x=Math.PI/2
  add(new T.TorusGeometry(.177,.009,6,48),new T.MeshBasicMaterial({color:green}),.344,1.37,-.032)
  for(let i=-1;i<=1;i++)led(green,.344+i*.041,1.37,-.031,.018,.086,.006,0,0,-.35)
  for(const sign of [-1,1]){
    const dy=sign*.048
    const path=new T.CatmullRomCurve3([
      new T.Vector3(.198,1.37+dy,-.121),new T.Vector3(.13,1.31+dy,.061),
      new T.Vector3(-.231,1.236+dy,.196),new T.Vector3(-.485,1.435+dy,.276),
      new T.Vector3(-.57+dy,1.804,.252)
    ])
    add(new T.TubeGeometry(path,32,.028,10,false),black,0,0,0)
  }

  // Vertically mounted dual-fan card, machined X brace and illuminated nameplate.
  box(dark,.877,.722,.224,.112,.687,.364)
  box(steel,-.48,.405,.057,.083,.03,.557)
  box(dark,-.48,.41,.246,.127,.046,.185)
  box(steel,.173,.728,.238,1.48,.628,.227)
  box(0x0a0f0e,.173,.728,.355,1.443,.591,.012)
  for(let i=0;i<14;i++)box(dark,-.568,.464+i*.039,.237,.003,.022,.164)
  for(let i=0;i<4;i++){
    const x=-.215+i*.029
    const cable=new T.CatmullRomCurve3([
      new T.Vector3(x,1.04,.246),new T.Vector3(x,1.116,.193),
      new T.Vector3(x-.058,1.095,.027),new T.Vector3(x-.091,.942,-.222)
    ])
    add(new T.TubeGeometry(cable,14,.013,6,false),black,0,0,0)
  }
  box(dark,-.171,1.047,.246,.133,.045,.064)
  for(let i=0;i<67;i++)box(steel,-.53+i*.021,.684,.363,.006,.503,.003)
  for(const sign of [-1,1]){
    part(rotor,0xffffff,.173+sign*.43,.684,.372,.514,.514,1)
    box(edge,.173,.684,.368,.704,.035,.026,0,0,sign*.834)
  }
  const {canvas,c,box:rect}=panel(1024,72)
  rect(0,0,1024,72,'#101512')
  c.font='bold 65px Arial, sans-serif'
  c.fillStyle='#eaffec'
  c.fillText('GEFORCE RTX 5090',30,60)
  for(let i=0;i<3;i++)rect(765+34*i,15,19,44,'#a5ff2b')
  add(new T.PlaneGeometry(1.418,.099),new T.MeshBasicMaterial({map:texture(canvas)}),.173,.982,.371)

  // One draw per material for the repeated hardware, including the animated rotors.
  for(const [material,parts] of batches){
    const mesh=new T.InstancedMesh(material===rgb||material===rotor?disc:cube,material,parts.length)
    parts.forEach(([matrix,color],index)=>{
      mesh.setMatrixAt(index,matrix)
      mesh.setColorAt(index,color)
    })
    tray.add(mesh)
  }
  const glazing=panel(256,256)
  const reflection=glazing.c.createLinearGradient(0,0,256,134)
  reflection.addColorStop(0,'#d4ffe838')
  reflection.addColorStop(.32,'#cdffe824')
  reflection.addColorStop(.321,'#0d1b1921')
  reflection.addColorStop(.83,'#0d1b1916')
  reflection.addColorStop(1,'#d4ffe842')
  glazing.box(0,0,256,256,reflection)
  const glass=new T.MeshBasicMaterial({map:texture(glazing.canvas),transparent:true,depthWrite:false,side:T.DoubleSide})
  glass.forceSinglePass=true
  add(new T.PlaneGeometry(1.93,1.765),glass,-.035,1.105,.624)
  add(new T.PlaneGeometry(.94,1.765),glass,-.999,1.105,.155).rotation.y=-Math.PI/2
  return {group,animate(time){
    cooler.rotation=time*6.1
    gpu.rotation=time*4.6
  }}
}
