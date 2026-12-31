import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Row, half width, nape and brow in the cutout's pixel coordinates.
const hoodRows=[
  [34,0,480,480],[43,65,415,551],[64,106,368,607],[91,139,337,654],
  [128,163,314,707],[163,181,301,747],[191,189,295,770],[217,193,289,778],
  [243,194,290,767],[271,193,294,754],[317,188,296,737],[356,182,312,715],
  [400,171,327,690],[431,163,346,667],[457,159,354,646],[487,157,356,617],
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
    const h=(row-336)/147
    const edge=(Math.hypot((f-u)/(184-24*h),h)-1)*.19
    const inset=T.MathUtils.smoothstep(-edge,0,.046)
    const seam=6*exp(-(((edge-.016)/.022)**2))
    // Tension at the earcups gathers the fabric towards the nape.
    const gather=T.MathUtils.smoothstep(row-49*c,280,420)
    const folds=(2+9*gather)*sin(.071*row+7*c+sin(3*a))+.018*w*sin(7*a+.03*row)
    const drape=(seam+folds)*sin(pi*t)
    const x=(1.045*w+drape*(1-inset)-8*inset)*sin(a)/650
    // The mask projects past the lenses and curves back under the chin.
    const bridge=.038*exp(-((x/.095)**2+((row-337)/49)**2))
    const jaw=.027*T.MathUtils.smoothstep(row,311,350)-.142*T.MathUtils.smoothstep(row,390,477)
    const z=T.MathUtils.lerp((u+c*drape-541)/650,.26-1.85*x*x+bridge+jaw,inset)
    const crest=.083*exp(-((x/.125)**2+((z-.084)/.152)**2))*(1-T.MathUtils.smoothstep(row,105,190))
    fabric.push(u/1083,1-row/1453,edge)
    return [x,(264-row)/650+crest,z,.5+a/(2*pi),(row-34)/498]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,3))
  return geo
}

// The opening of the hood falls diagonally across the shoulders. The two
// rolled hems nest against the neck, with the loose fabric hanging at the back.
function hoodDrape(){
  const folds=new T.CatmullRomCurve3([
    [.18,1.02,.154],[.272,1.052,.21],[.321,1.046,.271],[.339,.995,.295],
    [.33,.964,.311],[.387,.977,.36],[.441,.94,.40],[.454,.894,.426],
    [.44,.854,.411],[.47,.809,.411],[.457,.702,.368],[.396,.63,.302],[.324,.605,.248]
  ].map(vec))
  const fabric=[]
  const geo=surface(112,84,(a,t)=>{
    const {x:w,y,z:d}=folds.getPoint(t)
    const c=cos(a),back=.5-.5*c
    const ripple=.023*sin(4*a+5*t)+.009*sin(9*a-3*t)
    const depth=d+back*(.041+.052*t)+ripple
    fabric.push((382+136*c)/1083,1-(308+164*t+46*c)/1453)
    return [(w+ripple-.072*(1-back))*sin(a),y+.101*back-(1-back)*(.205-.03*t)+ripple-.11*t*back,
      .117+depth*c-.09*t,.5+a/(2*pi),t]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,2))
  return geo
}

function glasses(hood){
  const wire=new T.MeshStandardMaterial({color:0x887745,metalness:.65,roughness:.32,emissive:0x322813})
  const glass=new T.MeshStandardMaterial({color:0x618027,roughness:.23,transparent:true,
    opacity:.26,side:T.DoubleSide,depthWrite:false})
  for(const s of [-1,1]){
    const rim=[[.031,-.04],[.044,-.01],[.12,0],[.202,-.006],[.221,-.04],
      [.212,-.095],[.17,-.11],[.082,-.108],[.042,-.097],[.031,-.04]]
    const frame=cord(hood,wire,rim.map(([x,y])=>[s*x,y,.282-1.91*x*x]),.005)
    const curve=frame.geometry.parameters.path
    mesh(hood,surface(40,8,(a,t)=>{
      const point=curve.getPointAt(.5+a/(2*pi))
      const x=T.MathUtils.lerp(s*.125,point.x,t)
      return [x,T.MathUtils.lerp(-.055,point.y,t),.282-1.91*x*x]
    }),glass)
    cord(hood,wire,[[s*.221,-.04,.189],[s*.25,-.04,.145],[s*.267,-.045,.045]],.005)
  }
  cord(hood,wire,[[-.032,-.033,.281],[0,-.026,.292],[.032,-.033,.281]],.004)
}

