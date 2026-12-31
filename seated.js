import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Horizontal sections through side.png, in pixels from crown to collar.
// Each row records height, half width, nape and face. The nose is modelled separately.
const skull=[
  [18,2,464,470],[29,71,401,549],[45,114,347,605],
  [74,162,304,645],[105,183,278,663],[137,190,260,678],
  [165,194,249,679],[194,190,245,666],[216,180,245,638],
  [248,171,247,625],[272,157,255,622],[298,145,267,614],
  [323,141,286,614],[347,138,301,621],[367,136,316,620],
  [389,133,325,636],[403,130,334,639],[422,124,342,631],
  [443,117,350,638],[462,110,353,626],[475,103,352,603],
  [484,101,351,559],[497,103,344,549],[536,113,331,537],
  [576,123,320,522],[606,128,310,514]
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
  const profile=new T.CatmullRomCurve3(skull.map(([,w,b,f])=>vec([w,b,f])))
  return surface(160,144,(a,t)=>{
    const k=t*(skull.length-1),j=Math.min(Math.floor(k),skull.length-2)
    const row=T.MathUtils.lerp(skull[j][0],skull[j+1][0],k-j)
    const {x:w,y:b,z:f}=profile.getPoint(t)
    const c=cos(a),hair=1-T.MathUtils.smoothstep(row,195,306)
    const curl=hair*sin(pi*t*1.45)*(8*sin(8*a+row*.035)+6*sin(15*a-row*.052)+4*sin(29*a+row*.077))
    const x=(w+curl)*sin(a)
    const wave=hair*sin(pi*t*1.7)*(12*sin(5*a+row*.027)+9*sin(11*a-row*.041)+5*sin(19*a-row*.063))
    const nose=exp(-((row-350)**2)/585-(x*x)/1050)
    const bridge=exp(-((row-323)**2)/820-(x*x)/346)
    const cheek=exp(-((row-343)**2)/1350-((abs(x)-70)**2)/1510)
    const z=(b+f)*.5+((f-b)*.5+curl)*c+Math.max(c,0)*(32*nose+14*bridge+12*cheek)
    const height=305-row+wave-35*(1-T.MathUtils.smoothstep(row,26,245))
    const back=T.MathUtils.smoothstep(-c,0,.66)
    const taper=1+back*(.09-.16*hair)
    return [(x*taper+hair*13)/650,height/650,(z-450)/650,row,c]
  })
}

const vertexShader=`
  uniform float lift;
  attribute vec2 fabricUV;
  varying vec2 clothUV;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    st=uv;
    clothUV=fabricUV;
    local=position;
    n=normalMatrix*normal;
    vec3 posed=position;
    posed.y+=lift*smoothstep(.2,.87,local.y);
    vec4 p=modelViewMatrix*vec4(posed,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const headShader=`
  uniform sampler2D turn,portrait,side;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    float row=st.x;
    float u=450.+650.*local.z;
    // Register the ear and temple before the cheek turns toward the nose.
    u-=41.*exp(-pow(abs(u-429.)/114.,2.))*smoothstep(205.,287.,row);
    float neck=smoothstep(471.,509.,row);
    vec2 px=mix(vec2(u,row),vec2(440.+local.z*408.,472.+(row-479.)*.55),neck);
    vec3 profile=texture2D(side,vec2(px.x,1254.-px.y)/1254.,-.25).rgb;
    // The forelock carries the sweep and binary highlights from the opening portrait.
    vec2 uv=vec2(.5+local.x,.951-(row-18.)*.00139);
    float fringe=smoothstep(.1,.72,st.y)*(1.-smoothstep(174.,223.,row));
    profile=mix(profile,texture2D(portrait,uv).rgb,fringe);
    vec3 back=texture2D(turn,vec2(.743-local.x*.52,1.-row*.00144)).rgb;
    vec3 ink=mix(profile,back,smoothstep(.38,.79,-st.y));
    float rim=max(0.,1.-abs(dot(normalize(n),normalize(view))));
    float hair=1.-smoothstep(183.,294.,row);
    gl_FragColor=vec4(ink*(.94+.12*hair)+vec3(.65,.79,.02)*pow(rim,4.)*(.18+.12*hair),1.);
  }`

// Edge particles follow the curls in 3D, including when the camera passes the ear.
function hairParticles(head){
  const geo=new T.BufferGeometry()
  for(const key of ['position','normal','uv'])geo.setAttribute(key,head.attributes[key])
  const {uv}=geo.attributes
  let count=0
  while(count<uv.count&&uv.getX(count)<295)count++
  geo.setDrawRange(0,count)
  return new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying float glow;
      void main(){
        float seed=fract(sin(float(gl_VertexID)*82.43)*431.33);
        vec4 p=modelViewMatrix*vec4(position+normal*(.002+.01*seed*seed),1.);
        float rim=1.-abs(dot(normalize(p.xyz),normalize(normalMatrix*normal)));
        glow=.8*seed*rim*rim*smoothstep(18.,55.,uv.x)*(1.-smoothstep(182.,295.,uv.x));
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(5./-p.z,1.,2.2);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        gl_FragColor=vec4(.87,1.,.035,glow*(1.-smoothstep(.21,.5,length(gl_PointCoord-.5))));
      }`
  }))
}

