import * as T from 'three'
import {smooth} from './display.js'
import {seatedBody} from './seated.js'

// The opening lens fits this same head to the cover, independent of body scale.
export const portraitSize=1.15
// In front.png the keyboard spans x=302..940, with the mouse centred at x=176.
const deskScale=1.08
export const keyboardScale=638*portraitSize/636*deskScale/1.7

// Use the same moving edge for the particle shoulders and the fabric beneath them.
const neckline=`
  uniform float reveal;
  float fabricAt(float row){
    float delay=.55*smoothstep(470.,1080.,row);
    return smoothstep(438.,478.,row)*smoothstep(delay,delay+.45,reveal);
  }`

// Register the seated reference at the jaw, with forearms reaching forward to the keys.
function typingPose(front,uniforms){
  const geo=new T.PlaneGeometry(1,1,192,144)
  const {position,uv}=geo.attributes
  // Contact points on the home row, ordered by keystroke rather than hand.
  const fingers=[558,720,493,758,531,688,448,794]
  const press=new T.BufferAttribute(new Float32Array(position.count*2),2)
  geo.setAttribute('press',press)
  for(let i=0;i<position.count;i++){
    let u=uv.getX(i),v=uv.getY(i)*.66
    // Extend only the outer strip so the tabletop fills wide and tall frames.
    if(u===0||u===1)u+=u===0?-2:2
    if(v===0)v=-1
    uv.setXY(i,u,v)
    const row=(1-v)*1254
    const x=(u*1254-635)/636,y=(335-row)/636
    const chest=Math.sqrt(Math.max(0,1-(x/.49)**2))
    const sleeve=Math.sqrt(Math.max(0,1-((Math.abs(x)-.58)/.19)**2))
    const torso=(.19*chest+.145*sleeve-.12)*smooth(-y,.24,.68)
    const z=T.MathUtils.lerp(torso,.34,smooth(row,875,1066))+.32*smooth(row,1066,1254)
    // Widen the desk and the fingertips together, anchored at the wrists.
    const scale=1+(deskScale-1)*smooth(row,966,1096)
    position.setXYZ(i,x*portraitSize*scale,(y-(scale-1)*Math.max(0,row-1066)/636)*portraitSize,z)
    if(row>995&&row<1132){
      const tip=u*1254+Math.sign(x)*Math.min(0,row-1103)*.52
      const bend=smooth(row,995,1090)*(1-smooth(row,1108,1132))
      for(let k=0;k<fingers.length;k++){
        const d=Math.abs(tip-fingers[k])
        if(d<17)press.setXY(i,k,bend*(1-smooth(d,6,17)))
      }
    }
  }
  return new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{front:{value:front},reveal:uniforms.reveal,time:uniforms.time,turn:uniforms.turn,distanceToEye:uniforms.distanceToEye},
    vertexShader:`
      uniform float distanceToEye,time;
      uniform vec2 turn;
      attribute vec2 press;
      varying float tap;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 v=position;
        v.xy*=1.-v.z/distanceToEye;
        v.xy+=v.z*(turn-vec2(.08,.13))*.16*smoothstep(.19,.38,uv.y);
        float beat=time*5.5+.25*sin(time*3.);
        tap=press.y*(1.-smoothstep(0.,.65,abs(mod(beat-press.x,10.)-1.)));
        v.y-=tap*.012;
        v.z-=tap*.004;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      ${neckline}
      uniform sampler2D front;
      uniform float time;
      varying float tap;
      varying vec2 st;
      void main(){
        vec2 px=vec2(st.x,1.-st.y)*1254.;
        vec2 digits=px.y<765.?vec2(578.,699.):vec2(502.,782.);
        float lane=min(abs(px.x-digits.x),abs(px.x-digits.y));
        float drift=(1.-smoothstep(7.,19.,lane))*(1.-smoothstep(32.,76.,abs(px.y-(px.y<765.?655.:868.))));
        vec2 coord=st+vec2(0.,drift*.004*sin(time*.82+step(635.,px.x)*3.));
        vec3 ink=texture2D(front,coord).rgb;
        if(px.y<1066.&&ink.g<.009)discard;
        if(px.y>1066.){
          float side=max(0.,abs(px.x-627.)-505.);
          float glow=exp(-.003*side-.009*(px.y-1066.));
          vec3 desk=vec3(.014,.017,.012)+vec3(.108,.117,.017)*glow;
          ink=mix(ink,desk,smoothstep(0.,75.,max(side,px.y-1179.)));
          ink+=vec3(.27,.35,.02)*tap*smoothstep(1098.,1112.,px.y);
        }
        gl_FragColor=vec4(ink*fabricAt(px.y),1.);
      }`
  }))
}

