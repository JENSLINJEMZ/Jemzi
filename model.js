import * as T from 'three'

export const looks=['Signal Hoodie','Velocity Jacket','Utility Overshirt','Contour Tee']
export const selected=Math.max(0,['1','2','3','4'].indexOf(new URLSearchParams(location.search).get('look')))
export async function loadMaps(loader,image){
  const [front,turn,wardrobe]=await Promise.all([
    image?image.decode().then(()=>new T.Texture(image)):loader.loadAsync('./binary-rain.png'),
    loader.loadAsync('./turnaround.png'),loader.loadAsync('./wardrobe.png')
  ])
  front.needsUpdate=true
  return {front,turn,wardrobe}
}
const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// The front portrait, profile and rear views share these landmarks.
// Each row gives height from the crown, half-width and the two profile edges.
const skull=[
  [56,4,460,468],[76,134,310,615],[112,211,238,723],
  [152,261,184,788],[227,299,160,838],[295,297,173,845],
  [348,275,228,830],[390,244,253,816],[433,211,258,797],
  [463,208,267,771],[512,209,254,744],[549,204,247,717],
  [578,192,229,692],[610,179,223,666],[645,155,234,630],
  [673,126,221,555],[699,90,225,440],[714,48,262,365],[721,2,313,319]
]
function surface(cols,rows,shape){
  const geo=new T.PlaneGeometry(1,1,cols,rows)
  const {position,uv}=geo.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i)
    const [x,y,z,s=u,t=v]=shape((u-.5)*2*pi,v)
    position.setXYZ(i,x,y,z)
    uv.setXY(i,s,t)
  }
  geo.computeVertexNormals()
  return geo
}

function headSurface(){
  const profile=new T.CatmullRomCurve3(skull.map(([y,w,f,b])=>vec([w,f,b])))
  return surface(160,144,(a,t)=>{
    const k=t*(skull.length-1),j=Math.min(Math.floor(k),skull.length-2)
    const h=T.MathUtils.lerp(skull[j][0],skull[j+1][0],k-j)/1000
    const radii=profile.getPoint(t)
    const {x:w,y:f,z:b}=radii.multiplyScalar(.001)
    const x=w*sin(a),c=cos(a)
    const hair=1-T.MathUtils.smoothstep(h,.28,.46)
    const curl=hair*(.006*sin(18*a+43*h)+.005*sin(33*a-35*h)+.004*sin(49*a+11*h))*sin(t*pi)
    const nose=exp(-((h-.52)**2)/.0018-((x/.055)**2))
    const bridge=exp(-((h-.48)**2)/.0022-((x/.027)**2))
    const cheeks=exp(-((h-.52)**2)/.003-(((abs(x)-.109)/.057)**2))
    const z=.55-(f+b)*.5+(b-f)*.5*c+curl*c+Math.max(c,0)*(.064*nose+.016*bridge+.023*cheeks)
    const nape=.082*T.MathUtils.smoothstep(h,.45,.625)*T.MathUtils.smoothstep(-z,-.08,.095)
    return [x+curl*sin(a),.5-h-nape,z,h,c]
  })
}

