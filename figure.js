import * as T from 'three'
import {smooth} from './display.js'
import {model,selected} from './model.js'

export function figure(room,maps,eye,center){
  const art=maps.front
  const {body,head,headLevel,bodyLevel}=model(maps,selected)
  body.position.z=2.48
  body.rotation.y=Math.PI
  const trail=Array.from({length:7},()=>new T.Vector2())
  const uniforms={
    trail:{value:trail},time:{value:0},turn:{value:new T.Vector2()},
    ratio:{value:1},resolution:{value:1},influence:{value:0},opacity:{value:0},
    art:{value:art},width:{value:0},distanceToEye:{value:eye.distanceTo(center)},scale:{value:1}
  }
  const face=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time, ratio, resolution, influence, opacity;
      uniform sampler2D art;
      uniform float width, distanceToEye, scale;
      uniform vec2 trail[7],turn;
      varying vec3 tint;
      void main(){
        int samples=textureSize(art,1).x;
        ivec2 pixel=ivec2(gl_VertexID%samples,gl_VertexID/samples);
        vec2 uv=(vec2(pixel)+.5)/float(samples);
        tint=texelFetch(art,pixel,1).rgb;
        if(tint.g<.035){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        vec2 q=uv-.5;
        vec2 head=(q-vec2(0.,.095))*vec2(3.35,2.8);
        float z=.18*exp(-dot(head,head))+.032*exp(-dot(q,q)*120.);
        // Undo perspective at the opening camera, retaining depth for the turn.
        vec3 v=vec3(q*width*(1.-z/distanceToEye),z);
        v.xy+=z*(turn-vec2(.08,.13))*.28;
        // Settle the portrait onto the cheek and nose contours before fading.
        float radius=.352+.104*smoothstep(.075,.21,q.y);
        float depth=.302*(1.-smoothstep(0.,radius,abs(q.x)));
        depth+=.061*exp(-dot(q*vec2(17.,22.),q*vec2(17.,22.)));
        v=mix(v,vec3(q+vec2(.002,0.),depth)*scale,1.-smoothstep(.63,1.,opacity));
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
        flow*=influence/(1.+length(flow)*4.);
        float wave=length(flow)*4.;
        flow+=.24*vec2(-flow.y,flow.x)*sin(15.*screen.y+5.*screen.x+v.z+time);
        vec2 jitter=vec2(sin(seed*734.+time),cos(seed*665.+time));
        float spacing=.5*resolution*projectionMatrix[1][1]*width/((-mv.z+z)*float(samples));
        gl_PointSize=2.*max(1.,spacing);
        float neckline=smoothstep(.12,.3,-q.y);
        tint*=mix(opacity,pow(opacity,4.),neckline)*min(spacing*spacing,1.)*(1.18+wave*.4);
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
  face.lookAt(eye)
  const opening=face.quaternion.clone()
  room.add(face,body)
  let last=-1
  return (p,x,y,time,renderer,pointer,portraitWidth)=>{
    const fade=smooth(p,.04,1.14),settle=smooth(p,1.2,3.5)
    const breath=Math.sin(time*1.36)*.008
    body.visible=p>0&&p<21
    bodyLevel.value=smooth(p,0,.82)
    headLevel.value=fade
    // Match the opening crop, then keep the skull rigid throughout the orbit.
    const span=T.MathUtils.lerp(portraitWidth,1.63,fade)
    const lift=.076*smooth(p,.9,2.75)*(1-smooth(p,3.75,5.3))
    head.position.set(0,1.29+breath-.025*settle+lift,.21-.066*settle)
    head.scale.setScalar(span/(1+.257*span/uniforms.distanceToEye.value))
    const glance=smooth(p,14.4,16.2)*(1-smooth(p,17,18.5))
    head.rotation.set(-.098-.14*smooth(p,.9,2.5)+.28*smooth(p,3.6,5.7)+.013*Math.sin(time*.79),
      .23*(1-settle)-.69*glance-.05*x,0,'YXZ')
    face.visible=fade<1
    if(!face.visible){last=-1;return}
    face.position.y=head.position.y
    head.getWorldQuaternion(face.quaternion).slerp(opening,1-smooth(fade,0,.37))
    uniforms.scale.value=head.scale.x
    uniforms.opacity.value=1-fade
    uniforms.width.value=span
    uniforms.time.value=time
    uniforms.turn.value.set(x*.96+.08+.035*Math.sin(time*.79),.13+y*.45)
    trail[0].set(pointer.x*2,-pointer.y*2)
    const dt=time-last
    last=time
    const follow=dt<0||dt>.25||pointer.active<.001?1:1-Math.exp(-dt*15)
    for(let i=1;i<trail.length;i++)trail[i].lerp(trail[i-1],follow)
    uniforms.ratio.value=innerWidth/innerHeight
    uniforms.resolution.value=renderer.domElement.height
    uniforms.influence.value=pointer.active*(1-fade)
  }
}