function headphones(hood,mark){
  const matte=new T.MeshStandardMaterial({color:0x0c0e10,roughness:.64})
  const metal=new T.MeshStandardMaterial({color:0x35393c,roughness:.28,metalness:.73})
  const trim=new T.MeshBasicMaterial({color:0x7d920b})
  const badge=new T.MeshBasicMaterial({map:mark,transparent:true})
  const arch=surface(24,72,(a,t)=>{
    const b=(t-.5)*pi,r=.017*cos(a)
    return [(.319+r)*sin(b),.022+(.35+r)*cos(b),-.16+.03*cos(b)-.045*sin(a)]
  })
  mesh(hood,arch,matte)
  for(const s of [-1,1]){
    const cup=new T.Group()
    cup.position.set(s*.288,-.011,-.16)
    cup.rotation.y=s*pi/2
    hood.add(cup)
    mesh(cup,new T.BoxGeometry(.056,.09,.025),metal,[0,.122,.031])
    mesh(cup,new T.BoxGeometry(.078,.049,.04),matte,[0,.165,.021])
    for(const [radius,thick,offset,m] of [[.114,.057,0,matte],[.105,.035,.041,metal],[.098,.018,.065,matte]]){
      mesh(cup,new T.CylinderGeometry(radius,radius,thick,48),m,[0,0,offset]).rotation.x=pi/2
    }
    mesh(cup,new T.TorusGeometry(.105,.005,8,64),metal,[0,0,.056])
    mesh(cup,new T.TorusGeometry(.096,.0016,8,64),trim,[0,0,.074])
    mesh(cup,new T.PlaneGeometry(.09,.057),badge,[0,0,.075])
    mesh(cup,new T.BoxGeometry(.011,.014,.006),trim,[0,.128,.045])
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
  uniform sampler2D side,front,portrait;
  varying vec2 clothUV;
  varying float edge;
  uniform float time;
  uniform bool sleeve,hands,hood,drape;
  uniform float opacity;
  uniform float glove;
  uniform vec3 pigment;
  varying vec2 st;
  varying vec3 local,n,view;
  float piping(float d,float width){
    float aa=max(.0004,.6*fwidth(d));
    return 1.-smoothstep(width-aa,width+aa,abs(d))+.24*exp(-abs(d)*95.);
  }
  void main(){
    vec3 N=normalize(n),V=normalize(view);
    float rim=1.-min(1.,abs(dot(N,V)));
    float key=.5+.5*dot(N,normalize(vec3(-.72,.8,.52)));
    vec3 lime=vec3(.89,1.,.018);
    vec2 grid=st*vec2(167.,111.);
    float dots=fract(sin(dot(floor(grid),vec2(19.13,31.17)))*5174.);
    vec3 shade=pigment*(.19+.83*key*key+.18*dots);
    float alpha=1.;
    if(hood||pigment.r<0.){
      // The cutout supplies the folds. Light the black knit as a continuous surface.
      vec2 px=vec2(355.+local.x*138.,658.-local.y*113.);
      if(hood)px=vec2(358.+(clothUV.x*1083.-288.)*.275,86.+((1.-clothUV.y)*1453.-34.)*.48);
      vec2 sampleUV=px/vec2(1083.,-1453.)+vec2(0.,1.);
      if(sleeve||drape)sampleUV=clothUV;
      vec3 weave=texture2D(side,sampleUV,-.42).rgb;
      // Tile a clean swatch from the shoulder across the occluded back.
      vec2 fibre=abs(fract(st*vec2(7.,4.))-.5)*2.;
      float grain=texture2D(side,(vec2(397.,498.)+fibre*93.)/vec2(1083.,-1453.)+vec2(0.,1.),-1.).b;
      float light=.26+.91*key*key;
      float knit=.014+.083*key*key+.025*(dots-.5);
      float backlight=max(0.,dot(N,normalize(vec3(-.76,.72,-.21))));
      float spill=pow(backlight,4.)*(.34+2.55*rim*rim)+.44*pow(rim,4.)*key;
      float fuzz=fract(sin(dot(floor(st*vec2(659.,361.)),vec2(17.9,8.3)))*438.3);
      shade=vec3(.84,.9,1.)*(.18*knit+(min(.2,weave.b)*.72+grain*.38)*light);
      shade*=.7+.62*fuzz;
      shade+=lime*(spill*(.44+.7*fuzz)*(sleeve?.71:1.)+.006*key*key);
      if(hood||drape||sleeve){
        // Wrap rows of luminous stitches over the folds, filtering distant rows.
        vec2 stitchUV=st*(hood?vec2(124.,50.):vec2(71.,55.));
        stitchUV.y+=hood?2.8*cos(st.x*6.283):.75*sin(11.*st.x);
        float stitch=1.-smoothstep(.09,.25,length(fract(stitchUV)-.5));
        stitch=mix(stitch,.095,smoothstep(.48,1.2,length(fwidth(stitchUV))));
        float seam=hood?.29*key+.85*exp(-abs(edge-.037)*57.)+.44*pow(rim,3.):0.;
        shade+=lime*stitch*(.15+.72*rim*rim+1.28*spill+seam);
      }
      if(hood){
        // Align the eye line and angular mask vents to the wire frames.
        float h=st.y;
        float a=abs(st.x-.5);
        float cheek=smoothstep(.105,.148,-local.y);
        float angle=atan(local.x,max(.001,local.z));
        float u=mix(.765*local.x,angle*.216,smoothstep(.18,.26,abs(local.x)));
        u=mix(u,angle*.136,cheek);
        vec2 faceUV=vec2(.503+u,.597+(.855+.18*cheek)*local.y);
        vec3 mask=texture2D(portrait,faceUV,-.45).rgb;
        mask*=(.46+.26*smoothstep(.0,.038,-edge)+.72*cheek);
        mask+=lime*max(0.,mask.g-mask.r*.92)*(.6+.16*sin(time*2.)+cheek);
        float neck=smoothstep(.47,.88,h);
        float hem=piping(edge-.046,.002);
        shade=shade*(1.-.55*hem)+lime*.28*piping(edge-.055,.002);
        // Use the vertical 0011 embroidery beside the crown in jj-hood.png.
        vec2 digits=vec2((a-.365)*1280.,(h-.32)*615.);
        float strip=1.-smoothstep(.79,1.,max(abs(digits.x)/10.,abs(digits.y)/52.));
        vec3 code=texture2D(portrait,(vec2(508.,1107.)+digits*vec2(1.,-1.))/1254.,-.65).rgb;
        shade+=code*strip*(.93+.21*sin(time*2.4+digits.y*.05));
        float join=(.5-a)*6.28;
        shade=shade*(1.-.46*piping(join,.016))+vec3(.043)*piping(join-.031,.008);
        shade=mix(mask,shade,smoothstep(-.01,.005,edge));
        shade+=lime*piping(edge-.006,.0038)*(1.-.22*neck);
        shade+=lime*(.88*pow(rim,5.)+.38*pow(backlight,7.))*smoothstep(.49,.98,key);
      }else if(!drape){
        if(sleeve){
          float t=st.y;
          // Register the embroidery in sleeve space, independent of elbow folds.
          vec3 p=vec3(abs(local.x),local.yz)-vec3(.762,.613,.01);
          vec2 patchUV=vec2(dot(p,vec3(292.,-56.,658.)),dot(p,vec3(144.,-624.,-166.)));
          vec2 thread=texture2D(side,(vec2(610.,650.)+patchUV)/vec2(1083.,-1453.)+vec2(0.,1.)).gb;
          float patchEdge=max(abs(patchUV.x)/42.,abs(patchUV.y)/54.);
          float badge=max(0.,thread.x-thread.y-.035)*smoothstep(.62,.677,abs(local.x))*(1.-smoothstep(.9,1.,patchEdge));
          float cuff=smoothstep(.984,1.,t);
          float rib=.5+.5*cos(st.x*6.283185*42.);
          shade=mix(shade,vec3(.014+.064*light*(.39+.61*rib))+.31*weave.bbb,cuff);
          float stitch=piping(t-.03,.004);
          shade*=1.-.52*stitch;
          shade+=lime*badge*1.06;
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
          float underarm=smoothstep(.29,.5,abs(local.x))*(1.-smoothstep(.1,.37,abs(local.y-.34)));
          shade+=lime*max(0.,ink.g-ink.b)*.042*(1.-neck);
          shade*=1.-.5*underarm;
        }
        alpha=mix(opacity,1.,rim);
      }
    }else if(hands){
      // Sample the lit wrist, clear of the folds and the black cuff.
      vec3 skin=texture2D(side,(vec2(974.,879.)+local.xz*44.)/vec2(1083.,1453.)).rgb;
      shade=mix(pigment,skin,.86)*(.37+.74*key*key);
      shade+=vec3(.083,.05,.028)*pow(key,6.)+lime*(.045+.10*rim)*rim;
      if(glove>0.&&st.y<glove){
        float binding=1.-smoothstep(.0,.083,glove-st.y);
        shade=vec3(.88,.93,1.)*(.011+.098*pow(key,4.)+.017*dots+.09*rim*rim+.049*binding);
        if(glove>1.){
          float band=local.z-.064-.25*abs(local.x);
          shade+=vec3(.069)*(piping(band,.004)+piping(band-.042,.003));
          shade+=lime*.5*rim*smoothstep(.56,1.,key);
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
    const lean=z-.205*waist-.043*u*waist+face*(bulge+pleat*centre)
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
      [s*(.61+.164*c),.46+.18*c,.137+.048*s+.036*c+.217*f],
      [s*(.621+.169*c),.385+.118*c,.128+.05*s+.205*f],
      [s*(.63+.155*c),.26+.055*c,.191+.049*s+.148*f],
      [s*(.61+.155*c),.177+.024*c+.105*f,.255+.04*s+.129*f+.034*c],
      [s*(.578+.163*c),.128+.15*f,.343+.035*s+.06*f+.057*c],
      [s*(.536+.158*c),.124+.156*f,.446+.03*s+.069*c],
      [s*(.482+.143*c),.117+.14*f,.592+.014*s+.058*c],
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
      px.lerpVectors(outer.getPoint(t),inner.getPoint(t),.01+.98*wrap)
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

export function seatedBody(side,mark,front,portrait){
  const body=new T.Group()
  body.position.z=2.48
  body.rotation.y=pi
  const clock={value:0},lift={value:0}
  function material(rgb,part,glove=0){
    const shirt=part==='shirt'||part==='sleeve'
    return new T.ShaderMaterial({vertexShader,fragmentShader:clothShader,transparent:shirt,
      side:shirt?T.FrontSide:T.DoubleSide,
      uniforms:{side:{value:side},front:{value:front},opacity:{value:shirt ? .985 : 1},pigment:{value:vec(rgb)},
        portrait:{value:portrait},drape:{value:part==='drape'},
        sleeve:{value:part==='sleeve'},hands:{value:part==='hands'},hood:{value:part==='hood'},glove:{value:glove},
        time:clock,lift:rgb[0]<0?lift:{value:0}}})
  }
  const hood=mesh(body,hoodSurface(),material([-1,0,0],'hood'))
  // Anchor the nod to the centre of the last ring inside the collar.
  const [row,,back,frontEdge]=hoodRows.at(-1)
  hood.pivot=new T.Vector3(0,(264-row)/650,((back+frontEdge)/2-541)/650)
  glasses(hood)
  headphones(hood,mark)
  mesh(body,hoodDrape(),material([-1,0,0],'drape'))
  const fabric=material([-1,0,0],'shirt'),sleeve=material([-1,0,0],'sleeve'),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const tone=[.72,.426,.17],skin=material(tone,'hands'),sole=material([.34,.39,.42])
  const palm=material(tone,'hands',1.1),knuckles=material(tone,'hands',.44)
  const bezel=new T.MeshBasicMaterial({color:0xc1ff0a})
  for(const face of [-1,1])mesh(body,torsoPanel(face),fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const z=.45+s*.023
    const string=cord(body,black,[[s*.22,.76,z-.035],[s*.22,.64,z+.012],
      [s*.229,.47,z+.007],[s*.234,.31,z-.008]],.011)
    mesh(string,new T.CylinderGeometry(.012,.012,.014,12),bezel,[s*.234,.32,z-.008])
    const wrist=[s*.33,.127,.925]
    mesh(body,sleeveSurface(s,wrist),sleeve)
    const hand=new T.Group()
    hand.position.set(...wrist)
    body.add(hand)
    const x=-s*.077
    limb(hand,palm,[[0,0,-.021],[-s*.045,.03,.103],[x,.05,.176],[x,.054,.239]],
      [.081,.089,.111,.115,.107,.056],0,.55)
    limb(hand,black,[[0,0,-.018],[-s*.022,.015,.044]],[.091,.096,.091],0,.83)
    for(const offset of [-.046,.046]){
      const plate=ellipsoid(hand,panel,[x+offset,.098,.155],.04,.013,.058)
      plate.rotation.x=-.21
    }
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
