import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Cross sections of the raised hood in side.png: row, half width, nape and brim.
const hoodRows=[
  [54,0,402,402],[63,58,382,449],[90,103,351,501],
  [140,149,317,569],[192,181,288,642],[220,192,277,690],
  [244,199,270,715],[269,204,265,718],[319,207,266,698],
  [363,205,273,675],[410,198,275,651],[448,190,284,628],
  [473,185,271,612],[496,181,283,597],[519,183,273,580],
  [549,185,269,558],[580,178,278,537],[609,168,298,524],
  [654,140,322,499]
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

function hoodSurface(){
  const profile=new T.CatmullRomCurve3(hoodRows.map(([,w,b,f])=>vec([w,b,f])))
  const fabric=[]
  const geo=surface(160,126,(a,t)=>{
    const k=t*(hoodRows.length-1),j=Math.min(Math.floor(k),hoodRows.length-2)
    const row=T.MathUtils.lerp(hoodRows[j][0],hoodRows[j+1][0],k-j)
    const {x:w,y:b,z:f}=profile.getPoint(t)
    const c=cos(a),u=b+(f-b)*(.5+.5*c)
    // Turn the fabric back at the hem and recess the opaque lining behind it.
    const h=(row-412)/182
    const lip=f-175*Math.sqrt(Math.max(0,1-h*h))*(1-.32*h)
    const inset=T.MathUtils.smoothstep(u-lip,0,68)
    const seam=6*exp(-(((u-lip+9)/9)**2))*T.MathUtils.smoothstep(1-abs(h),0,.12)
    const gather=T.MathUtils.smoothstep(row,370,522)
    const folds=(2+8*gather)*sin(.082*row+3*c+sin(4*a))+.016*w*sin(7*a+.03*row)
    const drape=(seam+folds)*sin(pi*t)
    const x=(w+drape-52*inset)*sin(a)
    const fall=22*gather*(c+.45*sin(a)**2)
    const z=u+c*drape-24*inset
    fabric.push(u/1254,1-row/1254)
    return [x/650,(316-row-fall)/650,(z-450)/650,.5+a/(2*pi),(row-54)/600]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,2))
  return geo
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
const clothShader=`
  uniform sampler2D shirt,side;
  varying vec2 clothUV;
  uniform float time;
  uniform bool sleeve,hands,hood;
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
    vec2 grid=st*(hood?vec2(124.,70.):sleeve?vec2(53.,86.):vec2(162.,98.));
    vec2 grain=fract(sin(dot(floor(grid),vec2(19.13,31.17))+vec2(0.,2.3))*5174.);
    float d=length(fract(grid)-.5+(grain-.5)*(hood?.11:.58));
    float pixel=length(fwidth(grid));
    float aa=clamp(pixel*.24,.04,.28);
    float dots=(1.-smoothstep(.22-aa,.22+aa,d))*(.47+.53*grain.x);
    dots=mix(dots,.115,smoothstep(.68,1.4,pixel));
    vec3 shade=pigment*(.14+.69*key*key+.98*dots);
    if(hood){
      // Continue the dots around the nape in cylindrical coordinates to avoid streaks.
      float around=abs(st.x-.5);
      vec3 weave=texture2D(side,clothUV,-.52).rgb*(.92+.39*key);
      float fade=1.-smoothstep(.51,.92,st.y);
      float lane=.59+.36*sin(floor(grid.x)*71.25);
      vec3 back=vec3(.019+.071*key*key)+lime*dots*lane*(.28+.74*key)*fade;
      shade=mix(weave,back,smoothstep(.32,.40,around));
      shade+=lime*smoothstep(.22,.31,around)*(.96*binary(st)+(.12+.38*rim+.95*dots)*rim*rim);
    }else if(pigment.r<0.){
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
      shade=knit*(.84+.29*key)+lime*((.09+.23*dots)*sheen+.49*binary(st));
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
        const across=2/pi*Math.asin(T.MathUtils.clamp((z*delta.y-y*delta.z)/length,-1,1))
        px.lerpVectors(outside,inside,.5+.49*across)
        coords.setXY(i,px.x/1254,1-px.y/1254)
      }
    }
    geo.setAttribute('fabricUV',coords)
  }
  return mesh(parent,geo,m)
}

export function seatedBody(shirt,side){
  const body=new T.Group()
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  function material(rgb,part){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},side:{value:side},pigment:{value:vec(rgb)},
        sleeve:{value:part==='sleeve'},hands:{value:part==='hands'},hood:{value:part==='hood'},
        time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const hood=mesh(body,hoodSurface(),material([-1,0,0],'hood'))
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],'sleeve'),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const skin=material([.72,.426,.17],'hands'),sole=material([.34,.39,.42])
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
  return {body,hood,clock,lift,fingers}
}
