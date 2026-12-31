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
  [731,165,338,694],[756,166,364,704],[802,176,376,731],[898,236,357,749]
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
    const ear=.012*exp(-((h-.5)**2)/.0035-(c*c)/.026)
    const x=(w+curl+ear)*sin(a)
    const nose=exp(-((h-.52)**2)/.0018-((x/.055)**2))
    const bridge=exp(-((h-.48)**2)/.0022-((x/.027)**2))
    const cheeks=exp(-((h-.52)**2)/.003-(((abs(x)-.109)/.057)**2))
    const socket=exp(-((h-.45)**2)/.00075-(((abs(x)-.1)/.054)**2))
    const z=.55-(f+b)*.5+(b-f)*.5*c+curl*c+Math.max(c,0)*(.064*nose+.016*bridge+.023*cheeks-.012*socket)
    // Carry the hairline, jaw and nape down to the collar on one surface.
    const wave=hair*(.013*sin(a*5+23*h)+.016*sin(a-8*h))*sin(t*pi)
    return [x+.024*hair,.5-h+wave,z,h,c]
  })
}

const vertexShader=`
  uniform float lift;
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
    gl_Position=projectionMatrix*p;
  }`
const headShader=`
  uniform sampler2D turn,side;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    float y=st.x;
    float taper=mix(y*.973,.65+.54*(y-.61),smoothstep(.51,.7,y));
    // Project the 1254px three-quarter portrait onto the skull in head space.
    // The ear, eye and chin sit at (390,335), (578,298) and (605,475).
    float hair=1.-smoothstep(.29,.42,y);
    float u=474.-26.*hair+dot(local.xz,vec2(.643,.766))*(685.+25.*hair);
    float v=21.+690.*(y-.049);
    // Keep the hidden cheek and neck inside the lit skin, away from the black background.
    float edge=649.+44.*hair-14.*smoothstep(.55,.68,y);
    u-=.64*max(0.,u-edge+10.);
    float neck=smoothstep(.697,.739,y);
    u=mix(u,437.+local.x*370.+local.z*240.,neck);
    v=mix(v,477.+(y-.72)*253.,neck);
    vec3 profile=texture2D(side,vec2(u,1254.-v)/1254.).rgb;
    vec3 back=texture2D(turn,vec2(.743-local.x*.511,1.-taper)).rgb;
    float blend=smoothstep(.24,.75,-st.y);
    vec3 ink=mix(profile*(1.-.21*neck),back*1.17,blend);
    ink*=1.-.28*exp(-pow(abs(y-.724)*31.,2.))*max(st.y,0.);
    float rim=max(0.,1.-abs(dot(normalize(n),normalize(view))));
    gl_FragColor=vec4(ink+vec3(.51,.72,.035)*pow(rim,3.)*(.15+.45*hair),1.);
  }`

