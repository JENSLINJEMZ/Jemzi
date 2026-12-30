import * as T from 'three'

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
    vec3 profile=texture2D(turn,vec2((.55-local.z)*.5,1.-y*1.035)).rgb;
    vec3 back=texture2D(turn,vec2(.743-local.x*.511,1.-y*.973)).rgb;
    vec3 ink=mix(profile,back,smoothstep(.16,.64,-st.y));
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
    vec2 grid=st*vec2(68.,73.);
    float grain=fract(sin(dot(floor(grid),vec2(19.13,31.17)))*5174.);
    float d=length(fract(grid)-.5+(grain-.5)*vec2(.175,.237));
    float aa=clamp(length(fwidth(grid))*.24,.04,.28);
    float dots=(1.-smoothstep(.22-aa,.22+aa,d))*(.47+.53*grain);
    vec3 shade=pigment*(.21+.39*key+1.76*dots);
    if(pigment.r<0.){
      // Wrap the matching front and back knit around one seam.
      float u=.5-.246*sin(st.x*6.283185);
      float panel=step(.25,abs(st.x-.5));
      vec3 knit=texture2D(shirt,vec2((u+panel)*.5,1.-(.066+.89*st.y))).rgb;
      shade=vec3(.009,.012,.008)+knit*(1.08+.58*key);
    }
    shade+=lime*(.054*dots+.105*key*dots+rim*rim*(.035+.67*dots));
    if(pigment.r<0.){
      shade*=1.-smoothstep(.69,.93,local.y)*.35;
    }
    // Continue the sloping shoulder line beneath the original crew neck.
    float x=abs(offset.x);
    float edge=max(.421-.132*smoothstep(.048,.244,x),.132+.596*min(x,.49));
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
  const skin=material([.395,.221,.083]),sole=material([.34,.39,.42])
  const metal=material([.48,.49,.14])
  for(const sign of [-1,1]){
    const x=sign*.204
    cord(rear,metal,[[sign*.158,.066,.164],[x,.061,.099],[x*1.04,.055,.035],[x*1.03,.048,-.022],[x,.015,-.043]],.0025)
  }
  rear.scale.setScalar(1.23)
  limb(rear,material([.26,.139,.068]),[[0,-.368,-.033],[0,-.245,-.022],[0,.01,.044]],[.17,.149,.137])

  const torso=new T.CatmullRomCurve3([
    [.19,.938,.213],[.368,.791,.236],[.547,.683,.264],[.603,.521,.301],
    [.561,.343,.313],[.533,.074,.307],[.549,-.236,.329],[.56,-.546,.327],[.54,-.642,.307]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.009*sin(15*a+3*t)+.006*sin(30*t+3*sin(4*a))+.009*sin(18*a-9*t)
    const bulge=folds*(.15+sides)
    const collar=.18*exp(-t*17)*Math.max(0,cos(a))
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.067*y,.5+a/(2*pi),t]
  })
  mesh(body,chest,fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  for(const s of [-1,1]){
    const elbow=[s*.847,.116,.23]
    const wrist=s<0?[-1.17,.167,.942]:[.499,.19,.925]
    // A tapered sleeve curves out of the shoulder into the bent upper arm.
    const sleeve=[s*.744,.291,.152]
    limb(body,black,[[s*.382,.651,.011],[s*.556,.546,.035],[s*.669,.421,.089],sleeve],
      [.114,.192,.186,.174,.167],.04)
    limb(body,black,[[s*.726,.328,.132],sleeve],[.171,.173,.169])
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.117
    limb(body,skin,[[s*.693,.408,.092],sleeve,elbow,mid.toArray(),wrist],
      [.153,.145,.141,.134,.128,.107,.084,.073])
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