const clothShader=`
  uniform sampler2D shirt,side,front;
  varying vec2 clothUV;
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
      // Keep the shirt artwork fixed to the cloth across the turn.
      vec3 knit;
      if(sleeve){
        knit=texture2D(side,clothUV).rgb;
      }else{
        float back=smoothstep(-.11,.11,.18*local.y-local.z);
        vec2 px=vec2(630.+local.x*395.,612.+(.94-local.y)*405.);
        px.y=min(px.y,964.);
        vec3 chest=texture2D(front,vec2(px.x,1254.-px.y)/1254.).rgb;
        vec2 uv=vec2(.75+.157*local.x,.938-.49*st.y);
        knit=mix(chest,texture2D(shirt,uv).rgb,back);
      }
      // A single projection bridges the shoulder seam on the torso and upper arm.
      vec2 seam=vec2(375.+435.*local.z-276.*abs(local.x),595.+(.8-local.y)*536.);
      float shoulder=smoothstep(.32,.48,abs(local.x))*smoothstep(.46,.63,local.y);
      shoulder*=smoothstep(548.,591.,seam.y)*(1.-smoothstep(318.,391.,seam.x));
      knit=mix(knit,texture2D(side,vec2(seam.x,1254.-seam.y)/1254.).rgb,shoulder);
      float sheen=rim*rim*(.3+.7*key);
      shade=knit*(.63+.52*key)+vec3(.018,.019,.013)*key;
      shade+=lime*(.1*dots+.18*sheen+.9*binary(st))*(1.-rim*rim*rim);
      shade+=lime*pow(rim,4.)*(.036+.18*dots);
      if(!sleeve){
        float collar=1.-smoothstep(.048,.054,st.y);
        shade=mix(shade,vec3(.018+.026*key)+lime*.07*sheen,collar);
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec2 grainUV=.5+.5*sin(local.xz*vec2(55.,64.)+local.y*40.);
      vec3 skin=texture2D(side,(vec2(901.,269.)+grainUV*vec2(22.,19.))/1254.).rgb;
      shade=mix(pigment,skin,.55)*(.4+.74*key*key);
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

// Outside and inside seams in side.png from the shoulder to the cuff.
const outer=new T.SplineCurve([[236,561],[171,604],[126,667],[115,742],[122,829],
  [147,927],[204,1060],[269,1112],[350,1123],[419,1122],[473,1116]].map(p=>new T.Vector2(...p)))
const inner=new T.SplineCurve([[330,574],[333,631],[344,699],[339,780],[327,847],
  [313,899],[314,956],[347,988],[395,1005],[448,1012],[502,1015]].map(p=>new T.Vector2(...p)))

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
  if(m.uniforms.sleeve.value){
    const uv=geo.attributes.uv,coords=new T.BufferAttribute(new Float32Array(2*uv.count),2)
    for(let i=0;i<uv.count;i++){
      const t=uv.getY(i),angle=uv.getX(i)*2*pi
      const px=outer.getPoint(t).lerp(inner.getPoint(t),.5+.5*cos(angle))
      coords.setXY(i,px.x/1254,1-px.y/1254)
    }
    geo.setAttribute('fabricUV',coords)
  }
  return mesh(parent,geo,m)
}

export function seatedBody(turn,shirt,side,portrait,front){
  const body=new T.Group(),rear=new T.Group()
  body.add(rear)
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  const head=headSurface()
  rear.add(hairParticles(head))
  mesh(rear,head,new T.ShaderMaterial({
    vertexShader,fragmentShader:headShader,uniforms:{turn:{value:turn},side:{value:side},portrait:{value:portrait},lift}
  }))
  function material(rgb,sleeve=false,hands=false){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},side:{value:side},front:{value:front},pigment:{value:vec(rgb)},
        sleeve:{value:sleeve},hands:{value:hands},time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],true),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.72,.426,.17],false,true),sole=material([.34,.39,.42])
  const metal=new T.MeshBasicMaterial({color:0xa78e35})
  for(const s of [-1,1]){
    cord(rear,metal,[[s*.128,.018,.198],[s*.198,.018,.111],[s*.224,.021,.03],[s*.22,.015,-.046],[s*.207,-.017,-.078]],.0026)
  }
  const torso=new T.CatmullRomCurve3([
    [.145,.99,.144],[.208,.96,.19],[.427,.884,.251],[.564,.807,.29],
    [.625,.66,.316],[.615,.422,.326],[.578,.132,.35],
    [.582,-.203,.35],[.56,-.476,.359],[.55,-.642,.332]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.007*sin(13*a+4*t)+.005*sin(25*t+3*sin(4*a))+.007*sin(17*a-10*t)
    const creases=.014*sin(38*t+4*sides+2*sin(5*a))*T.MathUtils.smoothstep(t,.18,.57)
    const bulge=(folds*(.4+sides)+creases)*T.MathUtils.smoothstep(t,.08,.32)
    const collar=.105*exp(-t*10)*(.5+.5*cos(a))**2
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.18*y,.5+a/(2*pi),t]
  })
  mesh(body,chest,fabric).rotation.y=-.07
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const elbow=[s*.754,.073,.24+.028*s]
    const wrist=[s*.33,.127,.925]
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.124
    const cuff=vec(wrist).lerp(mid,.26).toArray()
    limb(body,sleeve,[[s*.374,.742,.104+.036*s],[s*.532,.699,.119+.042*s],[s*.644,.506,.145+.039*s],
      [s*.713,.28,.17+.032*s],elbow,mid.toArray(),cuff],
      [.06,.155,.195,.173,.155,.152,.151,.146,.133,.126,.103],.041)
    limb(body,black,[cuff,wrist],[.096,.092,.08])
    const hand=new T.Group()
    hand.position.set(...wrist)
    body.add(hand)
    const x=-s*.077
    limb(hand,skin,[[0,0,0],[-s*.048,.03,.103],[x,.057,.19],[x,.064,.251]],
      [.087,.091,.111,.119,.1,.049],0,.52)
    if(s>0){
      limb(hand,black,[[.001,0,-.003],[-.024,.017,.061]],[.096,.103])
      ellipsoid(hand,metal,[-.012,.09,.035],.062,.019,.062)
      ellipsoid(hand,black,[-.012,.098,.035],.056,.014,.056)
    }
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.055*s
      const digit=new T.Group()
      digit.position.set(x+dx,.06,.196)
      hand.add(digit)
      fingers[2*finger+Number(s>0)]=digit
      const reach=.216-.013*(finger-1.25)**2
      const tip=[dx*.22,-.034,reach]
      limb(digit,skin,[[0,0,0],[0,.019,.055],[dx*.1,.027,reach*.62],[dx*.19,.003,reach*.88],tip],
        [.031,.032,.029,.025,.023,.02])
      ellipsoid(digit,skin,tip,.02,.02,.02)
    }
    const thumb=[x-.137*s,.017,.276]
    cord(hand,skin,[[x-.05*s,.035,.115],[x-.107*s,.03,.194],thumb],.03)
    ellipsoid(hand,skin,thumb,.03,.03,.03)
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
