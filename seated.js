import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Cross sections of the raised hood in side.png: row, half width, nape and brim.
const hoodRows=[
  [54,0,434,434],[63,72,374,498],[90,123,335,548],
  [140,166,302,608],[192,191,282,657],[220,196,275,690],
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
    // Signed distance from the aperture keeps the lit binding on both sides of the rim.
    const edge=(Math.hypot((f-u)/(175*(1-.32*h)),h)-1)*.27
    const seam=9*exp(-(((edge-.017)/.014)**2))
    const gather=T.MathUtils.smoothstep(row,370,522)
    const folds=(2+8*gather)*sin(.082*row+3*c+sin(4*a))+.016*w*sin(7*a+.03*row)
    const skirt=T.MathUtils.smoothstep(row,482,584)*(1-T.MathUtils.smoothstep(row,584,654))
    const drape=(seam+folds)*sin(pi*t)+skirt*(17+10*sin(.106*row+4*c+sin(a)))
    const x=(w+drape+57*skirt-59*inset)*sin(a)
    const fall=18*gather*(c+.48*sin(a)**2)+skirt*(33-31*c)
    const z=u+c*drape-24*inset-22*gather
    const crown=1-T.MathUtils.smoothstep(row,85,219)
    fabric.push((u-crown*(23+32*c))/1254,1-row/1254,edge)
    return [x/650,(316-row-fall)/650,(z-450)/650,.5+a/(2*pi),(row-54)/600]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,3))
  return geo
}

// Keep the glow behind the opaque hood so it can spill past the silhouette only.
function hoodGlow(){
  const pixels=new Uint8Array(64*64*4).fill(255)
  for(let i=0;i<64*64;i++){
    const radius=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
    pixels[4*i+3]=78*(1-T.MathUtils.smoothstep(radius,.21,1))**2
  }
  const map=new T.DataTexture(pixels,64,64)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const glow=new T.Sprite(new T.SpriteMaterial({
    map,color:0xbcff09,depthWrite:false,blending:T.AdditiveBlending
  }))
  glow.scale.set(1.26,1.42,1)
  return glow
}

