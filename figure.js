import * as T from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { smooth } from './display.js'
import portrait from './portrait.points?url&inline'

// Six bytes per point, with the surface normal following the position.
export function figure(room,suit,art,eye,center){
  const data=atob(portrait.slice(portrait.indexOf(',')+1))
  const bytes=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
  const buffer=new T.InterleavedBuffer(bytes,6)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0))
  geo.setAttribute('surface',new T.InterleavedBufferAttribute(buffer,3,3))
  const trail=Array.from({length:7},()=>new T.Vector2())
  const uniforms={
    trail:{value:trail},time:{value:0},turn:{value:new T.Vector2()},
    ratio:{value:1},resolution:{value:1},influence:{value:0},bodyFade:{value:0},
    art:{value:art},width:{value:0},distanceToEye:{value:eye.distanceTo(center)}
  }
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 surface;
      uniform float time, ratio, resolution, influence, bodyFade;
      #ifdef PORTRAIT
      uniform sampler2D art;
      uniform float width, distanceToEye;
      #endif
      uniform vec2 trail[7],turn;
      varying vec3 tint;
      varying float alpha;
      mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        #ifdef PORTRAIT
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
        float seed=fract(sin(dot(q,vec2(33.,16.)))*5286.);
        #else
        float seed=fract(sin(dot(position,vec3(1.32,5.014,3.8)))*1234.5);
        #ifdef SUIT
        vec3 v=position;
        vec3 n=surface;
        #else
        vec3 v=(position-128.)*.0315;
        v.x*=1.+.5*smoothstep(.2,3.,-v.y);
        vec3 n=normalize(surface-127.);
        float neck=smoothstep(-2.,.1,v.y);
        v.y+=.75;
        v.yz=spin(turn.y*neck)*v.yz;
        v.xz=spin(turn.x*neck)*v.xz;
        n.yz=spin(turn.y*neck)*n.yz;
        n.xz=spin(turn.x*neck)*n.xz;
        v.y-=.75;
        v+=n*(.012*sin(14.*v.y+time*2.)+.008*seed);
        #endif
        #endif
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
        #ifdef PORTRAIT
        float spacing=.5*resolution*projectionMatrix[1][1]*width/((-mv.z+z)*float(samples));
        gl_PointSize=2.*max(1.,spacing);
        tint*=min(spacing*spacing,1.)*(1.18+wave*.4);
        clip.xy+=clip.w*(flow+jitter*wave*.009)/aspect;
        #else
        float edge=1.-smoothstep(-3.55,-1.9,v.y);
        #ifdef SUIT
        edge=.35;
        #endif
        float loose=edge*edge*.24+float(seed>.981)*.17;
        clip.xy+=clip.w*(flow+jitter*(wave*.009+loose*seed*seed))/aspect;
        float size=resolution*projectionMatrix[1][1]/max(.4,-mv.z);
        gl_PointSize=clamp(size*(.00204+seed*.00086+wave*.0008),1.,4.8);
        vec3 normal=normalize(normalMatrix*n);
        float face=dot(normal,normalize(-mv.xyz));
        float light=max(0.,dot(normal,normalize(vec3(-.68,.88,.74))));
        float rim=pow(1.-abs(face),2.);
        float glow=(.19+light*.92+rim*.38+wave*.5)*(.58+seed*.75);
        tint=mix(vec3(.44,.86,.04),vec3(.9,1.,.68),light*.83+wave*.5);
        alpha=glow*smoothstep(-.12,.23,face)*(1.-edge*.93)*(1.-loose);
        #ifdef SUIT
        gl_PointSize=clamp(size*.007,1.,3.);
        // Reveal the collar last so it never shines through the chin.
        float collar=(1.-smoothstep(.24,.54,abs(v.x)))*smoothstep(.3,.58,v.y);
        alpha*=.62*smoothstep(collar,collar+1.,bodyFade);
        #endif
        #endif
        gl_Position=clip;
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float alpha;
      void main(){
        #ifdef PORTRAIT
        // Bilinear weights keep the dot pattern stable between screen pixels.
        vec2 weight=1.-abs(gl_PointCoord*2.-1.);
        gl_FragColor=vec4(tint,weight.x*weight.y);
        #else
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.24,.53,d)));
        #endif
      }`
  }))
  points.frustumCulled=false
  points.scale.setScalar(.174)
  points.rotation.y=Math.PI
  const face=new T.Points(new T.BufferGeometry(),points.material.clone())
  // Each vertex samples one pixel of the first half-size mip level.
  face.geometry.setDrawRange(0,Math.floor(art.image.naturalWidth/2)**2)
  face.material.defines={PORTRAIT:1}
  face.material.uniforms=uniforms
  face.frustumCulled=false
  face.position.copy(center)
  face.lookAt(eye)
  // Share the cursor field across the face, sleeves and hands.
  const positions=[],normals=[],v=new T.Vector3(),n=new T.Vector3()
  for(const part of suit){
    part.removeFromParent()
    part.updateMatrix()
    const transform=new T.Matrix3().getNormalMatrix(part.matrix)
    const surface=new MeshSurfaceSampler(part).build()
    const count=part===suit[0]?13500:part.geometry.type==='TubeGeometry'?10400:part.scale.x>.1?1550:460
    for(let i=0;i<count;i++){
      surface.sample(v,n)
      n.applyNormalMatrix(transform)
      v.applyMatrix4(part.matrix).addScaledVector(n,.005)
      positions.push(v.x,v.y,v.z)
      normals.push(n.x,n.y,n.z)
    }
  }
  const body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  body.setAttribute('surface',new T.Float32BufferAttribute(normals,3))
  const shader=points.material.clone()
  shader.defines={SUIT:1}
  shader.uniforms=uniforms
  const sleeves=new T.Points(body,shader)
  room.add(face,points,sleeves)
  let last=-1
  return (p,x,y,time,renderer,pointer,portraitWidth)=>{
    const home=1-smooth(p,0,8)
    // The monitor hides the handoff from the portrait to the rear scan.
    face.visible=p<5
    uniforms.width.value=portraitWidth
    face.position.y=center.y+.08*smooth(p,.8,3)+Math.sin(time*1.36)*.009
    points.visible=p>=5&&p<22
    sleeves.visible=p>.8&&p<22
    uniforms.bodyFade.value=(p-.8)/2.2
    points.position.set(0,1.196+Math.sin(time*1.36)*.009,2.27)
    uniforms.time.value=time
    uniforms.turn.value.set(x*(.38+.58*home)+.08*home+.035*Math.sin(time*.79),.13+y*(.21+.24*home))
    trail[0].set(pointer.x*2,-pointer.y*2)
    const dt=time-last
    last=time
    const follow=dt<0||dt>.25||pointer.active<.001?1:1-Math.exp(-dt*15)
    for(let i=1;i<trail.length;i++)trail[i].lerp(trail[i-1],follow)
    uniforms.ratio.value=innerWidth/innerHeight
    uniforms.resolution.value=renderer.domElement.height
    uniforms.influence.value=pointer.active*(1-smooth(p,18,22))
  }
}
