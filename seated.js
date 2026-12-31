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
  uniform float lift;
  varying vec2 offset;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    st=uv;
    local=position;
    n=normalMatrix*normal;
    vec3 posed=position;
    posed.y+=lift*smoothstep(.2,.87,local.y);
    vec4 p=modelViewMatrix*vec4(posed,1.);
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
  uniform float reveal,time;
  uniform bool sleeve;
  uniform vec3 pigment;
  varying vec2 offset;
  varying vec2 st;
  varying vec3 local,n,view;
  // Follow the fabric around the arm, including the elbow, as the camera turns.
  float binary(vec2 uv){
    float lane=uv.x*(sleeve?4.:16.);
    float seed=fract(sin(floor(lane)*31.17+(sleeve&&local.x<0.?7.:2.))*5167.);
    float row=uv.y*(sleeve?27.:36.)+seed*18.-time*(.48+.34*seed);
    vec2 q=fract(vec2(lane,row))-.5;
    q.x*=4.3;
    float zero=abs(length(q*vec2(1.6,1.))-.288)*.76;
    float one=length(vec2(q.x,max(abs(q.y)-.27,0.)));
    one=min(one,length(q-vec2(-1.,1.)*clamp((q.y-q.x+.27)*.5,0.,.13)+vec2(0.,.27)));
    float bit=fract(sin(floor(row)+seed*51.)*1807.);
    float d=bit<.5?zero:one;
    float aa=clamp(fwidth(d)*.55,.025,.22);
    float glyph=1.-smoothstep(.047-aa,.047+aa,d);
    float trail=1.-smoothstep(0.,3.,mod(-floor(row),16.));
    float fade=smoothstep(.13,.25,uv.y)*(1.-smoothstep(.81,.96,uv.y));
    return (glyph+.18*exp(-12.*d))*trail*fade*(.58+.19*sin(time*.86+seed*24.));
  }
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
      vec3 knit;
      if(sleeve){
        knit=texture2D(shirt,vec2(.16+.17*st.x,.84-.72*st.y)).rgb;
      }else{
        float panel=smoothstep(-.12,.12,.124*local.y-local.z);
        float neckline=(1.-panel)*(1.-smoothstep(.32,.68,abs(local.x)));
        vec2 uv=vec2(.25+.156*local.x,.971-.51*(1.-local.y)-.11*neckline*smoothstep(.14,.72,local.y));
        knit=mix(texture2D(shirt,uv).rgb,texture2D(shirt,uv+vec2(.5,0.)).rgb,panel);
      }
      // Opaque charcoal under the emissive weave, with soft grazing light on the folds.
      float diffuse=key*key*key;
      float sheen=rim*rim*(.3+.7*key);
      vec3 cotton=vec3(.003,.0035,.004)+vec3(.027,.023,.013)*diffuse;
      cotton+=vec3(.035,.047,.012)*sheen;
      shade=linearToOutputTexel(vec4(cotton,1.)).rgb;
      shade+=knit*(.5+.81*key)+lime*binary(st)*(1.-rim*rim);
    }else{
      shade+=lime*(.045*dots+.09*key*dots+rim*rim*(.032+.42*dots));
    }
    // Continue the sloping shoulder line beneath the original crew neck.
    float x=abs(offset.x);
    float edge=max(.421-.132*smoothstep(.048,.244,x),.132+.596*min(x,.4)+.34*max(x-.4,0.));
    float join=-offset.y-edge;
    if(join<-.016)discard;
    gl_FragColor=vec4(shade*reveal*smoothstep(-.016,.021,join),1.);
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
    let r=T.MathUtils.lerp(radii[i],radii[i+1],t*(radii.length-1)-i)
      *(1+folds*(sin(32*t+6*sin(a+4*t))+sin(22*t-a*2)*.55))
    // Short compression folds gather inside the elbow and just above the cuff.
    if(m.uniforms.sleeve.value){
      const bend=exp(-(((t-.52)/.105)**2)),wrist=exp(-(((t-.91)/.082)**2))
      r+=.009*(bend+wrist)*sin(85*t+3*sin(a+7*t))
    }
    const p=spline.getPointAt(t).addScaledVector(frames.normals[k],r*cos(a))
      .addScaledVector(frames.binormals[k],-r*sin(a))
    return [p.x,p.y,p.z]
  })
  return mesh(parent,geo,m)
}

