import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {model,looks,loadMaps,selected} from './model.js'

const canvas=document.querySelector('canvas'),hint=document.querySelector('#hint')
const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
const renderer=context&&new T.WebGLRenderer({canvas,context})
if(!context){
  canvas.hidden=true
  document.querySelector('#angles').hidden=true
  const sheet=new Image()
  sheet.src='./wardrobe.png'
  sheet.alt='Four outfits in order with matching backs below'
  hint.before(sheet)
  hint.textContent='3D unavailable · Front and back references'
}
const scene=new T.Scene(), camera=new T.PerspectiveCamera(18,1,.04,60)
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false
controls.minDistance=1.45
controls.maxDistance=30
controls.maxPolarAngle=Math.PI*.84
const maps=context&&await loadMaps(new T.TextureLoader()).catch(error=>{
  hint.textContent='Could not load the model. Reload to try again.'
  throw error
})
const draw=()=>renderer?.render(scene,camera)
controls.addEventListener('change',draw)
const fits=['Relaxed fit','Athletic fit','Loose fit','Slim fit']
const buttons=looks.map((name,i)=>{
  const button=document.createElement('button')
  button.innerHTML='<em>0'+(i+1)+'</em>'+name+'<small>'+fits[i]+'</small>'
  document.querySelector('#styles').append(button)
  button.onclick=()=>choose(i)
  return button
})
const figures=[]
function choose(i){
  buttons.forEach((b,j)=>b.ariaPressed=String(i===j))
  document.querySelector('#try').href='./?look='+(i+1)
  history.replaceState(null,'','?look='+(i+1))
  if(!renderer)return
  scene.clear()
  figures[i]??=model(maps,i)
  scene.add(figures[i].body)
  draw()
}
const poses=[[0,.77,2.68],[86,.77,2.68],[180,.77,2.68],[36,-.26,4.9],[12,1.33,1.32]]
let angle=0
const views=document.querySelectorAll('#angles button')
function frame(i){
  angle=i
  const [degrees,y,height]=poses[i]
  const radians=T.MathUtils.degToRad(degrees)
  const radius=Math.max(height,(i===4?1.1:3.56)/camera.aspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))
  controls.target.set(i===0?-.145:0,y,i===3?.58:.17)
  camera.position.set(controls.target.x+sin(radians)*radius,y+(i===3?.2:.065)*radius,controls.target.z+cos(radians)*radius)
  controls.update()
  views.forEach((b,j)=>b.ariaPressed=String(i===j))
  draw()
}
const {sin,cos}=Math
views.forEach((b,i)=>b.onclick=()=>frame(i))
controls.addEventListener('start',()=>views.forEach(b=>b.ariaPressed='false'))
if(renderer)new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  frame(angle)
}).observe(canvas)
choose(selected)
if(renderer)hint.textContent='Drag to rotate · Scroll or pinch to zoom'
