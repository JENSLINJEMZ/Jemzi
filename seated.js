import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Right-hand silhouette of side.png, from crown to collar.
// Each row records the image row, half width, back edge and front edge in pixels.
const skull=[
  [55,1,475,477],[65,58,389,543],[84,100,329,593],
  [114,146,285,640],[154,177,254,660],[192,193,236,654],
  [224,191,231,625],[259,180,237,634],[282,162,244,640],
  [315,151,257,627],[346,149,274,628],[372,147,291,650],
  [390,141,299,647],[407,137,306,648],[428,134,313,644],
  [448,125,320,637],[471,116,332,640],[490,106,341,634],
  [505,99,338,607],[516,100,336,562],[546,104,332,550],
  [591,110,327,536],[651,116,322,529]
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
    const c=cos(a),hair=1-T.MathUtils.smoothstep(row,213,316)
    const curl=hair*sin(pi*t*1.55)*(5*sin(8*a+row*.035)+4*sin(15*a-row*.052)+2*sin(29*a+row*.077))
    const u=(b+f)*.5+((f-b)*.5+curl)*c
    const nose=exp(-((row-361)**2)/635-((u-619)**2)/660)
    const cheek=exp(-((row-371)**2)/1800-((u-490)**2)/3600)
    const ear=exp(-((row-364)**2)/2250-((u-370)**2)/1540)
    const x=(w+curl+12*cheek+17*ear+24*nose)*sin(a)
    const wave=hair*sin(pi*t*1.75)*(7*sin(5*a+row*.027)+4*sin(11*a-row*.041))
    // Register the level eye line to the camera above the right shoulder.
    const rise=-.15*x*T.MathUtils.smoothstep(row,105,240)*(1-T.MathUtils.smoothstep(row,435,548))
    return [x/650,(316-row+wave+rise)/650,(u-450)/650,row,c]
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
  uniform sampler2D turn,side;
  varying vec2 st;
  varying vec3 local;
  void main(){
    // Keep the near side in the exact pixel coordinates of the chosen photograph.
    float row=st.x;
    float u=450.+650.*local.z;
    float neck=smoothstep(508.,551.,row);
    vec2 px=mix(vec2(u,row),vec2(437.+local.z*335.,509.+(row-508.)*.54),neck);
    vec3 profile=texture2D(side,vec2(px.x,1254.-px.y)/1254.,-.47).rgb;
    float v=mix(.96-(row-55.)*.00149,.24-(row-514.)*.001,smoothstep(480.,552.,row));
    vec3 back=texture2D(turn,vec2(.743-local.x*.52,v)).rgb;
    float hair=1.-smoothstep(236.,345.,row);
    back=mix(back,vec3(dot(back,vec3(.32,.6,.08)))*.74,hair);
    back=mix(back,profile,smoothstep(420.,508.,row));
    gl_FragColor=vec4(mix(profile,back,smoothstep(.58,.94,-st.y)),1.);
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
        glow=.25*seed*rim*rim*smoothstep(55.,85.,uv.x)*(1.-smoothstep(182.,295.,uv.x));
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
  uniform sampler2D shirt,side;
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
        float around=abs(st.x-.5);
        float back=smoothstep(.212,.32,around);
        vec2 px=vec2(638.-870.*around,1015.-525.*abs(st.y-.63));
        vec3 chest=texture2D(side,vec2(px.x,1254.-px.y)/1254.,-.28).rgb;
        vec2 uv=vec2(.75+sign(local.x)*.424*(.5-around),.933-.82*st.y);
        knit=mix(chest,texture2D(shirt,uv).rgb,back);
      }
      float sheen=rim*rim*(.3+.7*key);
      shade=knit*(.84+.29*key)+lime*(.068*sheen+.49*binary(st));
      if(!sleeve){
        float collar=1.-smoothstep(.047,.053,st.y);
        shade=mix(shade,vec3(.018+.026*key)+lime*.07*sheen,collar);
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec3 skin=texture2D(side,(vec2(758.,133.)+local.xz*115.)/1254.).rgb;
      shade=mix(pigment,skin,.86)*(.405+.54*key*key);
      shade+=vec3(.06,.04,.025)*pow(key,6.)+lime*.04*rim*rim;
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
const outer=new T.SplineCurve([[182,635],[130,707],[109,796],[117,875],[125,948],
  [133,1044],[159,1152],[222,1210],[336,1213],[456,1207],[558,1201]].map(p=>new T.Vector2(...p)))
const inner=new T.SplineCurve([[291,647],[340,704],[335,788],[315,863],[313,943],
  [318,1000],[325,1048],[367,1063],[433,1085],[503,1086],[559,1089]].map(p=>new T.Vector2(...p)))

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
    // Anchor the stripe to the outer elbow even when the tube frame rotates.
    const {position}=geo.attributes
    const coords=new T.BufferAttribute(new Float32Array(2*position.count),2)
    const {widthSegments,heightSegments}=geo.parameters
    const delta=new T.Vector3(),px=new T.Vector2()
    for(let j=0;j<=heightSegments;j++){
      const t=j/heightSegments,centre=spline.getPointAt(t)
      const {y,z}=frames.tangents[j],length=Math.hypot(y,z)
      const outside=outer.getPoint(t),inside=inner.getPoint(t)
      for(let k=0;k<=widthSegments;k++){
        const i=j*(widthSegments+1)+k
        delta.fromBufferAttribute(position,i).sub(centre).normalize()
        const across=(z*delta.y-y*delta.z)/length
        px.lerpVectors(outside,inside,.5+.49*across)
        coords.setXY(i,px.x/1254,1-px.y/1254)
      }
    }
    geo.setAttribute('fabricUV',coords)
  }
  return mesh(parent,geo,m)
}

