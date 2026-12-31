import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Row, half width, nape and brow in the cutout's pixel coordinates.
const hoodRows=[
  [34,0,496,496],[43,65,423,566],[64,106,376,617],[91,139,342,659],
  [128,163,314,703],[163,181,300,733],[191,189,292,749],[217,193,289,757],
  [243,194,290,753],[271,193,294,744],[317,188,310,730],[356,182,318,716],
  [400,171,337,694],[431,163,346,668],[457,159,354,635],[487,157,356,617],
  [532,152,362,630]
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
    const h=(row-318)/132
    const edge=(Math.hypot((f-u)/(126-12*h),h)-1)*.19
    const inset=T.MathUtils.smoothstep(-edge,0,.074)
    const seam=6*exp(-(((edge-.016)/.022)**2))
    // Tension at the earcups gathers the fabric towards the nape.
    const gather=T.MathUtils.smoothstep(row-49*c,280,420)
    const folds=(2+8*gather)*sin(.073*row+6*c+sin(3*a))+.019*w*sin(7*a+.03*row)
    const drape=(seam+folds)*sin(pi*t)
    const x=(1.045*w+drape-11*inset)*sin(a)
    const z=u+c*drape-8*inset
    fabric.push(u/1083,1-row/1453,edge)
    return [x/650,(264-row)/650,(z-541)/650,.5+a/(2*pi),(row-34)/498]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,3))
  return geo
}

