import * as T from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { smooth } from './display.js'
import portrait from './portrait.points?url&inline'

// Six bytes per point, with the surface normal following the position.
export function figure(room,suit){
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
    ratio:{value:1},resolution:{value:1},influence:{value:0}
  }
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 surface;
      uniform float time, ratio, resolution, influence;
      uniform vec2 trail[7],turn;
      varying vec3 tint;
      varying float alpha;
      mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        #ifdef SUIT
        vec3 v=position;
        vec3 n=surface;
        #else
        vec3 v=(position-128.)*.0315;
        v.x*=1.+.5*smoothstep(.2,3.,-v.y);
        vec3 n=normalize(surface-127.);
        #endif
        float seed=fract(sin(dot(position,vec3(1.32,5.014,3.8)))*1234.5);
        #ifndef SUIT
        float neck=smoothstep(-2.,.1,v.y);
        v.y+=.75;
        v.yz=spin(turn.y*neck)*v.yz;
        v.xz=spin(turn.x*neck)*v.xz;
        n.yz=spin(turn.y*neck)*n.yz;
        n.xz=spin(turn.x*neck)*n.xz;
        v.y-=.75;
        v+=n*(.012*sin(14.*v.y+time*2.)+.008*seed);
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
        float edge=1.-smoothstep(-3.55,-1.9,v.y);
        #ifdef SUIT
        edge=.35;
        #endif
        float loose=edge*edge*.24+float(seed>.981)*.17;
        vec2 jitter=vec2(sin(seed*734.+time),cos(seed*665.+time));
        clip.xy+=clip.w*(flow+jitter*(wave*.009+loose*seed*seed))/aspect;
        gl_Position=clip;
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
        alpha*=.62;
        #endif
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.24,.53,d)));
      }`
  }))
  points.frustumCulled=false
  points.scale.setScalar(.174)
  points.rotation.y=Math.PI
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
  room.add(points,sleeves)
  let last=-1
  return (p,x,y,time,renderer,pointer)=>{
    const home=1-smooth(p,0,8)
    points.visible=sleeves.visible=p<22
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