export function seatedBody(turn,shirt,portrait){
  const body=new T.Group(),rear=new T.Group()
  body.add(rear)
  rear.scale.setScalar(1.045)
  body.position.z=2.48
  body.rotation.y=pi
  const reveal={value:0},clock={value:0},lift={value:0}
  mesh(rear,headSurface(),new T.ShaderMaterial({
    vertexShader,fragmentShader:headShader,uniforms:{turn:{value:turn}}
  }))
  function material(rgb,sleeve=false){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},pigment:{value:vec(rgb)},reveal,portrait,
        sleeve:{value:sleeve},time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],true),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.375,.213,.067]),sole=material([.34,.39,.42])
  const metal=material([.48,.49,.14])
  for(const sign of [-1,1]){
    const x=sign*.204
    cord(rear,metal,[[sign*.158,.066,.164],[x,.061,.099],[x*1.04,.055,.035],[x*1.03,.048,-.022],[x,.015,-.043]],.0025)
  }
  const torso=new T.CatmullRomCurve3([
    [.19,1.003,.221],[.364,.899,.232],[.571,.784,.259],[.659,.62,.309],
    [.653,.405,.326],[.615,.119,.32],[.593,-.216,.325],[.582,-.546,.334],[.55,-.642,.321]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.009*sin(15*a+3*t)+.006*sin(30*t+3*sin(4*a))+.009*sin(18*a-9*t)
    const creases=.012*sin(36*t+4*sides+2*sin(5*a))*T.MathUtils.smoothstep(t,.24,.68)
    const bulge=(folds*(.4+sides)+creases)*T.MathUtils.smoothstep(t,0,.16)
    const collar=.129*exp(-t*17)*Math.max(0,cos(a))
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.124*y,.5+a/(2*pi),t]
  })
  mesh(body,chest,fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  for(const s of [-1,1]){
    const elbow=[s<0?-.889:.805,.077,.305]
    const wrist=s<0?[-1.17,.14,.942]:[.499,.167,.925]
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.122
    const cuff=vec(wrist).lerp(mid,.26).toArray()
    limb(body,sleeve,[[s*.412,.734,.05],[s*.581,.636,.079],[s*.69,.474,.112],
      [s*.749,.302,.163],elbow,mid.toArray(),cuff],
      [.1,.15,.18,.169,.148,.133,.132,.134,.12,.114,.091],.041)
    limb(body,black,[cuff,wrist],[.096,.092,.08])
    const x=s<0?-1.227:.447
    const rest=s<0?.14:.183
    const palm=[x,rest+.043,1.104]
    limb(body,skin,[wrist,palm],[.069,.081])
    ellipsoid(body,skin,palm,.118,.061,.14)
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.051
      const z=1.329-.022*(finger-1.3)**2
      const target=[x+dx*1.19,rest,z]
      limb(body,skin,[[x+dx,rest+.051,1.154],[x+dx*1.09,rest+.071,1.237],target],[.029,.025,.02])
      ellipsoid(body,skin,target,.02,.021,.021)
    }
    cord(body,skin,[[x-.085*s,rest+.04,1.04],[x-.125*s,rest+.031,1.132],[x-.134*s,rest,1.197]],.03)
    const knee=[s*.425,-.573,1.178]
    limb(body,black,[[s*.294,-.597,.04],[s*.358,-.596,.68],knee],[.273,.254,.244,.237],.022)
    ellipsoid(body,black,knee,.239,.234,.235)
    limb(body,black,[knee,[s*.445,-1.314,1.126],[s*.441,-2.198,1.253]],[.238,.21,.215,.169,.142],.031)
    ellipsoid(body,panel,[s*.443,-2.217,1.391],.18,.161,.375)
    ellipsoid(body,sole,[s*.443,-2.339,1.398],.188,.065,.377)
    cord(body,panel,[[s*.607,-2.226,1.282],[s*.62,-2.252,1.391],[s*.59,-2.24,1.572]],.012)
  }
  return {body,rear,reveal,clock,lift}
}
