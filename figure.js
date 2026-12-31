import * as T from 'three'
import {smooth} from './display.js'
import {seatedBody} from './seated.js'

// The opening lens fits this same head to the cover, independent of body scale.
export const portraitSize=1.15

// Use the same moving edge for the particle shoulders and the fabric beneath them.
const neckline=`
  uniform float reveal;
  float fabricAt(float row){
    float delay=.55*smoothstep(430.,1300.,row);
    return smoothstep(406.,438.,row)*smoothstep(delay,delay+.45,reveal);
  }`

// The jaw in the 1086 × 1448 reference meets the portrait at y=425.
function frontShirt(front,uniforms){
  const geo=new T.PlaneGeometry(1,1,96,96)
  const {position,uv}=geo.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)*.73
    uv.setY(i,v)
    const x=(u*1086-554)/580,y=(300-(1-v)*1448)/580
    const chest=Math.sqrt(Math.max(0,1-(x/.49)**2))
    const sleeve=Math.sqrt(Math.max(0,1-((Math.abs(x)-.56)/.17)**2))
    const z=(.19*chest+.145*sleeve-.12)*smooth(-y,.24,.68)
    position.setXYZ(i,x*portraitSize,y*portraitSize,z)
  }
  return new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{front:{value:front},reveal:uniforms.reveal,time:uniforms.time,turn:uniforms.turn,distanceToEye:uniforms.distanceToEye},
    vertexShader:`
      uniform float distanceToEye;
      uniform vec2 turn;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 v=position;
        v.xy*=1.-v.z/distanceToEye;
        v.xy+=v.z*(turn-vec2(.08,.13))*.16;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      ${neckline}
      uniform sampler2D front;
      uniform float time;
      varying vec2 st;
      void main(){
        vec2 px=(vec2(st.x,1.-st.y))*vec2(1086.,1448.);
        vec2 digits=px.y<730.?vec2(496.,608.):vec2(428.,685.);
        float lane=min(abs(px.x-digits.x),abs(px.x-digits.y));
        float drift=(1.-smoothstep(7.,19.,lane))*(1.-smoothstep(28.,72.,abs(px.y-(px.y<730.?604.:837.))));
        vec2 coord=st+vec2(0.,drift*.004*sin(time*.82+step(550.,px.x)*3.));
        vec3 ink=texture2D(front,coord).rgb;
        if(ink.g<.009)discard;
        gl_FragColor=vec4(ink*fabricAt(px.y),1.);
      }`
  }))
}

export function figure(room,art,turn,shirt,center,frontArt){
  const {body,rear,clock,lift}=seatedBody(turn,shirt)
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
        // Settle the wider particle shoulders onto the shirt seam before it lights up.
        float settle=smoothstep(0.,.18,reveal)*smoothstep(.155,.235,-q.y);
        q.x*=1.-.055*settle;
        float shoulder=smoothstep(.06,.18,abs(q.x))*(1.-smoothstep(.21,.38,abs(q.x)));
        q.y-=(.028+.033*q.x)*settle*shoulder;
        tint*=1.-fabricAt(300.-q.y*580.);
        vec2 head=(q-vec2(0.,.095))*vec2(3.35,2.8);
        float z=.18*exp(-dot(head,head))+.032*exp(-dot(q,q)*120.);
        // Undo perspective at the opening camera, retaining depth for the turn.
        vec3 v=vec3(q*width*(1.-z/distanceToEye),z);
        v.xy+=z*(turn-vec2(.08,.13))*.28*(1.-smoothstep(.13,.21,-q.y));
        float seed=fract(sin(dot(q,vec2(33.,16.)))*5286.);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        vec4 clip=projectionMatrix*mv;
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
        float spacing=.5*resolution*projectionMatrix[1][1]*width/(distanceToEye*float(samples));
        gl_PointSize=2.*max(1.,spacing);
        tint*=min(spacing*spacing,1.)*(1.18+wave*.4);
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
  const garment=frontShirt(frontArt,uniforms)
  face.add(garment)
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
    rear.position.set(0,center.y-.022+breath,.135)
    rear.rotation.x=.035+.012*Math.sin(time*.79)
    if(!front){last=-1;return}

    uniforms.reveal.value=smooth(p,.08,2.45)
    garment.visible=uniforms.reveal.value>0
    // Pull back along the sightline so the desk stays in front of the waist.
    const pull=smooth(p,.4,3.6)
    face.position.copy(center)
    face.position.y+=breath+.235*pull
    face.position.lerp(eye,-.59*pull)
    face.lookAt(eye)
    uniforms.distanceToEye.value=eye.distanceTo(face.position)
    uniforms.turn.value.set(x*.96+.08+.035*Math.sin(time*.79),.13+y*.45)
    trail[0].set(pointer.x*2,-pointer.y*2)
    const dt=time-last
    last=time
    const follow=dt<0||dt>.25||pointer.active<.001?1:1-Math.exp(-dt*15)
    for(let i=1;i<trail.length;i++)trail[i].lerp(trail[i-1],follow)
    uniforms.ratio.value=renderer.domElement.width/renderer.domElement.height
    uniforms.resolution.value=renderer.domElement.height
    uniforms.influence.value=pointer.active*(1-smooth(p,2.6,4.4))
  }
}