const clothShader=`
  uniform sampler2D shirt,side;
  uniform float time;
  uniform bool sleeve,hands;
  uniform vec3 pigment;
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
    vec2 grid=st*(sleeve?vec2(53.,86.):vec2(162.,98.));
    vec2 grain=fract(sin(dot(floor(grid),vec2(19.13,31.17))+vec2(0.,2.3))*5174.);
    float d=length(fract(grid)-.5+(grain-.5)*.58);
    float pixel=length(fwidth(grid));
    float aa=clamp(pixel*.24,.04,.28);
    float dots=(1.-smoothstep(.22-aa,.22+aa,d))*(.47+.53*grain.x);
    dots=mix(dots,.115,smoothstep(.68,1.4,pixel));
    vec3 shade=pigment*(.14+.69*key*key+.98*dots);
    if(pigment.r<0.){
      // Project the knit across chest and sleeves at the same stitch size.
      vec2 repeatUV=abs(fract(st*(sleeve?vec2(1.1,1.6):vec2(3.6,1.9)))*2.-1.);
      vec3 knit=texture2D(side,(vec2(397.,347.)+repeatUV*vec2(267.,272.))/1254.).rgb;
      if(!sleeve){
        float panel=smoothstep(-.12,.12,.124*local.y-local.z);
        float neckline=(1.-panel)*(1.-smoothstep(.32,.68,abs(local.x)));
        vec2 uv=vec2(.25+.156*local.x,.971-.51*(1.-local.y)-.11*neckline*smoothstep(.14,.72,local.y));
        knit=mix(knit,texture2D(shirt,uv+vec2(.5,0.)).rgb,panel);
      }
      // Opaque charcoal under the emissive weave, with soft grazing light on the folds.
      float diffuse=key*key*key;
      float sheen=rim*rim*(.3+.7*key);
      vec3 cotton=vec3(.001)+vec3(.004,.004,.002)*diffuse;
      cotton+=vec3(.032,.042,.003)*sheen;
      shade=linearToOutputTexel(vec4(cotton,1.)).rgb;
      shade+=knit*(.22+.49*key)+lime*(.24*dots+binary(st))*(1.-rim*rim);
      if(sleeve){
        // Arm coordinates stay fixed to the seam as the camera passes the elbow.
        float across=local.x<0.?st.x:1.-st.x;
        float stripe=(1.-smoothstep(.008,.012,abs(st.y-.334)))*(1.-smoothstep(.09,.1,abs(across-.75)));
        float seam=.75+.069*(smoothstep(.37,.46,st.y)-smoothstep(.55,.64,st.y));
        float piping=1.-smoothstep(.005,.012,abs(across-seam));
        piping*=smoothstep(.356,.38,st.y)*(1.-smoothstep(.91,.97,st.y));
        shade+=lime*(stripe+piping)*(.46+.27*key);
      }else{
        shade*=.15+.85*smoothstep(.028,.035,st.y);
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec2 grainUV=.5+.5*sin(local.xz*vec2(55.,64.)+local.y*40.);
      vec3 skin=texture2D(side,(vec2(901.,269.)+grainUV*vec2(22.,19.))/1254.).rgb;
      shade=mix(pigment,skin,.38)*(.17+.88*key*key);
      shade+=vec3(.12,.08,.025)*pow(key,6.)+lime*.09*rim*rim;
    }else{
      shade+=lime*(.045*dots+.09*key*dots+rim*rim*(.032+.42*dots));
    }
    gl_FragColor=vec4(shade,1.);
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
function limb(parent,m,path,radii,folds=0,thickness=1){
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
    const p=spline.getPointAt(t)
    const axis=p.y
    p.addScaledVector(frames.normals[k],r*cos(a)).addScaledVector(frames.binormals[k],-r*sin(a))
    p.y=axis+(p.y-axis)*thickness
    return [p.x,p.y,p.z]
  })
  return mesh(parent,geo,m)
}

export function seatedBody(turn,shirt,side){
  const body=new T.Group(),rear=new T.Group()
  body.add(rear)
  rear.scale.setScalar(1.045)
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  mesh(rear,headSurface(),new T.ShaderMaterial({
    vertexShader,fragmentShader:headShader,uniforms:{turn:{value:turn},side:{value:side},lift}
  }))
  function material(rgb,sleeve=false,hands=false){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},side:{value:side},pigment:{value:vec(rgb)},
        sleeve:{value:sleeve},hands:{value:hands},time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],true),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.72,.426,.17],false,true),sole=material([.34,.39,.42])
  const metal=new T.MeshBasicMaterial({color:0xa78e35})
  for(const sign of [-1,1]){
    const x=sign*.228
    cord(rear,metal,[[sign*.175,.062,.25],[x,.061,.099],[x,.06,.035],[x,.05,-.022],[x,.015,-.043]],.0025)
  }
  // The outer lens projects beyond the silhouette at the three-quarter angle.
  const rim=[[.027,.061,.31],[.052,.083,.307],[.17,.075,.27],[.18,.04,.267],
    [.152,-.013,.276],[.06,-.022,.304],[.026,.01,.311],[.027,.061,.31]]
  cord(rear,metal,rim,.003)
  cord(rear,metal,[[-.026,.057,.309],[0,.061,.313],rim[0]],.003)
  const lens=new T.ShapeGeometry(new T.Shape(rim.map(([x,y])=>new T.Vector2(x,y))))
  const {position,uv}=lens.attributes
  for(let i=0;i<position.count;i++){
    uv.setXY(i,(640+position.getX(i)*284)/1254,(929+position.getY(i)*590)/1254)
  }
  mesh(rear,lens,new T.MeshBasicMaterial({map:side,color:0x707040,side:T.DoubleSide}),[0,0,.318]).rotation.y=.27
  const torso=new T.CatmullRomCurve3([
    [.185,.987,.192],[.364,.904,.243],[.571,.79,.276],[.659,.62,.319],
    [.653,.405,.326],[.615,.119,.32],[.593,-.216,.325],[.582,-.546,.334],[.55,-.642,.321]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.009*sin(15*a+3*t)+.006*sin(30*t+3*sin(4*a))+.009*sin(18*a-9*t)
    const creases=.012*sin(36*t+4*sides+2*sin(5*a))*T.MathUtils.smoothstep(t,.24,.68)
    const bulge=(folds*(.4+sides)+creases)*T.MathUtils.smoothstep(t,0,.16)
    const collar=.1*exp(-t*17)*Math.max(0,cos(a))
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.124*y,.5+a/(2*pi),t]
  })
  // The right shoulder sits slightly farther back, with both wrists on the home row.
  mesh(body,chest,fabric).rotation.y=-.21
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const elbow=[s*.804,.094,.305+.045*s]
    const wrist=[s*.472,.17,.925]
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.14
    const cuff=vec(wrist).lerp(mid,.26).toArray()
    limb(body,sleeve,[[s*.412,.747,.07+.09*s],[s*.572,.674,.09+.12*s],[s*.67,.492,.12+.1*s],
      [s*.749,.302,.163+.08*s],elbow,mid.toArray(),cuff],
      [.1,.171,.181,.169,.151,.141,.138,.134,.126,.119,.099],.041)
    limb(body,black,[cuff,wrist],[.096,.092,.08])
    const x=s*.395
    limb(body,skin,[wrist,[s*.424,.2,1.028],[x,.227,1.115],[x,.234,1.176]],
      [.087,.091,.111,.119,.1,.049],0,.52)
    if(s>0){
      limb(body,black,[[.473,.17,.922],[.448,.187,.986]],[.096,.103])
      ellipsoid(body,metal,[.46,.26,.96],.062,.019,.062)
      ellipsoid(body,black,[.46,.268,.96],.056,.014,.056)
    }
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.055*s
      const digit=new T.Group()
      digit.position.set(x+dx,.23,1.121)
      body.add(digit)
      fingers[2*finger+Number(s>0)]=digit
      const reach=.216-.013*(finger-1.25)**2
      const tip=[dx*.22,-.034,reach]
      limb(digit,skin,[[0,0,0],[0,.019,.055],[dx*.1,.027,reach*.62],[dx*.19,.003,reach*.88],tip],
        [.031,.032,.029,.025,.023,.02])
      ellipsoid(digit,skin,tip,.02,.02,.02)
    }
    const thumb=[x-.137*s,.187,1.201]
    cord(body,skin,[[x-.05*s,.205,1.04],[x-.107*s,.2,1.119],thumb],.03)
    ellipsoid(body,skin,thumb,.03,.03,.03)
    const knee=[s*.425,-.573,1.178]
    limb(body,black,[[s*.294,-.597,.04],[s*.358,-.596,.68],knee],[.273,.254,.244,.237],.022)
    ellipsoid(body,black,knee,.239,.234,.235)
    limb(body,black,[knee,[s*.445,-1.314,1.126],[s*.441,-2.198,1.253]],[.238,.21,.215,.169,.142],.031)
    ellipsoid(body,panel,[s*.443,-2.217,1.391],.18,.161,.375)
    ellipsoid(body,sole,[s*.443,-2.339,1.398],.188,.065,.377)
    cord(body,panel,[[s*.607,-2.226,1.282],[s*.62,-2.252,1.391],[s*.59,-2.24,1.572]],.012)
  }
  return {body,rear,clock,lift,fingers}
}
