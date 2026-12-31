import * as T from 'three'
import { contact } from './contact.js'
import { studio } from './studio.js'
import { binaryCity } from './city.js'

export async function createWorld(container,screen,context,projects,portrait){
  const renderer=new T.WebGLRenderer({canvas:context.canvas,context,antialias:true})
  container.appendChild(renderer.domElement)
  const textures=new T.TextureLoader()
  const [windowMap,sky,turn,shirt,front,side]=await Promise.all([
    textures.loadAsync('./window.webp'),textures.loadAsync('./skyline.webp'),
    textures.loadAsync('./turnaround.png'),textures.loadAsync('./shirt.png'),
    textures.loadAsync('./front.png'),textures.loadAsync('./side.png'),portrait.decode()
  ])
  const art=new T.Texture(portrait)
  art.needsUpdate=true
  windowMap.colorSpace=sky.colorSpace=T.SRGBColorSpace
  const room=studio(screen,windowMap,art,turn,shirt,front,side),city=binaryCity(sky,projects)
  const camera = new T.PerspectiveCamera(48,1,.02,200)
  let width,height,drawContact
  return (p,x,y,time,pointer,contactAmount)=>{
    if(width!==innerWidth||height!==innerHeight){
      width=innerWidth
      height=innerHeight
      camera.aspect=width/height
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2600000/(width*height))))
      renderer.setSize(width,height,false)
    }
    if(p>=45)camera.clearViewOffset()
    const render=p<45?room:city
    render(renderer,camera,p,x,y,time,pointer)
    if(contactAmount){
      drawContact??=contact()
      drawContact(renderer,camera.aspect,contactAmount,x,y,time)
    }
  }
}