export function seatedBody(turn,shirt,side){
  const body=new T.Group(),rear=new T.Group()
  body.add(rear)
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  const head=headSurface()
  rear.add(hairParticles(head))
  mesh(rear,head,new T.ShaderMaterial({
    vertexShader,fragmentShader:headShader,uniforms:{turn:{value:turn},side:{value:side},lift}
  }))
  // The far lens extends past the photographed cheek at the side of the desk.
  const lens=surface(14,22,(a,t)=>{
    const edge=Math.sqrt(Math.max(0,1-(2*t-1)**4))
    const u=647.+29.*edge*(a/pi),v=277.+80.*t
    return [.05+.003*(u-647),(310-v)/650,(u-450)/650,u/1254,1-v/1254]
  })
  mesh(rear,lens,new T.MeshBasicMaterial({map:side,color:0x777777,side:T.DoubleSide}))
  function material(rgb,sleeve=false,hands=false){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},side:{value:side},pigment:{value:vec(rgb)},
        sleeve:{value:sleeve},hands:{value:hands},time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],true),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.72,.426,.17],false,true),sole=material([.34,.39,.42])
  const metal=new T.MeshBasicMaterial({color:0xa78e35})
  const torso=new T.CatmullRomCurve3([
    [.152,.971,.155],[.208,.948,.198],[.427,.878,.262],[.564,.814,.291],
    [.603,.66,.304],[.601,.422,.316],[.578,.132,.32],
    [.556,-.203,.31],[.55,-.476,.326],[.55,-.642,.332]
  ].map(vec))
  const chest=surface(116,96,(a,t)=>{
    const {x:w,y,z:d}=torso.getPointAt(t)
    const sides=sin(a)**2
    const folds=.007*sin(13*a+4*t)+.005*sin(25*t+3*sin(4*a))+.007*sin(17*a-10*t)
    const creases=.014*sin(38*t+4*sides+2*sin(5*a))*T.MathUtils.smoothstep(t,.18,.57)
    const bulge=(folds*(.4+sides)+creases)*T.MathUtils.smoothstep(t,.08,.32)
    const collar=.097*exp(-t*10)*(.5+.5*cos(a))**2
    const twist=.105*T.MathUtils.smoothstep(t,0,.3)*(1-T.MathUtils.smoothstep(t,.44,.9))
    return [(w+bulge)*sin(a),y-collar,(d+bulge)*cos(a)+.08*y+twist*sin(a),.5+a/(2*pi),t]
  })
  mesh(body,chest,fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const elbow=[s*.719,.082,.06+.089*s]
    const wrist=[s*.33,.127,.925]
    const mid=vec(elbow).lerp(vec(wrist),.5)
    mid.y=.124
    const cuff=vec(wrist).lerp(mid,.26).toArray()
    limb(body,sleeve,[[s*.374,.733,.047+.075*s],[s*.532,.698,.016+.1*s],[s*.644,.506,.019+.107*s],
      [s*.685,.28,.024+.099*s],elbow,mid.toArray(),cuff],
      [.06,.158,.185,.166,.152,.149,.146,.14,.13,.119,.103],.026)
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