const vertexShader=`
  uniform float lift;
  attribute vec3 fabricUV;
  varying vec2 clothUV;
  varying float edge;
  varying vec2 st;
  varying vec3 local,n,view;
  void main(){
    st=uv;
    clothUV=fabricUV.xy;
    edge=fabricUV.z;
    local=position;
    n=normalMatrix*normal;
    vec3 posed=position;
    posed.yz+=vec2(1.,.5)*lift*smoothstep(.2,.87,local.y);
    vec4 p=modelViewMatrix*vec4(posed,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const clothShader=`
  uniform sampler2D shirt,side,mark;
  varying vec2 clothUV;
  varying float edge;
  uniform float time;
  uniform bool sleeve,hands,hood;
  uniform float glove;
  uniform vec3 pigment;
  varying vec2 st;
  varying vec3 local,n,view;
  float piping(float distanceToSeam,float width){
    float d=abs(distanceToSeam);
    float aa=max(.0004,.6*fwidth(distanceToSeam));
    return 1.-smoothstep(width-aa,width+aa,d)+.54*exp(-d*58.)+.17*exp(-d*18.);
  }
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
    vec3 lime=vec3(.76,1.,.035);
    float pulse=.92+.08*sin(time*1.9);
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
      float fade=1.-smoothstep(.52,.94,st.y);
      float lane=.59+.36*sin(floor(grid.x)*71.25);
      vec3 back=vec3(.019+.071*key*key)+lime*dots*lane*(.28+.74*key)*fade;
      shade=mix(weave,back,smoothstep(.32,.40,around));
      float lanes=smoothstep(.22,.31,around);
      float rain=exp(-10.*abs(st.y-fract(time*.14+floor(grid.x)*.717)));
      shade+=lime*lanes*(1.65*binary(st)+(.33+.65*rim+1.2*dots)*rim*rim*(.2+.8*fade)+dots*(.12+.72*rain)*fade);
      shade*=smoothstep(-.03,.008,edge);
      shade+=vec3(.77,1.,.12)*pulse*piping(edge-.013,.0045);
    }else if(pigment.r<0.){
      // Keep the shirt artwork fixed to the cloth across the turn.
      vec3 knit;
      if(sleeve){
        knit=texture2D(side,clothUV,-.23).rgb;
      }else{
        float around=abs(fract(st.x)-.5);
        float back=smoothstep(.212,.32,around);
        vec2 px=vec2(638.-870.*around,1015.-525.*abs(st.y-.63));
        vec3 chest=texture2D(side,vec2(px.x,1254.-px.y)/1254.,-.28).rgb;
        vec2 uv=vec2(.75+sign(local.x)*.424*(.5-around),.933-.82*st.y);
        knit=mix(chest,texture2D(shirt,uv).rgb,back);
      }
      float yoke=smoothstep(.48,.89,local.y);
      float light=.31+.81*key*key;
      float nap=.019+.041*key*key+.023*rim*rim;
      float ink=max(0.,knit.g-knit.b);
      float dye=sleeve?1.:.91-.41*yoke;
      shade=vec3(nap)+knit.bbb*(.43+.45*key)+lime*ink*dye*(.55+.52*light);
      shade+=lime*(.96*binary(st)+.29*rim*rim+.36*dots*yoke);
      shade*=1.-.57*yoke*(1.-smoothstep(.19,.47,abs(local.x)));
      if(sleeve){
        vec3 spill=texture2D(side,clothUV,2.8).rgb;
        shade+=lime*pulse*(.81*smoothstep(.42,.84,ink)+.75*max(0.,spill.g-spill.b-.045));
        shade*=.57+.43*smoothstep(.0,.018,st.y);
        shade+=vec3(.047)*exp(-pow(abs(st.y-.022)*190.,2.));
        if(st.y>1.){
          float rib=.5+.5*cos(st.x*6.283185*40.);
          shade=vec3(.023+.07*light*(.39+.61*rib))+.46*knit;
        }
        shade+=lime*pulse*.62*piping((st.y-.976)*1.65,.004);
      }else{
        float seam=local.y-.91+.45*abs(local.x);
        shade+=lime*.68*piping(seam,.004)*smoothstep(.20,.38,abs(local.x));
        if(local.z<0.){
          vec2 uv=vec2(-local.x,local.y-.67)/vec2(.227,.14)+.5;
          if(max(abs(uv.x-.5),abs(uv.y-.5))<.5)
            shade+=lime*pulse*(1.1*texture2D(mark,uv).a+.39*texture2D(mark,uv,2.).a);
        }
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec3 skin=texture2D(side,(vec2(758.,133.)+local.xz*115.)/1254.).rgb;
      shade=mix(pigment,skin,.86)*(.28+.62*key*key);
      shade+=vec3(.083,.05,.028)*pow(key,6.)+lime*(.045+.10*rim)*rim;
      if(glove>0.&&st.y<glove){
        float binding=1.-smoothstep(.0,.083,glove-st.y);
        shade=vec3(.88,.93,1.)*(.017+.082*key*key+.027*dots+.064*rim*rim+.038*binding);
        if(glove>1.)shade+=lime*pulse*.53*piping(local.z-.064-.25*abs(local.x),.0022);
      }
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
  [318,1000],[340,1042],[371,1051],[433,1064],[503,1065],[559,1066]].map(p=>new T.Vector2(...p)))

// Each panel uses half a sleeve ring between the shoulder and armpit.
const seamSteps=32
function armhole(s,a){
  const c=cos(a)
  return [s*(.493+.044*c),.54+.246*c,.145+.043*s+.059*c,.203*sin(a)]
}