export function figure(room,art,center,frontArt,sideArt,mark,mask,mobile){
  const {body,hood,clock,lift,fingers}=seatedBody(sideArt,mark,frontArt,mask,mobile)
  const trail=Array.from({length:7},()=>new T.Vector2())
  const uniforms={
    trail:{value:trail},time:clock,turn:{value:new T.Vector2()},reveal:{value:0},
    ratio:{value:1},resolution:{value:1},influence:{value:0},
    art:{value:art},width:{value:portraitSize},distanceToEye:{value:1}
  }
  const face=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      ${neckline}
      uniform float time, ratio, resolution, influence;
      uniform sampler2D art;
      uniform float width, distanceToEye;
      uniform vec2 trail[7],turn;
      varying vec3 tint;
      void main(){
        int samples=textureSize(art,1).x;
        ivec2 pixel=ivec2(gl_VertexID%samples,gl_VertexID/samples);
        vec2 uv=(vec2(pixel)+.5)/float(samples);
        tint=texelFetch(art,pixel,1).rgb;
        if(tint.g<.035){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        vec2 q=uv-.5;
        // Align the two columns of shoulder digits as the sleeves appear.
        q.x*=1.-.06*smoothstep(.25,.35,-q.y)*smoothstep(0.,.17,reveal);
        tint*=1.-fabricAt(335.-q.y*636.);
        vec2 head=(q-vec2(0.,.095))*vec2(3.35,2.8);
        float z=.18*exp(-dot(head,head))+.032*exp(-dot(q,q)*120.);
        // Undo perspective at the opening camera, retaining depth for the turn.
        vec3 v=vec3(q*width*(1.-z/distanceToEye),z);
        v.xy+=z*(turn-vec2(.08,.13))*.28*(1.-smoothstep(.13,.21,-q.y));
        float seed=fract(sin(dot(q,vec2(33.,16.)))*5286.);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        vec4 clip=projectionMatrix*mv;
        float spacing=.5*resolution*projectionMatrix[1][1]*width/(distanceToEye*float(samples));
        gl_PointSize=2.*max(1.,spacing);
        tint*=min(spacing*spacing,1.);
        if(influence<.001){
          tint*=1.18;
          gl_Position=clip;
          return;
        }
        vec2 aspect=vec2(ratio,1.);
        vec2 screen=clip.xy/clip.w*aspect;
        vec2 flow=vec2(0.);
        // A delayed counter-motion pulls the surface back after each sweep.
        for(int i=0;i<6;i++){
          vec2 drag=(trail[i]-trail[i+1])*aspect;
          vec2 d=screen-trail[i+1]*aspect-.4*drag;
          d+=.027*sin(17.*d.yx+v.z*2.+time);
          float weight=exp(-dot(d,d)*16.);
          flow+=weight*drag*(i<3?.72:-.33);
        }
        flow*=influence*(1.-smoothstep(.13,.21,-q.y))/(1.+length(flow)*4.);
        float wave=length(flow)*4.;
        flow+=.24*vec2(-flow.y,flow.x)*sin(15.*screen.y+5.*screen.x+v.z+time);
        vec2 jitter=vec2(sin(seed*734.+time),cos(seed*665.+time));
        tint*=1.18+wave*.4;
        clip.xy+=clip.w*(flow+jitter*wave*.009)/aspect;
        gl_Position=clip;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        // Bilinear weights keep the dot pattern stable between screen pixels.
        vec2 weight=1.-abs(gl_PointCoord*2.-1.);
        gl_FragColor=vec4(tint,weight.x*weight.y);
      }`
  }))
  // Each vertex samples one pixel of the first half-size mip level.
  const samples=Math.floor(art.image.naturalWidth/2)
  face.geometry.setDrawRange(0,samples*samples)
  const pose=typingPose(frontArt,uniforms)
  face.add(pose)
  face.frustumCulled=false
  face.position.copy(center)
  room.add(face,body)
  let last=-1
  return (p,x,y,time,renderer,pointer,eye)=>{
    const breath=Math.sin(time*1.36)*.009
    // The monitor occludes the entire head before the camera reaches its back.
    const front=p<5
    face.visible=front
    body.visible=!front&&p<21
    clock.value=time
    lift.value=breath
    hood.rotation.x=.023+.014*Math.sin(time*.79)
    hood.position.set(0,.816-hood.pivot.y+breath,.166-hood.pivot.z+.5*breath)
    if(body.visible){
      const beat=time*5.5+.25*Math.sin(time*3)
      fingers.forEach((digit,i)=>{
        const phase=(beat+10-i)%10
        digit.rotation.x=.075*(1-smooth(Math.abs(phase-1),0,.65))
      })
    }
    if(!front){last=-1;return}

    uniforms.reveal.value=smooth(p,.08,2.45)
    pose.visible=uniforms.reveal.value>0
    // Frame both hands before the monitor covers the keyboard.
    const pull=smooth(p,.4,3.6)
    const aspect=renderer.domElement.width/renderer.domElement.height
    const frame=smooth(aspect,.6,1.42)*smooth(p,1.4,2.75)*(1-smooth(p,2.75,3.6))
    face.position.copy(center)
    face.position.y+=breath*(1-pull)+.14*pull+.16*frame
    face.position.lerp(eye,-.35*pull-.42*frame)
    face.lookAt(eye)
    uniforms.distanceToEye.value=eye.distanceTo(face.position)
    uniforms.turn.value.set(x*.96+.08+.035*Math.sin(time*.79),.13+y*.45)
    trail[0].set(pointer.x*2,-pointer.y*2)
    const dt=time-last
    last=time
    const follow=dt<0||dt>.25||pointer.active<.001?1:1-Math.exp(-dt*15)
    for(let i=1;i<trail.length;i++)trail[i].lerp(trail[i-1],follow)
    uniforms.ratio.value=aspect
    uniforms.resolution.value=renderer.domElement.height
    uniforms.influence.value=pointer.active*(1-smooth(p,2.6,4.4))
  }
}
