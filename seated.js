import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// The front portrait, profile and rear views share these landmarks.
// Each row gives height from the crown, half-width and the two profile edges.
const skull=[
  [49,3,492,498],[74,121,326,641],[112,199,239,733],
  [163,255,184,799],[222,281,167,828],[284,287,181,839],
  [342,275,229,833],[394,249,253,814],[433,227,258,798],
  [463,221,267,788],[512,215,254,767],[549,207,247,747],
  [578,202,229,726],[610,195,223,704],[645,182,234,689],
  [682,174,216,686],[708,168,237,685],[723,166,281,689],
  [731,165,338,694],[756,166,364,704],[802,176,376,731],[898,236,357,787]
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
    const c=cos(a)
    const hair=1-T.MathUtils.smoothstep(h,.28,.46)
    const curl=hair*(.01*sin(8*a+31*h)+.007*sin(18*a+43*h)+.004*sin(33*a-35*h))*sin(t*pi)
    const x=(w+curl)*sin(a)
    const nose=exp(-((h-.52)**2)/.0018-((x/.055)**2))
    const bridge=exp(-((h-.48)**2)/.0022-((x/.027)**2))
    const cheeks=exp(-((h-.52)**2)/.003-(((abs(x)-.109)/.057)**2))
    const z=.55-(f+b)*.5+(b-f)*.5*c+curl*c+Math.max(c,0)*(.064*nose+.016*bridge+.023*cheeks)
    // Carry the hairline, jaw and nape down to the collar on one surface.
    const wave=hair*(.013*sin(a*5+23*h)+.016*sin(a-8*h))*sin(t*pi)
    return [x+.024*hair,.5-h+wave,z,h,c]
  })
}

const vertexShader=`
  uniform vec4 portrait;
  varying vec2 offset;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    st=uv;
    local=position;
    n=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    view=-p.xyz;
    if(portrait.w>0.){
      vec3 origin=(viewMatrix*vec4(portrait.xyz,1.)).xyz;
      offset=(p.xy*origin.z/p.z-origin.xy)/portrait.w;
    }else offset=vec2(0.,-1.);
    gl_Position=projectionMatrix*p;
  }`
const headShader=`
  uniform sampler2D turn;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    float y=st.x;
    float taper=mix(y*.973,.65+.54*(y-.61),smoothstep(.51,.7,y));
    vec3 profile=texture2D(turn,vec2((.55-local.z)*.5,1.-y*1.035)).rgb;
    vec3 back=texture2D(turn,vec2(.743-local.x*.511,1.-taper)).rgb;
    vec3 ink=mix(profile,back,smoothstep(.25,.7,-st.y));
    float rim=max(0.,1.-abs(dot(normalize(n),normalize(view))));
    gl_FragColor=vec4(ink*1.24+vec3(.51,.72,.035)*pow(rim,3.)*.33,1.);
  }`

const clothShader=`
  uniform sampler2D shirt;
  uniform float reveal;
  uniform vec3 pigment;
  varying vec2 offset;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    vec3 N=normalize(n),V=normalize(view);
    float rim=1.-min(1.,abs(dot(N,V)));
    float key=.5+.5*dot(N,normalize(vec3(-.72,.8,.52)));
    vec3 lime=vec3(.82,.98,.04);
    vec2 grid=st*vec2(76.,112.);
    vec2 grain=fract(sin(dot(floor(grid),vec2(19.13,31.17))+vec2(0.,2.3))*5174.);
    float d=length(fract(grid)-.5+(grain-.5)*.58);
    float pixel=length(fwidth(grid));
    float aa=clamp(pixel*.24,.04,.28);
    float dots=(1.-smoothstep(.22-aa,.22+aa,d))*(.47+.53*grain.x);
    dots=mix(dots,.115,smoothstep(.68,1.4,pixel));
    vec3 shade=pigment*(.14+.69*key*key+.98*dots);
    if(pigment.r<0.){
      // Project the knit across chest and sleeves at the same stitch size.
      float panel=smoothstep(-.12,.12,.124*local.y-local.z);
      float neckline=(1.-panel)*(1.-smoothstep(.32,.68,abs(local.x)));
      vec2 uv=vec2(.25+.174*local.x,.971-.51*(1.-local.y)-.11*neckline*smoothstep(.14,.72,local.y));
      vec3 knit=mix(texture2D(shirt,uv).rgb,texture2D(shirt,uv+vec2(.5,0.)).rgb,panel);
      shade=vec3(.009,.012,.008)+knit*(.76+.95*key)+lime*.11*rim*rim*key;
    }
    shade+=lime*(.045*dots+.09*key*dots+rim*rim*(.032+.42*dots));
    // Continue the sloping shoulder line beneath the original crew neck.
    float x=abs(offset.x);
    float edge=max(.421-.132*smoothstep(.048,.244,x),.132+.596*min(x,.4)+.19*max(x-.4,0.));
    float join=-offset.y-edge;
    if(join<-.014)discard;
    gl_FragColor=vec4(shade*reveal*smoothstep(-.014,.065,join),1.);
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

export function seatedBody(turn,shirt,portrait){
  const body=new T.Group(),rear=new T.Group()
  body.add(rear)
  body.position.z=2.48
  body.rotation.y=pi
  const reveal={value:0}
  mesh(rear,headSurface(),new T.ShaderMaterial({
    vertexShader,fragmentShader:headShader,uniforms:{turn:{value:turn}}
  }))
  function material(rgb){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},pigment:{value:vec(rgb)},reveal,portrait}})
  }
  const fabric=material([-1,0,0]),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.375,.213,.067]),sole=material([.34,.39,.42])
  const metal=material([.48,.49,.14])
  for(const sign of [-1,1]){
    const x=sign*.204
    cord(rear,metal,[[sign*.158,.066,.164],[x,.061,.099],[x*1.04,.055,.035],[x*1.03,.048,-.022],[x,.015,-.043]],.0025)
  }
  const torso=new T.CatmullRomCurve3([
    [.185,1.003,.221],[.382,.901,.265],[.64,.813,.307],[.719,.652,.364],
    [.694,.408,.39],[.652,.119,.381],[.628,-.216,.378],[.62,-.546,.361],[.584,-.642,.33]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.009*sin(15*a+3*t)+.006*sin(30*t+3*sin(4*a))+.009*sin(18*a-9*t)
    const bulge=folds*(.15+sides)*T.MathUtils.smoothstep(t,0,.16)
    const collar=.129*exp(-t*17)*Math.max(0,cos(a))
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.124*y,.5+a/(2*pi),t]
  })
  mesh(body,chest,fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  for(const s of [-1,1]){
    const elbow=[s*.972,.142,.235]
    const wrist=s<0?[-1.17,.167,.942]:[.499,.19,.925]
    // A tapered sleeve curves out of the shoulder into the bent upper arm.
    const sleeve=[s*.858,.319,.156]
    limb(body,fabric,[[s*.46,.71,.056],[s*.672,.623,.069],[s*.789,.48,.11],sleeve],
      [.118,.209,.22,.207,.193],.035)
    limb(body,black,[[s*.84,.361,.142],sleeve],[.198,.203,.197])
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.138
    limb(body,skin,[[s*.79,.46,.11],sleeve,elbow,mid.toArray(),wrist],
      [.171,.169,.157,.153,.14,.119,.092,.077])
    if(s>0)limb(body,black,[vec(wrist).lerp(mid,.16).toArray(),wrist],[.093,.088])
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
    cord(body,panel,[[s*.607,-2.226,1.282],[s*.62,-2.252,1.391],[s*.59,-2.24,1.572]],.012)
  }
  return {body,rear,reveal}
}