function torsoPanel(face){
  return surface(80,3*seamSteps,(a,t)=>{
    const u=face*a/pi,h=pi*Math.min(1,3*t),waist=Math.max(0,1.5*t-.5)
    const [x,y,z,opening]=armhole(u,h)
    const centre=Math.sqrt(Math.max(0,1-u*u))
    const slope=(1+cos(h))*.5
    const depth=.304*sin(Math.min(h,pi*.5))-.012*sin(waist*pi)
    const hem=.016*sin(waist*18+3*u)+.009*cos(waist*31-4*u)
    const tension=exp(-(((t-.46+.23*abs(u))/.17)**2))
    const drape=.007*sin(u*15+3*t)+.015*tension*sin(44*t+11*abs(u)+2*u)
      +hem*T.MathUtils.smoothstep(waist,0,.34)
    const fall=.172*centre*centre*slope-.94*waist
    const bulge=Math.hypot(depth*centre,opening*u)
    const pleat=drape*T.MathUtils.smoothstep(t,0,.18)
    const width=x+u*(.045*waist+(.035+pleat)*T.MathUtils.smoothstep(waist,0,.23))
    const lean=z-.15*waist-.043*u*waist
    const around=Math.asin(u)/(2*pi)
    return [width,y+fall,lean+face*(bulge+pleat*centre),face>0?.5+around:-around,t]
  })
}

function sleeveSurface(s,wrist){
  const cols=2*seamSteps,rows=112,bandRows=10
  const cuff=[s*.376,.125,.812]
  // Loft along the cloth so the outside travels farther than the inside of a bent elbow.
  const rails=Array.from({length:cols+1},(_,i)=>{
    const a=-s*(i/cols-.5)*2*pi,c=cos(a),f=sin(a)
    const [x,y,z,opening]=armhole(s,a)
    return new T.CatmullRomCurve3([
      [x,y,z+opening],
      [s*(.572+.117*c),.495+.225*c,.16+.042*s+.05*c+.214*f],
      [s*(.625+.17*c),.434+.177*c,.148+.05*s+.036*c+.196*f],
      [s*(.663+.172*c),.33+.10*c,.145+.056*s+.176*f],
      [s*(.68+.161*c),.226+.031*c,.165+.058*s+.158*f],
      [s*(.683+.155*c),.127+.012*c+.105*f,.215+.05*s+.12*f+.018*c],
      [s*(.618+.155*c),.108+.144*f,.282+.045*s+.034*f+.05*c],
      [s*(.554+.144*c),.108+.145*f,.435+.03*s+.063*c],
      [s*(.489+.133*c),.115+.137*f,.592+.014*s+.058*c],
      [s*(.423+.123*c),.121+.131*f,.736+.007*s+.051*c],
      [cuff[0]+s*.102*c,cuff[1]+.108*f,cuff[2]+.041*c]
    ].map(vec))
  })
  const fabric=[],px=new T.Vector2()
  const geo=surface(cols,rows+bandRows,(a,v)=>{
    const row=Math.round(v*(rows+bandRows)),t=row/rows
    const c=cos(a),f=-s*sin(a)
    const across=.5+Math.asin(f)/pi
    const u=.5+a/(2*pi)
    let p
    if(row>rows){
      // Continue the last sleeve ring into a tapered, ribbed cuff that closes around the wrist.
      const k=(row-rows)/bandRows
      const r=.95-.14*k-.23*T.MathUtils.smoothstep(k,.9,1)
      p=vec(cuff).lerp(vec(wrist),k)
      p.x+=s*.102*r*c
      p.y+=.108*r*f
      p.z+=.041*r*c
      px.set(564+72*k,1192-97*across-9*k)
    }else{
      p=rails[Math.round(u*cols)].getPoint(t)
      const bend=T.MathUtils.smoothstep(t,.37,.63)
      const elbow=exp(-(((t-.48)/.15)**2)),gather=exp(-(((t-.89)/.088)**2))
      const wrinkle=.014*elbow*sin(t*83+3*c+s*f)+.013*gather*sin(t*97-4*f)
      const r=(wrinkle+.007*sin(39*t+4*f+2*c))*Math.sqrt(sin(pi*t))
      p.x+=s*r*c
      p.y+=r*f*bend
      p.z+=r*(f*(1-bend)+.4*bend*c)
      const wrap=T.MathUtils.lerp(across,1-(1-across)**2.5,T.MathUtils.smoothstep(t,.29,.63))
      px.lerpVectors(outer.getPoint(t),inner.getPoint(t),.01+.98*wrap)
    }
    fabric.push(px.x/1254,1-px.y/1254)
    return [p.x,p.y,p.z,u,t]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,2))
  return geo
}