const vertexShader=`
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    st=uv;
    local=position;
    n=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const headShader=`
  uniform sampler2D front,turn;
  uniform float reveal;
  varying vec2 st;
  varying vec3 local,n,view;
  // Average the original halftone at the first mip before it can alias.
  vec3 portrait(vec2 uv){
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float stepSize=max(length(dx),length(dy));
    vec3 sum=vec3(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      sum+=textureLod(front,uv+.47*(float(i)*dx+float(j)*dy),1.).rgb;
    }
    return mix(sum/9.,textureLod(front,uv,3.).rgb,smoothstep(.009,.017,stepSize));
  }
  void main(){
    float y=st.x;
    float sideU=.55-local.z;
    vec3 forward=portrait(vec2(.498+local.x,1.-y));
    vec3 profile=texture2D(turn,vec2(sideU*.5,1.-y*1.035)).rgb;
    vec3 back=texture2D(turn,vec2(.743-local.x*.511,1.-y*.973)).rgb;
    float c=st.y;
    vec3 ink=mix(profile,forward,smoothstep(.23,.65,c));
    ink=mix(ink,back,smoothstep(.16,.64,-c));
    float rim=max(0.,1.-abs(dot(normalize(n),normalize(view))));
    vec3 edge=vec3(.51,.72,.035)*pow(rim,3.)*.33;
    gl_FragColor=vec4(reveal*(ink*1.24+edge),1.);
  }`
const clothShader=`
  uniform sampler2D wardrobe;
  uniform float style, reveal;
  uniform vec3 pigment;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    vec3 N=normalize(n),V=normalize(view);
    float rim=max(0.,1.-abs(dot(N,V)));
    float key=.5+.5*dot(N,normalize(vec3(-.72,.8,.52)));
    float grain=fract(sin(dot(floor(local.xy*360.)+floor(local.z*251.),vec2(19.13,31.17)))*5174.);
    vec3 color=pigment;
    if(pigment.r<0.){
      float rear=step(local.z,0.);
      float u=mix(st.x,1.-st.x,rear);
      vec3 tex=texture2D(wardrobe,vec2((style+u)*.25,1.-(st.y+rear)*.5)).rgb;
      color=mix(vec3(.08,.091,.1),max(vec3(.052,.065,.063),tex),smoothstep(.10,.19,st.y));
    }
    vec2 p=vec2(local.x*1.1+local.z*.71,local.y-local.z*.13)*76.;
    float dotMask=(1.-smoothstep(.12,.35,length(fract(p)-.5)))*(1.-smoothstep(.5,1.5,length(fwidth(p))));
    vec3 lime=vec3(.76,.98,.052);
    float dots=dotMask*(.36+.64*grain);
    vec3 shade=color*(.46+.67*key+.28*dots);
    shade+=lime*(.105*dots+pow(rim,2.15)*(.16+.73*dots));
    if(pigment.r>.4 && pigment.g<.35)shade=shade*(.36+.72*grain+.62*dots);
    gl_FragColor=vec4(shade*reveal,1.);
  }`

function mesh(parent,geometry,material,at=[0,0,0]){
  const part=new T.Mesh(geometry,material)
  part.position.set(...at)
  parent.add(part)
  return part
}
function ellipsoid(parent,m,at,x,y,z){
  const item=mesh(parent,new T.SphereGeometry(1,32,24),m,at)
  item.scale.set(x,y,z)
  return item
}
function cord(parent,m,path,r){
  const spline=new T.CatmullRomCurve3(path.map(vec))
  return mesh(parent,new T.TubeGeometry(spline,Math.max(18,path.length*4),r,8),m)
}

// Cross-sections follow the actual bend of the wrist, elbow and knee.
function limb(parent,m,path,radii,folds=0){
  const spline=new T.CatmullRomCurve3(path.map(vec))
  const frames=spline.computeFrenetFrames(64,false)
  const geo=surface(32,64,(a,t)=>{
    const k=Math.round(t*64)
    const i=Math.min(radii.length-2,Math.floor(t*(radii.length-1)))
    const r=T.MathUtils.lerp(radii[i],radii[i+1],t*(radii.length-1)-i)
      *(1+folds*(sin(32*t+6*sin(a+4*t))+sin(22*t-a*2)*.55))
    const p=spline.getPointAt(t).addScaledVector(frames.normals[k],r*cos(a))
      .addScaledVector(frames.binormals[k],-r*sin(a))
    return [p.x,p.y,p.z]
  })
  return mesh(parent,geo,m)
}

export function model(textures,style=0){
  const body=new T.Group(),head=new T.Group()
  body.add(head)
  head.position.set(0,1.275,.144)
  const headLevel={value:1},bodyLevel={value:1}
  const {front,turn,wardrobe}=textures
  const face=new T.ShaderMaterial({vertexShader,fragmentShader:headShader,
    uniforms:{front:{value:front},turn:{value:turn},reveal:headLevel}})
  mesh(head,headSurface(),face)
  function material(rgb,level=bodyLevel){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{wardrobe:{value:wardrobe},style:{value:style},pigment:{value:vec(rgb)},reveal:level}})
  }
  const fabric=material([-1,0,0]),black=material([.093,.105,.114])
  const panel=material([.113,.127,.14]),lime=material([.75,1,.025])
  const skin=material([.445,.276,.107]),sole=material([.34,.39,.42])
  const metal=material([.48,.49,.14],headLevel)
  for(const sign of [-1,1]){
    const x=sign*.204
    cord(head,metal,[[sign*.158,.066,.164],[x,.061,.099],[x*1.04,.055,.035],[x*1.03,.048,-.022],[x,.015,-.043]],.0025)
  }
  head.scale.setScalar(1.32)
  limb(body,skin,[[0,.72,.045],[0,.955,.073],[0,1.286,.134]],[.183,.181,.17])
  const broad=[1.04,1.09,.986,.944][style]
  const waist=[.59,.525,.585,.475][style]
  const chest=[.637,.663,.603,.579][style]
  const torso=new T.CatmullRomCurve3([
    [.203,.915,.202],[.365,.856,.235],[chest-.04,.762,.295],[chest,.565,.348],
    [chest-.016,.34,.344],[waist,.047,.336],[waist+.017,-.284,.358],[waist,-.57,.352],[waist*.97,-.69,.318]
  ].map(vec))
  const chestGeo=surface(100,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const fold=.008*sin(14*a+4*t)+.006*sin(37*t+2*sin(a*4))
    const x=(w+fold)*sin(a)
    const z=(d+fold)*cos(a)
    const extent=[.222,.213,.254,.231][style]
    return [x,y,z,.5+sin(a)*extent,.098+.818*t]
  })
  const shirt=mesh(body,chestGeo,fabric)
  shirt.rotation.x=.081
  shirt.position.z=.017
  ellipsoid(body,black,[0,-.535,.02],waist,.256,.347)
  // The collar and hood remain dimensional from behind the chair.
  if(style===0){
    const hood=ellipsoid(body,panel,[0,.761,-.205],.401,.192,.249)
    hood.rotation.x=.38
    cord(body,black,[[-.32,.79,-.18],[-.26,.7,-.354],[0,.622,-.39],[.26,.7,-.354],[.32,.79,-.18]],.029)
  }
  const trim=style===1?lime:panel
  const collarRadius=[.253,.21,.212,.199][style]
  const collar=mesh(body,new T.TorusGeometry(collarRadius,[.064,.017,.035,.017][style],16,64),black,[0,.883,.061])
  collar.rotation.x=pi/2+.23
  if(style===1)limb(body,panel,[[0,.835,.063],[0,.974,.067]],[.237,.208])
  for(const sign of [-1,1]){
    const s=sign,w=broad
    const elbow=[s*.879*w,.084,.223],shoulder=[s*.58*w,.62,.012]
    const wrist=s<0?[-1.18,.192,.93]:[.499,.19,.925]
    const midway=[s*.795*w,.386,.079]
    const sleeve=style===3?[s*.827*w,.328,.111]:elbow
    const radius=[.217,.196,.205,.177][style]
    const suit=black
    ellipsoid(body,suit,shoulder,.217,radius*.93,radius)
    limb(body,suit,[shoulder,midway,sleeve],[radius,radius*1.04,radius*.99,radius*.95],.033)
    if(style===1){
      for(const offset of [-.02,.022]){
        cord(body,lime,[[s*.19,.905,.06+offset],[s*.56,.815,.036+offset],[s*.79,.744,.059+offset],
          [s*1.047,.485,.08+offset],[s*1.128,.24,.17+offset],[s*1.15,.085,.221+offset],
          [s*1.099,.086,.304+offset]],.012)
      }
    }
    if(style===3){
      limb(body,lime,[[s*.818*w,.349,.098],sleeve],[.18,.176])
      limb(body,skin,[sleeve,[s*.858*w,.22,.148],elbow],[.163,.152,.137])
    }
    if(style===2){
      limb(body,panel,[[s*.827,.278,.127],[s*.875,.125,.192]],[.2,.222,.21],.055)
    }
    const arm=style<2?suit:skin
    const width=style<2?radius:.145
    const handMid=vec(elbow).lerp(vec(wrist),.41)
    handMid.y=.127
    ellipsoid(body,arm,elbow,width,width,width)
    limb(body,arm,[elbow,handMid.toArray(),wrist],[width,width*1.02,width*.984,width*.734,width*.539],style<2?.033:0)
    const band=vec(wrist).lerp(handMid,.158).toArray()
    if(style<2||s>0){
      limb(body,black,[band,wrist],[width*.79,width*.73])
      if(style>1)ellipsoid(body,lime,band,.061,.119,.031)
    }
    const x=s<0?-1.227:.447
    const palm=[x,.207,1.104]
    limb(body,skin,[wrist,palm],[.087,.105])
    ellipsoid(body,skin,palm,.136,.071,.151)
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.058
      const z=1.354-.022*(finger-1.3)**2
      const target=[x+dx*1.19,.164,z]
      limb(body,skin,[[x+dx,.214,1.154],[x+dx*1.09,.238,1.249],target],[.032,.029,.023])
      ellipsoid(body,skin,target,.023,.024,.024)
    }
    cord(body,skin,[[x-.098*s,.2,1.04],[x-.144*s,.201,1.132],[x-.148*s,.164,1.197]],.034)
    const knee=[s*.425,-.573,1.178]
    limb(body,black,[[s*.32,-.54,.04],[s*.358,-.547,.68],knee],[.337,.298,.258,.237],.022)
    ellipsoid(body,black,knee,.239,.234,.235)
    limb(body,black,[knee,[s*.445,-1.314,1.126],[s*.441,-2.198,1.253]],[.238,.21,.215,.169,.142],.031)
    ellipsoid(body,panel,[s*.443,-2.217,1.391],.18,.161,.375)
    ellipsoid(body,sole,[s*.443,-2.339,1.398],.188,.065,.377)
    cord(body,trim,[[s*.607,-2.226,1.282],[s*.62,-2.252,1.391],[s*.59,-2.24,1.572]],.012)
  }
  return {body,head,headLevel,bodyLevel}
}
