import * as T from 'three'

const pi=Math.PI
const {sin,cos,abs,exp}=Math
const vec=p=>new T.Vector3(...p)

// Side portrait pixels: row, half width, nape, front silhouette and inside hem.
const hoodRows=[
  [45,0,480,480,815],[53,61,369,565,815],[80,116,311,642,815],
  [119,160,267,709,812],[157,190,229,775,787],[190,205,214,794,679],
  [217,216,190,784,636],[256,225,180,763,594],[302,228,178,732,563],
  [335,229,177,729,549],[360,228,175,733,542],[403,224,163,757,538],
  [426,221,162,765,539],[469,217,191,756,546],[514,207,217,742,558],
  [560,195,221,721,572],[590,187,223,708,584],[605,179,224,689,590],
  [615,174,224,646,594],[640,168,224,621,611],[664,161,224,602,633]
]
const hoodScale=740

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

function hoodSurface(detail){
  const profile=new T.CatmullRomCurve3(hoodRows.map(([,w,b,f])=>vec([w,b,f])))
  const fabric=[]
  const geo=surface(160*detail,140*detail,(a,t)=>{
    const k=t*(hoodRows.length-1),j=Math.min(Math.floor(k),hoodRows.length-2)
    const at=i=>T.MathUtils.lerp(hoodRows[j][i],hoodRows[j+1][i],k-j)
    const row=at(0),{x:w,y:b,z:f}=profile.getPoint(t)
    const c=cos(a),u=b+(f-b)*(.5+.5*c)
    const opening=T.MathUtils.smoothstep(row,181,292)*(1-T.MathUtils.smoothstep(row,532,616))
    const edge=(at(4)-u-24*opening)/hoodScale
    const inset=T.MathUtils.smoothstep(-edge,0,.044)
    const hem=9*exp(-(((edge-.016)/.023)**2))
    const gather=T.MathUtils.smoothstep(row-48*c,314,515)
    const fold=(3+11*gather)*sin(.048*row+6*c+sin(3*a))+.019*w*sin(7*a+.024*row)
    const cloth=(hem+fold)*sin(pi*t)*(1-inset)
    const x=(w+cloth-23*inset)*sin(a)
    const z=u+c*cloth-8*inset*(1-c)
    // Keep the outermost samples inside the cloth, clear of the bright monitor.
    const px=T.MathUtils.lerp(b+9,f-8,.5+.5*c)+24*opening*exp(-((edge/.154)**2))
    fabric.push(px/1254,1-row/1254,edge)
    return [x/hoodScale,(360-row)/hoodScale,(z-413)/hoodScale,.5+a/(2*pi),t]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,3))
  return geo
}

// Two broad folds slope from the nape into the drawcord eyelets.
function hoodDrape(detail){
  const folds=new T.CatmullRomCurve3([
    [.17,.965,.155],[.255,.968,.216],[.31,.945,.274],[.334,.905,.31],
    [.32,.877,.304],[.363,.864,.342],[.392,.83,.368],[.401,.791,.375],
    [.389,.764,.368],[.413,.724,.385],[.394,.672,.343],[.33,.63,.282],[.29,.61,.24]
  ].map(vec))
  const fabric=[]
  const geo=surface(112*detail,84*detail,(a,t)=>{
    const {x:w,y,z:d}=folds.getPoint(t)
    const c=cos(a),back=.5-.5*c
    const ripple=.013*sin(4*a+5*t)+.005*sin(9*a-3*t)
    const depth=d+back*.025+ripple
    fabric.push((344+182*c)/1254,1-(489+157*t+62*c)/1254)
    return [(w+ripple-.047*(1-back))*sin(a),y+.109*back-(1-back)*.158+ripple-.027*t,
      .151+depth*c-.04*t,.5+a/(2*pi),t]
  })
  geo.setAttribute('fabricUV',new T.Float32BufferAttribute(fabric,2))
  return geo
}

function glasses(hood){
  const wire=new T.MeshStandardMaterial({color:0x594729,metalness:.68,roughness:.34,emissive:0x1d1708})
  const glass=new T.MeshStandardMaterial({color:0x97ae35,roughness:.23,transparent:true,
    opacity:.17,side:T.DoubleSide,depthWrite:false})
  for(const s of [-1,1]){
    const rim=[[.025,.021],[.055,.046],[.152,.043],[.196,.015],[.195,-.039],
      [.165,-.062],[.074,-.06],[.04,-.044],[.025,.021]]
    const lens=x=>.446-1.71*x*x
    const frame=cord(hood,wire,rim.map(([x,y])=>[s*x,y,lens(x)]),.0038)
    const curve=frame.geometry.parameters.path
    mesh(hood,surface(40,8,(a,t)=>{
      const point=curve.getPointAt(.5+a/(2*pi))
      const x=T.MathUtils.lerp(s*.116,point.x,t)
      return [x,T.MathUtils.lerp(-.01,point.y,t),lens(x)]
    }),glass)
    cord(hood,wire,[[s*.195,.014,lens(.195)],[s*.219,.022,.301],[s*.238,.035,.145]],.004)
  }
  cord(hood,wire,[[-.026,.017,.444],[0,.024,.452],[.026,.017,.444]],.004)
}

