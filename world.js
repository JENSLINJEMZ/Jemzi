import * as T from 'three'
import { studio } from './studio.js'
import { binaryCity } from './city.js'

export async function createWorld(container,screen,context,projects){
  const renderer=new T.WebGLRenderer({canvas:context.canvas,context,antialias:true})
  container.appendChild(renderer.domElement)
  const textures=new T.TextureLoader()
  const [windowMap,sky]=await Promise.all(['./window.webp','./skyline.webp'].map(src=>textures.loadAsync(src)))
  windowMap.colorSpace=sky.colorSpace=T.SRGBColorSpace
  const room=await studio(screen,windowMap),city=binaryCity(sky,projects)
  const camera = new T.PerspectiveCamera(48,1,.02,200)
  let width,height
  return (p,x,y,time,pointer)=>{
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
  }
}