function headphones(hood,mark){
  const matte=new T.MeshStandardMaterial({color:0x111316,roughness:.47})
  const metal=new T.MeshStandardMaterial({color:0x35393c,roughness:.28,metalness:.73})
  const trim=new T.MeshBasicMaterial({color:0xc5f20a})
  const badge=new T.MeshBasicMaterial({map:mark,transparent:true})
  const arch=surface(24,72,(a,t)=>{
    const b=(t-.5)*pi,r=.017*cos(a)
    return [(.336+r)*sin(b),.022+(.338+r)*cos(b),-.04-.049*sin(a)]
  })
  mesh(hood,arch,matte)
  for(const s of [-1,1]){
    const cup=new T.Group()
    cup.position.set(s*.31,-.016,-.04)
    cup.rotation.y=s*pi/2
    hood.add(cup)
    mesh(cup,new T.BoxGeometry(.046,.094,.025),metal,[0,.106,.034])
    for(const [radius,thick,offset,m] of [[.114,.057,0,matte],[.105,.035,.041,metal],[.098,.018,.065,matte]]){
      mesh(cup,new T.CylinderGeometry(radius,radius,thick,48),m,[0,0,offset]).rotation.x=pi/2
    }
    mesh(cup,new T.TorusGeometry(.096,.0027,8,64),trim,[0,0,.074])
    mesh(cup,new T.PlaneGeometry(.086,.054),badge,[0,0,.075])
    mesh(cup,new T.BoxGeometry(.014,.014,.006),trim,[0,.128,.047])
  }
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
  uniform sampler2D side,front;
  varying vec2 clothUV;
  varying float edge;
  uniform float time;
  uniform bool sleeve,hands,hood;
  uniform float opacity;
  uniform float glove;
  uniform vec3 pigment;
  varying vec2 st;
  varying vec3 local,n,view;
  float piping(float d,float width){
    float aa=max(.0004,.6*fwidth(d));
    return 1.-smoothstep(width-aa,width+aa,abs(d))+.24*exp(-abs(d)*95.);
  }
  // Fade unresolved dots to their average coverage as the camera pulls back.
  float printDots(vec2 grid){
    float footprint=length(fwidth(grid));
    float aa=clamp(.29*footprint,.04,.34);
    float dotInk=1.-smoothstep(.159-aa,.159+aa,length(fract(grid)-.5));
    return mix(dotInk,.079,smoothstep(.59,1.3,footprint));
  }
  void main(){
    vec3 N=normalize(n),V=normalize(view);
    float rim=1.-min(1.,abs(dot(N,V)));
    float key=.5+.5*dot(N,normalize(vec3(-.72,.8,.52)));
    vec3 lime=vec3(.83,1.,.018);
    vec2 grid=st*vec2(167.,111.);
    float dots=fract(sin(dot(floor(grid),vec2(19.13,31.17)))*5174.);
    vec3 shade=pigment*(.19+.83*key*key+.18*dots);
    float alpha=1.;
    if(hood||pigment.r<0.){
      // The cutout supplies the folds. Light the black knit as a continuous surface.
      vec2 px=vec2(355.+local.x*138.,658.-local.y*113.);
      if(hood)px=vec2(368.+(clothUV.x*1083.-332.)*.24,88.+((1.-clothUV.y)*1453.-34.)*.43);
      vec2 sampleUV=px/vec2(1083.,-1453.)+vec2(0.,1.);
      if(sleeve)sampleUV=clothUV;
      vec3 weave=texture2D(side,sampleUV,-.42).rgb;
      // Tile a clean swatch from the shoulder across the occluded back.
      vec2 fibre=abs(fract(st*vec2(24.,9.))-.5)*2.;
      float grain=texture2D(side,(vec2(417.,518.)+fibre*21.)/vec2(1083.,-1453.)+vec2(0.,1.),-.5).b;
      float light=.26+.91*key*key;
      float knit=.014+.083*key*key+.025*(dots-.5);
      shade=vec3(.86,.90,1.)*(.35*knit+(min(.16,weave.b)*.42+grain*.66)*light);
      shade+=lime*(.53*pow(rim,5.)+.016*key*key);
      if(hood){
        // A curved opaque mask with small columns of lime LEDs below the brow.
        float h=st.y;
        float a=abs(st.x-.5);
        vec2 cells=vec2(a*65.,h*31.);
        vec2 led=abs(fract(cells)-.5);
        float pixel=1.-smoothstep(.28,.46,max(led.x,led.y));
        float seed=fract(sin(dot(floor(cells),vec2(22.57,7.42)))*872.53);
        float centre=.58+.18*a;
        float gridMask=1.-smoothstep(.43,.64,abs(h-centre)*5.6+a*1.25);
        float pulse=.89+.11*sin(time*3.+floor(cells.x)*2.);
        vec3 mask=vec3(.012,.016,.018)+vec3(.036)*key*key;
        mask+=lime*gridMask*(pixel*step(.31,seed)*1.12*pulse+.064);
        float neck=smoothstep(.47,.88,h);
        float hem=piping(edge-.046,.002);
        shade=shade*(1.-.55*hem)+vec3(.035)*piping(edge-.055,.002);
        float join=(.5-a)*6.28;
        shade=shade*(1.-.46*piping(join,.016))+vec3(.043)*piping(join-.031,.008);
        shade+=lime*neck*printDots(st*vec2(86.,37.))*(.13+.43*key);
        shade=mix(mask,shade,smoothstep(-.01,.005,edge));
        shade+=lime*piping(edge-.006,.0035)*(1.-.67*neck);
      }else{
        float print,trim;
        if(sleeve){
          float t=st.y;
          float ink=printDots(st*vec2(51.,76.));
          float badge=max(0.,weave.g-weave.b-.035)*(1.-smoothstep(.4,.5,t));
          float seam=st.x-.49+.026*sin(t*13.)-.009*sin(27.*t);
          float stripe=piping(seam,.0039)*smoothstep(.35,.385,t)*(1.-smoothstep(.91,.97,t));
          float band=piping(t-.36,.002);
          float cuff=smoothstep(.984,1.,t);
          float rib=.5+.5*cos(st.x*6.283185*42.);
          shade=mix(shade,vec3(.014+.064*light*(.39+.61*rib))+.31*weave.bbb,cuff);
          float stitch=piping(t-.03,.004);
          shade*=1.-.52*stitch;
          print=ink*(.07+.49*key*key+.33*rim)*(1.-cuff)*(1.-.8*stitch);
          trim=1.07*badge+(.23+.67*key)*stripe+.19*band;
        }else{
          // Reuse the opening shirt, reflecting its last folds below the keyboard.
          float shoulder=1.-smoothstep(.015,.19,st.y);
          vec2 shirt=vec2(630.-local.x*429.,977.-355.*abs(local.y)-60.*shoulder);
          float lanes=abs(abs(shirt.x-639.)-61.);
          shirt.y+=4.*sin(.82*time+step(635.,shirt.x)*3.)*(1.-smoothstep(7.,19.,lanes));
          vec3 ink=texture2D(front,vec2(shirt.x,1254.-shirt.y)/1254.,-.56).rgb;
          float collar=length((local.xz-vec2(0.,.166))*vec2(1.,1.18));
          float neck=smoothstep(.72,.82,local.y)*(1.-smoothstep(.278,.29,collar));
          float rib=cos(99.*atan(local.x,local.z-.166));
          shade=mix(shade,vec3(.018+(.03+.012*rib)*key),neck);
          float speck=printDots(st*vec2(146.,74.));
          print=(max(0.,ink.g-ink.b)*(.93-.85*shoulder)+speck*(.08+.27*rim+.19*shoulder))*(1.-neck);
          trim=.29*piping(collar-.29,.002)*smoothstep(.72,.82,local.y);
          float underarm=smoothstep(.29,.5,abs(local.x))*(1.-smoothstep(.1,.37,abs(local.y-.34)));
          shade*=1.-.5*underarm;
          print*=1.-.45*underarm;
        }
        shade+=lime*(print+trim+.08*rim*rim);
        alpha=mix(opacity,1.,clamp(print+trim+rim*rim,0.,1.));
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec3 skin=texture2D(side,(vec2(974.,879.)+local.xz*44.)/vec2(1083.,1453.)).rgb;
      shade=mix(pigment,skin,.86)*(.28+.62*key*key);
      shade+=vec3(.083,.05,.028)*pow(key,6.)+lime*(.045+.10*rim)*rim;
      if(glove>0.&&st.y<glove){
        float binding=1.-smoothstep(.0,.083,glove-st.y);
        shade=vec3(.88,.93,1.)*(.017+.082*key*key+.027*dots+.064*rim*rim+.038*binding);
        if(glove>1.){
          float band=local.z-.064-.25*abs(local.x);
          shade+=vec3(.069)*(piping(band,.004)+piping(band-.042,.003));
          shade+=lime*.24*rim*smoothstep(.65,1.,key);
        }
      }
    }else{
      shade+=lime*rim*rim*.095;
    }
    gl_FragColor=vec4(shade,alpha);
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

// Sleeve edges measured on the extracted arm, including the embroidered mark.
const outer=new T.SplineCurve([[371,538],[374,612],[417,713],[466,786],[504,839],
  [566,873],[633,892],[709,878],[790,849],[841,820],[878,792]].map(p=>new T.Vector2(...p)))
const inner=new T.SplineCurve([[552,506],[620,516],[671,551],[698,601],[706,649],
  [718,690],[744,704],[775,705],[808,708],[842,694],[876,678]].map(p=>new T.Vector2(...p)))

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
    const depth=(face>0?.315:.342)*sin(Math.min(h,pi*.5))-.015*sin(waist*pi)
    const hem=.016*sin(waist*18+3*u)+.009*cos(waist*31-4*u)
    const tension=exp(-(((t-.46+.23*abs(u))/.17)**2))
    const drape=.007*sin(u*15+3*t)+.015*tension*sin(44*t+11*abs(u)+2*u)
      +hem*T.MathUtils.smoothstep(waist,0,.34)
    const fall=.172*centre*centre*slope-.94*waist
    const bulge=Math.hypot(depth*centre,opening*u)
    const pleat=drape*T.MathUtils.smoothstep(t,0,.18)
    const width=x+u*(.045*waist+(.035+pleat)*T.MathUtils.smoothstep(waist,0,.23))
    const lean=z-.15*waist-.043*u*waist+face*(bulge+pleat*centre)
    const neck=Math.hypot(width,(lean-.166)*1.18)
    const collar=.013*exp(-(((neck-.267)/.025)**2))*slope
    const around=Math.asin(u)/(2*pi)
    return [width,y+fall+collar,lean,face>0?.5+around:-around,t]
  })
}

