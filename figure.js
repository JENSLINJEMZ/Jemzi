import * as T from 'three'
import {smooth} from './display.js'
import {seatedBody} from './seated.js'

// The opening lens fits this same head to the cover, independent of body scale.
export const portraitSize=1.15

export function figure(room,art,turn,shirt,center){
  const portrait={value:new T.Vector4()}
  const {body,rear,reveal,clock,lift}=seatedBody(turn,shirt,portrait)
  const trail=Array.from({length:7},()=>new T.Vector2())
  const uniforms={
    trail:{value:trail},time:clock,reveal,turn:{value:new T.Vector2()},
    ratio:{value:1},resolution:{value:1},influence:{value:0},
    art:{value:art},width:{value:portraitSize},distanceToEye:{value:1}
  }
  const face=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time, ratio, resolution, influence, reveal;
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
        // Float just the two existing strings of digits on the shirt.
        float column=q.x<0.?-.257:.274;
        float thread=(1.-smoothstep(.006,.028,abs(q.x-column)))*smoothstep(.305,.35,-q.y);
        q.y+=thread*.008*sin(.92*time+column*6.);
        tint*=1.+thread*.16*sin(1.23*time+q.y*34.+column*7.);
        vec2 head=(q-vec2(0.,.095))*vec2(3.35,2.8);
        float z=.18*exp(-dot(head,head))+.032*exp(-dot(q,q)*120.);
        // Keep the collar in front of the solid shirt even on the first scroll tick.
        z+=.29*smoothstep(.16,.38,-q.y);
        // Undo perspective at the opening camera, retaining depth for the turn.
        vec3 v=vec3(q*width*(1.-z/distanceToEye),z);
        v.xy+=z*(turn-vec2(.08,.13))*.28*(1.-smoothstep(.16,.33,-q.y));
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
        flow*=influence*(1.-reveal*smoothstep(.245,.41,-q.y))/(1.+length(flow)*4.);
        float wave=length(flow)*4.;
        flow+=.24*vec2(-flow.y,flow.x)*sin(15.*screen.y+5.*screen.x+v.z+time);
        vec2 jitter=vec2(sin(seed*734.+time),cos(seed*665.+time));
        float spacing=.5*resolution*projectionMatrix[1][1]*width/((-mv.z+z)*float(samples));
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
  face.geometry.setDrawRange(0,Math.floor(art.image.naturalWidth/2)**2)
  face.frustumCulled=false
  face.position.copy(center)
  room.add(face,body)
  let last=-1
  return (p,x,y,time,renderer,pointer,eye,rise)=>{
    const breath=Math.sin(time*1.36)*.009
    // The monitor occludes the entire head before the camera reaches its back.
    const front=p<5
    face.visible=front
    body.visible=p>0&&p<21
    clock.value=time
    lift.value=breath+rise*.45
    reveal.value=smooth(p,.15,2.4)
    rear.visible=!front
    rear.position.set(0,center.y-.022+breath,.135)
    rear.rotation.x=.035+.012*Math.sin(time*.79)
    if(!front){portrait.value.w=0;last=-1;return}

    // Preserve the original projection and every particle ID as the dolly rises.
    face.position.y=center.y+breath+rise
    portrait.value.set(center.x,face.position.y,center.z,portraitSize)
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
