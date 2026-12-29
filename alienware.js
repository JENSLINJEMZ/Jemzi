import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { panel } from './display.js'

// Draw on the housing in rear-view coordinates, including the recessed vent.
function backplate(portrait) {
  const { canvas, c } = panel(1888, 976)
  c.scale(2, 2)
  const paint = c.createLinearGradient(0, 0, 0, 488)
  paint.addColorStop(0, portrait?'#ffffff':'#303339')
  paint.addColorStop(1, portrait?'#b1b5b8':'#090a0b')
  c.fillStyle = paint
  c.fillRect(0, 0, 944, 488)
  c.strokeStyle = portrait?'#83868a':'#42444a'
  c.stroke(new Path2D('M107 488V345Q107 315 137 315H384V346A88 88 0 0 0 560 346V315H807Q837 315 837 345V488'))
  c.strokeStyle = portrait?'#65686a':'#ffffff'
  c.lineWidth = 1.6
  const numeral=portrait?'M652 188H730Q739 188 739 198V232H667V245H739V261H652V215H724V204H652Z':'M652 188H730Q739 188 739 198V204H652ZM667 215H739V251Q739 261 729 261H652V245H724V232H667Z'
  c.stroke(new Path2D(numeral+'M750 188H765V219H818V188H832V235H760Q750 235 750 225ZM819 245H832V261H819Z'))

  const led = '#c6ff0a'
  c.fillStyle = led
  c.shadowColor = led
  c.shadowBlur = 24
  c.fill(new Path2D('M190 193C161 193 162 228 183 253Q190 261 197 253C218 228 219 193 190 193Z'))
  c.shadowBlur = 0
  c.fillStyle = '#131519'
  c.fill(new Path2D('M173 227Q184 231 186 240Q177 240 173 227Z M207 227Q196 231 194 240Q203 240 207 227Z'))
  c.beginPath()
  c.roundRect(392, 16, 160, 407, 80)
  c.fill()
  c.strokeStyle = led
  c.shadowBlur = 17
  c.lineWidth = 4
  for (const r of [75, 43]) {
    c.beginPath()
    c.roundRect(472-r, 96-r, 2*r, 247+2*r, r)
    c.stroke()
  }
  c.shadowBlur = 0
  c.fillStyle = '#647258'
  for (const sign of [-1,1]) {
    for (let i=0; i<31; i++) c.fillRect(465+sign*64, 96+i*8, 14, 3)
    c.save()
    c.translate(472, sign===1 ? 343 : 96)
    for (let i=0; i<26; i++) {
      c.fillRect(57,-1,14,3)
      c.rotate(sign*Math.PI/26)
    }
    c.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function alienware(stand,screen,portrait=false) {
  const display=new T.Group()
  stand.add(display)
  const scale=portrait?.7:1.2
  display.scale.set(scale,portrait?.84:scale,scale)
  if(portrait)display.rotation.z=Math.PI/2
  const dark = new T.MeshStandardMaterial({color:0x121317, roughness:.58})
  const white = new T.MeshStandardMaterial({color:0xb6b8bf, roughness:.44, emissive:0x939399})
  function piece(geometry, material, x, y, z, parent=stand) {
    const mesh = new T.Mesh(geometry,material)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function curve(geo){
    const pos=geo.attributes.position
    if(!portrait)for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+.085*pos.getX(i)**2)
    geo.computeVertexNormals()
    return geo
  }
  piece(curve(new T.BoxGeometry(3.264,1.483,.083,48)),dark,0,-.022,-.044,display)
  piece(new RoundedBoxGeometry(2.82,1.44,.17,4,.08),dark,0,-.043,-.105,display)
  const w=portrait?1.15:3.2*scale,h=portrait?2.14:1.371*scale
  const face=new T.PlaneGeometry(w/scale,h/scale,48,1)
  piece(curve(face),new T.MeshBasicMaterial({map:screen}),0,0,.002).scale.setScalar(scale)
  const map = backplate(portrait)
  const shell = new RoundedBoxGeometry(2.77,1.428,.328,8,.163)
  const { position, uv } = shell.attributes
  for (let i=0; i<position.count; i++) {
    uv.setXY(i, .5-position.getX(i)/2.77, .5+position.getY(i)/1.428)
  }
  const finish = new T.MeshStandardMaterial({map,color:0x99999f,emissiveMap:map,emissive:0xbdbdbd,roughness:.5})
  piece(shell,finish,0,-.046,-.233,display)
  piece(new RoundedBoxGeometry(.164,.42,.6-.36*scale,3,.052),dark,0,-.036,-.30-.18*scale)
  const post=piece(new T.CapsuleGeometry(.116,1.43,8,28),white,0,-.35,-.574)
  post.rotation.x=.124
  const legs = new T.Shape()
  legs.moveTo(-.16,-.06)
  legs.lineTo(.16,-.06)
  legs.lineTo(.862,.92)
  legs.lineTo(.778,.973)
  legs.lineTo(0,.36)
  legs.lineTo(-.778,.973)
  legs.lineTo(-.862,.92)
  legs.closePath()
  for(const [material, y] of [[white,-1.184],[dark,-1.222]]) {
    const wing=new T.ExtrudeGeometry(legs,{depth:.026,bevelSegments:2,bevelSize:.008,bevelThickness:.008})
    const points=wing.attributes.position
    for(let i=0;i<points.count;i++){
      points.setZ(i,points.getZ(i)-.096*Math.max(0,1-Math.abs(points.getX(i))/.6))
    }
    wing.computeVertexNormals()
    const base=piece(wing,material,0,y,-.73)
    base.rotation.x=Math.PI/2
  }
  const {canvas,c} = panel(1024,96)
  c.font='bold 61px Arial'
  c.fillStyle='#e1e3e2'
  c.textAlign='center'
  c.fillText('A L I E N W A R E',512,71)
  const tag=new T.CanvasTexture(canvas)
  tag.colorSpace=T.SRGBColorSpace
  piece(new T.PlaneGeometry(.61,.057),new T.MeshBasicMaterial({map:tag,transparent:true}),0,-h/2-.045,.003)
  piece(new T.BoxGeometry(.04,.008,.021),new T.MeshBasicMaterial({color:0xc1ff0a}),w/2-.096,-h/2-.078,portrait?0:.24)
}