function sleeveSurface(s,wrist){
  const cols=2*seamSteps,rows=144,bandRows=10
  const cuff=[s*.376,.125,.812]
  // Loft along the cloth so the outside travels farther than the inside of a bent elbow.
  const rails=Array.from({length:cols+1},(_,i)=>{
    const a=-s*(i/cols-.5)*2*pi,c=cos(a),f=sin(a)
    const [x,y,z,opening]=armhole(s,a)
    return new T.CatmullRomCurve3([
      [x,y,z+opening],
      [s*(.572+.107*c),.498+.236*c,.16+.042*s+.05*c+.214*f],
      [s*(.625+.17*c),.434+.177*c,.148+.05*s+.036*c+.196*f],
      [s*(.663+.172*c),.33+.10*c,.145+.056*s+.176*f],
      [s*(.673+.155*c),.235+.031*c,.165+.058*s+.144*f],
      [s*(.662+.15*c),.153+.018*c+.098*f,.212+.05*s+.118*f+.033*c],
      [s*(.615+.153*c),.113+.139*f,.312+.045*s+.045*f+.057*c],
      [s*(.554+.146*c),.108+.144*f,.45+.03*s+.069*c],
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
      px.set(889+43*k-17*across,765-77*across-26*k)
    }else{
      p=rails[Math.round(u*cols)].getPoint(t)
      const bend=T.MathUtils.smoothstep(t,.37,.63)
      const elbow=exp(-(((t-.48)/.15)**2)),gather=exp(-(((t-.89)/.088)**2))
      const fold=sin(t*77+3*c+s*f+1.3*sin(t*23+3*f))
      const wrinkle=.014*elbow*fold+.015*gather*sin(t*97-4*f)
      const r=(wrinkle+.009*sin(39*t+4*f+2*c)+.003*sin(88*t+6*f))*Math.sqrt(sin(pi*t))
      p.x+=s*r*c
      p.y+=r*f*bend
      p.z+=r*(f*(1-bend)+.4*bend*c)
      const wrap=T.MathUtils.lerp(across,1-(1-across)**1.55,T.MathUtils.smoothstep(t,0,.23))
      const cut=t+.021*sin(17*(t-.27))*exp(-(((t-.27)/.16)**2))
      const weave=T.MathUtils.lerp(wrap,.65+(wrap-.65)*.78,exp(-(((t-.27)/.19)**2)))
      px.lerpVectors(outer.getPoint(cut),inner.getPoint(cut),.01+.98*weave)
    }
    fabric.push(px.x/1083,1-px.y/1453)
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

export function seatedBody(side,mark,front){
  const body=new T.Group()
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  function material(rgb,part,glove=0){
    const shirt=part==='shirt'||part==='sleeve'
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,transparent:shirt,
      side:shirt?T.FrontSide:T.DoubleSide,
      uniforms:{side:{value:side},front:{value:front},opacity:{value:shirt ? .91 : 1},pigment:{value:vec(rgb)},
        sleeve:{value:part==='sleeve'},hands:{value:part==='hands'},hood:{value:part==='hood'},glove:{value:glove},
        time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const hood=mesh(body,hoodSurface(),material([-1,0,0],'hood'))
  // Anchor the nod to the centre of the last ring inside the collar.
  const [row,,back,frontEdge]=hoodRows.at(-1)
  hood.pivot=new T.Vector3(0,(264-row)/650,((back+frontEdge)/2-541)/650)
  headphones(hood,mark)
  const fabric=material([-1,0,0],'shirt'),sleeve=material([-1,0,0],'sleeve'),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const tone=[.72,.426,.17],skin=material(tone,'hands'),sole=material([.34,.39,.42])
  const palm=material(tone,'hands',1.1),knuckles=material(tone,'hands',.49)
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
    limb(hand,black,[[0,0,-.018],[-s*.022,.015,.044]],[.091,.096,.091],0,.83)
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
      ellipsoid(digit,panel,[0,.026,.014],.026,.013,.038)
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
