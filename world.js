import * as T from 'three'
import { contact } from './contact.js'
import { studio } from './studio.js'
import { binaryCity } from './city.js'

export async function createWorld(container,screen,context,projects,portrait,mobile){
  const renderer=new T.WebGLRenderer({canvas:context.canvas,context})
  container.appendChild(renderer.domElement)
  const textures=new T.TextureLoader()
  const load=name=>textures.loadAsync(mobile?'./mobile/'+name.split('.')[0]+'.webp':'./'+name)
  const [windowMap,sky,front,side,mark,mask]=await Promise.all([
    load('window.webp'),load('skyline.webp'),load('front.png'),load('side.png'),
    textures.loadAsync('./mark.svg'),load('jj-hood.png'),portrait.decode()
  ])
  const art=new T.Texture(portrait)
  art.needsUpdate=true
  windowMap.colorSpace=sky.colorSpace=T.SRGBColorSpace
  const room=studio(screen,windowMap,art,front,side,mark,mask,mobile)
  const camera = new T.PerspectiveCamera(48,1,.02,200)
  let width,height,drawContact,city
  return (p,x,y,time,pointer,contactAmount)=>{
    if(width!==innerWidth||height!==innerHeight){
      width=innerWidth
      height=innerHeight
      camera.aspect=width/height
      const ratio=mobile?Math.min(1.35,Math.sqrt(750000/(width*height))):Math.min(1.6,Math.sqrt(2600000/(width*height)))
      renderer.setDrawingBufferSize(width,height,Math.min(devicePixelRatio,ratio))
    }
    // Prepare the city during the monitor sequence, away from the first paint.
    if(p>=25)city??=binaryCity(sky,projects)
    if(p>=45)camera.clearViewOffset()
    const render=p<45?room:city
    render(renderer,camera,p,x,y,time,pointer)
    if(contactAmount){
      drawContact??=contact()
      drawContact(renderer,camera.aspect,contactAmount,x,y,time)
    }
  }
}