function limb(parent,m,path,radii,folds=0,thickness=1){
  const spline=new T.CatmullRomCurve3(path.map(vec))
  const frames=spline.computeFrenetFrames(64,false)
  const geo=surface(32,64,(a,t)=>{
    const k=Math.round(t*64)
    const i=Math.min(radii.length-2,Math.floor(t*(radii.length-1)))
    const r=T.MathUtils.lerp(radii[i],radii[i+1],t*(radii.length-1)-i)
      *(1+folds*(sin(32*t+6*sin(a+4*t))+sin(22*t-a*2)*.55))
    const p=spline.getPointAt(t)
    const axis=p.y
    p.addScaledVector(frames.normals[k],r*cos(a)).addScaledVector(frames.binormals[k],-r*sin(a))
    p.y=axis+(p.y-axis)*thickness
    return [p.x,p.y,p.z]
  })
  return mesh(parent,geo,m)
}

export function seatedBody(shirt,side,mark){
  const body=new T.Group()
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  function material(rgb,part,glove=0){
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,side:T.DoubleSide,
      uniforms:{shirt:{value:shirt},side:{value:side},mark:{value:mark},pigment:{value:vec(rgb)},
        sleeve:{value:part==='sleeve'},hands:{value:part==='hands'},hood:{value:part==='hood'},glove:{value:glove},
        time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const hood=mesh(body,hoodSurface(),material([-1,0,0],'hood'))
  hood.add(hoodGlow())
  const fabric=material([-1,0,0]),sleeve=material([-1,0,0],'sleeve'),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const tone=[.72,.426,.17],skin=material(tone,'hands'),sole=material([.34,.39,.42])
  const palm=material(tone,'hands',1.1),knuckles=material(tone,'hands',.37)
  const bezel=new T.MeshBasicMaterial({color:0xc1ff0a})
  for(const face of [-1,1])mesh(body,torsoPanel(face),fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const wrist=[s*.33,.127,.925]
    mesh(body,sleeveSurface(s,wrist),sleeve)
    const hand=new T.Group()
    hand.position.set(...wrist)
    body.add(hand)
    const x=-s*.077
    limb(hand,palm,[[0,0,-.021],[-s*.045,.03,.103],[x,.05,.176],[x,.054,.239]],
      [.081,.089,.111,.115,.107,.056],0,.55)
    if(s>0){
      limb(hand,black,[[.001,0,-.003],[-.024,.017,.061]],[.096,.103])
      ellipsoid(hand,bezel,[-.012,.09,.035],.062,.019,.062)
      ellipsoid(hand,black,[-.012,.098,.035],.056,.014,.056)
    }
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.055*s
      const digit=new T.Group()
      digit.position.set(x+dx,.06,.196)
      hand.add(digit)
      fingers[2*finger+Number(s>0)]=digit
      const reach=.222-.014*(finger-1.25)**2
      const tip=[dx*.35,-.034,reach]
      const arch=.027-.006*finger
      limb(digit,knuckles,[[0,0,0],[dx*.1,arch,.051],[dx*.23,arch+.007,reach*.56],[dx*.32,.001,reach*.86],tip],
        [.033,.031,.026,.024,.021,.018])
      ellipsoid(digit,skin,tip,.019,.019,.019)
    }
    const thumb=[x-.137*s,.017,.276]
    limb(hand,knuckles,[[x-.05*s,.035,.115],[x-.107*s,.03,.194],thumb],[.039,.033,.029])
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