function headphones(hood,mark){
  const matte=new T.MeshStandardMaterial({color:0x0c0e10,roughness:.64})
  const metal=new T.MeshStandardMaterial({color:0x35393c,roughness:.28,metalness:.73})
  const trim=new T.MeshBasicMaterial({color:0x7d920b})
  const badge=new T.MeshBasicMaterial({map:mark,transparent:true})
  const arch=surface(24,72,(a,t)=>{
    const b=(t-.5)*pi,r=.02*cos(a)
    return [(.32+r)*sin(b),.022+(.404+r)*cos(b),-.084+.162*cos(b)-.05*sin(a)]
  })
  mesh(hood,arch,matte)
  for(const s of [-1,1]){
    const cup=new T.Group()
    cup.position.set(s*.302,-.011,-.056)
    cup.scale.setScalar(1.17)
    cup.rotation.y=s*pi/2
    hood.add(cup)
    mesh(cup,new T.BoxGeometry(.056,.09,.025),metal,[0,.122,.031])
    mesh(cup,new T.BoxGeometry(.078,.049,.04),matte,[0,.165,.021])
    mesh(cup,new T.TorusGeometry(.111,.014,12,64),matte,[0,0,.015])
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
      vec2 sampleUV=px/vec2(1083.,-1453.)+vec2(0.,1.);
      if(sleeve)sampleUV=clothUV;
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
      if(hood){
        vec2 texel=clothUV*1254.;
        vec3 profile=texture2D(portrait,clothUV,-.65).rgb;
        // The physical headband and ear cups cover the sides, not the rear.
        float band=abs(texel.x-402.-.18*(texel.y-1020.));
        float cut=max(1.-smoothstep(117.,134.,distance(texel,vec2(398.,886.))),
          (1.-smoothstep(40.,59.,band))*smoothstep(926.,985.,texel.y));
        float face=1.-smoothstep(-.022,.006,edge);
        float sideWeight=smoothstep(.074,.214,abs(local.x))*(1.-cut);
        float stitch=texture2D(portrait,vec2(259.+fibre.x*76.,951.+fibre.y*85.)/1254.,-.42).g;
        shade+=lime*stitch*(.44+.94*spill);
        shade=mix(shade,profile*(.83+.42*key),max(face,sideWeight));
        shade+=lime*(.42*piping(edge-.005,.0028)+spill*.56+.33*pow(rim,4.)*key)*(1.-face);
        shade+=lime*max(0.,profile.g-profile.b-.05)*(.33+.075*sin(time*2.))*max(face,sideWeight);
      }else if(drape){
        vec3 folds=texture2D(portrait,clothUV,-.4).rgb;
        shade=shade*.47+min(folds,vec3(.22))*(.39+.6*key);
      }else{
        if(sleeve){
          float t=st.y;
          // Register the embroidery in sleeve space, independent of elbow folds.
          vec3 p=vec3(abs(local.x),local.yz)-vec3(.762,.613,.01);
          vec2 patchUV=vec2(dot(p,vec3(292.,-56.,658.)),dot(p,vec3(144.,-624.,-166.)));
          vec3 thread=texture2D(portrait,(vec2(346.,913.)+patchUV*vec2(1.,.84))/vec2(1254.,-1254.)+vec2(0.,1.),-.62).rgb;
          float patchEdge=max(abs(patchUV.x)/177.,abs(patchUV.y)/238.);
          float panel=smoothstep(.54,.687,abs(local.x))*(1.-smoothstep(.72,1.,patchEdge));
          shade=mix(shade,thread*(.75+.52*key),panel*.91);
          float cuff=smoothstep(.984,1.,t);
          float rib=.5+.5*cos(st.x*6.283185*42.);
          shade=mix(shade,vec3(.014+.064*light*(.39+.61*rib))+.31*weave.bbb,cuff);
          float stitch=piping(t-.03,.004);
          shade*=1.-.52*stitch;
          shade+=lime*panel*max(0.,thread.g-thread.b-.04)*.36;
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
function cord(parent,m,path,r){
  const spline=new T.CatmullRomCurve3(path.map(vec))
  return mesh(parent,new T.TubeGeometry(spline,Math.max(18,path.length*4),r,8),m)
}

// Sleeve edges measured on the extracted arm, including the embroidered mark.
const outer=new T.SplineCurve([[371,538],[374,612],[417,713],[466,786],[504,839],
  [566,873],[633,892],[709,878],[790,849],[841,820],[878,792]].map(p=>new T.Vector2(...p)))
const inner=new T.SplineCurve([[552,506],[620,516],[671,551],[698,601],[706,649],
  [718,690],[744,704],[775,705],[808,708],[842,694],[876,678]].map(p=>new T.Vector2(...p)))

function armhole(s,a){
  const c=cos(a)
  return [s*(.493+.044*c),.54+.246*c,.145+.043*s+.059*c,.203*sin(a)]
}

function torsoPanel(face,detail){
  return surface(80*detail,96*detail,(a,t)=>{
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

function sleeveSurface(s,wrist,detail){
  // Each panel uses half a sleeve ring between the shoulder and armpit.
  const cols=64*detail,rows=144*detail,bandRows=10
  const cuff=[s*.376,.125,.812]
  // Loft along the cloth so the outside travels farther than the inside of a bent elbow.
  const rails=Array.from({length:cols+1},(_,i)=>{
    const a=-s*(i/cols-.5)*2*pi,c=cos(a),f=sin(a)
    const [x,y,z,opening]=armhole(s,a)
    return new T.CatmullRomCurve3([
      [x,y,z+opening],
      [s*(.572+.107*c),.498+.236*c,.16+.042*s+.05*c+.214*f],
      [s*(.61+.155*c),.46+.18*c,.137+.048*s+.036*c+.217*f],
      [s*(.621+.166*c),.377+.127*c,.137+.05*s+.199*f],
      [s*(.63+.16*c),.263+.077*c,.176+.049*s+.146*f],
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
      const fold=sin(t*63+3*c+s*f+1.3*sin(t*23+3*f))
      const wrinkle=.021*elbow*fold+.018*gather*sin(t*77-4*f)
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

function limbSurface(detail,path,radii,folds=0,thickness=1){
  const spline=new T.CatmullRomCurve3(path.map(vec))
  const rows=64*detail
  const frames=spline.computeFrenetFrames(rows,false)
  return surface(32*detail,rows,(a,t)=>{
    const k=Math.round(t*rows)
    const i=Math.min(radii.length-2,Math.floor(t*(radii.length-1)))
    const r=T.MathUtils.lerp(radii[i],radii[i+1],t*(radii.length-1)-i)
      *(1+folds*(sin(32*t+6*sin(a+4*t))+sin(22*t-a*2)*.55))
    const p=spline.getPointAt(t)
    const axis=p.y
    p.addScaledVector(frames.normals[k],r*cos(a)).addScaledVector(frames.binormals[k],-r*sin(a))
    p.y=axis+(p.y-axis)*thickness
    return [p.x,p.y,p.z]
  })
}

export function seatedBody(side,mark,front,portrait,mobile){
  const detail=mobile?.5:1
  const sphere=new T.SphereGeometry(1,32*detail,24*detail)
  function ellipsoid(parent,m,at,x,y,z){
    const item=mesh(parent,sphere,m,at)
    item.scale.set(x,y,z)
    return item
  }
  function limb(parent,m,...args){
    return mesh(parent,limbSurface(detail,...args),m)
  }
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
  const hood=mesh(body,hoodSurface(detail),material([-1,0,0],'hood'))
  // Anchor the nod to the centre of the last ring inside the collar.
  const [row,,back,frontEdge]=hoodRows.at(-1)
  hood.pivot=new T.Vector3(0,(360-row)/hoodScale,((back+frontEdge)/2-413)/hoodScale)
  glasses(hood)
  headphones(hood,mark)
  mesh(body,hoodDrape(detail),material([-1,0,0],'drape'))
  const fabric=material([-1,0,0],'shirt'),sleeve=material([-1,0,0],'sleeve'),black=material([.022,.024,.019])
  const panel=material([.07,.08,.073])
  const tone=[.72,.426,.17],skin=material(tone,'hands'),sole=material([.34,.39,.42])
  const palm=material(tone,'hands',1.1),knuckles=material(tone,'hands',.44)
  const bezel=new T.MeshBasicMaterial({color:0xc1ff0a})
  for(const face of [-1,1])mesh(body,torsoPanel(face,detail),fabric)
  ellipsoid(body,black,[0,-.535,.02],.54,.256,.347)
  const fingers=[]
  for(const s of [-1,1]){
    const z=.45+s*.023
    const string=cord(body,panel,[[s*.22,.795,z-.064],[s*.22,.64,z+.023],
      [s*.229,.47,z+.052],[s*.234,.294,z+.069]],.012)
    mesh(string,new T.CylinderGeometry(.013,.012,.045,16),bezel,[s*.234,.29,z+.069])
    const wrist=[s*.33,.127,.925]
    mesh(body,sleeveSurface(s,wrist,detail),sleeve)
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
