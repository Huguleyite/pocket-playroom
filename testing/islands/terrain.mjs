import * as THREE from './vendor/three.module.min.js';

function roundedShape(size,radius){
  const s=new THREE.Shape(),h=size/2,r=radius;
  s.moveTo(-h+r,-h);s.lineTo(h-r,-h);s.quadraticCurveTo(h,-h,h,-h+r);s.lineTo(h,h-r);s.quadraticCurveTo(h,h,h-r,h);s.lineTo(-h+r,h);s.quadraticCurveTo(-h,h,-h,h-r);s.lineTo(-h,-h+r);s.quadraticCurveTo(-h,-h,-h+r,-h);return s;
}
function slabGeometry(height=.22){const g=new THREE.ExtrudeGeometry(roundedShape(.89,.055),{depth:height,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:3,steps:1,curveSegments:6});g.rotateX(-Math.PI/2);return g;}
function contourTexture(classic,variant=0){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');
  ctx.fillStyle=classic?'#dcd4ad':'#40bd9b';ctx.fillRect(0,0,256,256);
  // A warped height field, quantized into contour bands, creates actual maps
  // rather than painting a screenshot of the target interface on the board.
  const image=ctx.getImageData(0,0,256,256),pixels=image.data;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=x/256,v=y/256,a=u*6+variant*1.3,b=v*5-variant*.8;
    const f=Math.sin(a+Math.cos(b)*.7)+Math.cos(b*.9+Math.sin(a*.8))*.65;
    const contour=Math.abs((f*1.65-Math.floor(f*1.65))-.5),line=contour<.025,shine=contour>.46;
    const i=(y*256+x)*4,noise=Math.sin(x*11+y*17)*1.5;
    const base=classic?[224,215,177]:[43,175,125];
    for(let c=0;c<3;c++)pixels[i+c]=base[c]+f*7+noise+(line?-35:shine?16:0);
    pixels[i+3]=255;
  }
  ctx.putImageData(image,0,0);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
const waterVertex=`
uniform float uTime;
varying vec2 vWorld;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
float waveHeight(vec2 p,float t){
  return sin(p.y*11.0+sin(p.x*3.0)*.7-t*.95)*.009
    +sin(p.y*19.0+p.x*2.0-t*1.35)*.004
    +sin(p.x*22.0-p.y*13.0-t*2.0)*.002;
}
void main(){
  vUv=uv;vec4 world=modelMatrix*vec4(position,1.0);vWorld=world.xz;
  float h=waveHeight(world.xz,uTime),e=.02;
  float dx=(waveHeight(world.xz+vec2(e,0.0),uTime)-waveHeight(world.xz-vec2(e,0.0),uTime))/(2.0*e);
  float dz=(waveHeight(world.xz+vec2(0.0,e),uTime)-waveHeight(world.xz-vec2(0.0,e),uTime))/(2.0*e);
  world.y+=h;vNormal=normalize(vec3(-dx,1.0,-dz));vView=cameraPosition-world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const waterFragment=`
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uLight;
varying vec2 vWorld;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main(){
  vec2 p=vWorld;vec3 N=normalize(vNormal),V=normalize(vView);
  vec3 light=normalize(vec3(-.35,1.0,.62)),H=normalize(light+V);
  float broad=pow(max(dot(N,H),0.0),18.0),spark=pow(max(dot(N,H),0.0),170.0);
  float swell=sin(p.y*11.0+sin(p.x*3.0)*.7-uTime*.95);
  float fine=sin(p.x*12.0+p.y*21.0-uTime*2.0+sin(p.x*6.0)*.32);
  float ripples=smoothstep(.85,.99,swell)*(.34+.18*fine);
  float fresnel=pow(1.0-max(dot(N,V),0.0),3.0);
  vec3 color=mix(uDeep,uLight,.22+.055*swell+.08*broad+fresnel*.3);
  color+=vec3(.11,.26,.33)*ripples+vec3(.35,.65,.68)*spark*.32;
  // Separate parallel wavelets read as water even with motion disabled.
  float phase=p.y*18.0+sin(p.x*4.5-uTime*.25)*.65-uTime*.95;
  float wavelet=pow(max(0.0,cos(phase)),42.0);
  float breaks=smoothstep(.2,.75,sin(p.x*7.0+p.y*1.2+uTime*.13));
  color+=vec3(.08,.22,.29)*wavelet*breaks;
  float edge=smoothstep(.0,.045,min(min(vUv.x,1.0-vUv.x),min(vUv.y,1.0-vUv.y)));
  color*=mix(.72,1.0,edge);
  gl_FragColor=vec4(color,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Terrain{
  constructor(canvas,viewport,onLayout){
    this.canvas=canvas;this.viewport=viewport;this.onLayout=onLayout;this.size=6;this.board=[];this.classic=false;this.motion=true;this.dirty=true;this.groups=[];this.textures=[];this.materials=[];this.available=false;
    try{
      this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
      this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.14;
      this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-4,4,4,-4,.1,60);this.camera.position.set(0,16,9.4);this.camera.lookAt(0,.1,0);
      this.scene.add(new THREE.AmbientLight(0xccecff,.85));
      const key=new THREE.DirectionalLight(0xe4fff5,2.0);key.position.set(-4,9,3);this.scene.add(key);
      const rim=new THREE.DirectionalLight(0x2595cc,1.0);rim.position.set(3,3,-5);this.scene.add(rim);
      this.root=new THREE.Group();this.scene.add(this.root);
      this.feedbackRoot=new THREE.Group();this.scene.add(this.feedbackRoot);this.feedbackErrors=[];this.feedbackHints=[];
      this.slab=slabGeometry(.22);this.base=new THREE.BoxGeometry(.96,.08,.96);this.waterSurface=new THREE.PlaneGeometry(.91,.91,18,18);this.waterSurface.rotateX(-Math.PI/2);
      this.available=true;canvas.dataset.renderer='three-'+THREE.REVISION;this.setPalette(false);
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(viewport);
      this.previous=0;this.time=0;this.animate=this.animate.bind(this);this.raf=requestAnimationFrame(this.animate);
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.available=false;this.onFailure?.();});
    }catch(error){console.warn('3D terrain unavailable:',error.message);}
  }
  setPalette(classic){
    this.classic=classic;if(!this.available)return;
    this.materials.forEach(m=>m.dispose());this.textures.forEach(t=>t.dispose());this.textures=[];
    this.landMaterials=Array.from({length:4},(_,i)=>{
      const map=contourTexture(classic,i);this.textures.push(map);
      return new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.024,roughness:.82,metalness:.04,color:0xffffff});
    });
    this.landSide=new THREE.MeshStandardMaterial({color:classic?0x8c946f:0x187d69,roughness:.9});
    this.blankMat=new THREE.MeshStandardMaterial({color:classic?0x153b70:0x0c2031,roughness:.9,metalness:.14});
    this.waterSide=new THREE.MeshStandardMaterial({color:classic?0x063a79:0x02183f,roughness:.38,metalness:.2});
    this.rimMat=new THREE.LineBasicMaterial({color:classic?0x82b7d5:0x17677d,transparent:true,opacity:.85});
    this.seaMat=new THREE.ShaderMaterial({vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:{uTime:{value:this.time||0},uDeep:{value:new THREE.Color(classic?0x00326d:0x00185b)},uLight:{value:new THREE.Color(classic?0x318eb7:0x1a9de0)}},side:THREE.DoubleSide});
    this.foamMat=new THREE.LineBasicMaterial({color:classic?0xd4e5d8:0x8cf8eb,transparent:true,opacity:.54});
    this.errorEdge=new THREE.MeshBasicMaterial({color:0xf0a0a5,transparent:true,opacity:.92,toneMapped:false});
    this.errorHalo=new THREE.MeshBasicMaterial({color:0xe994a1,transparent:true,opacity:.12,depthWrite:false,toneMapped:false});
    this.hintEdge=new THREE.MeshBasicMaterial({color:0xef9cd5,transparent:true,opacity:.94,toneMapped:false});
    this.hintHalo=new THREE.MeshBasicMaterial({color:0xe878bd,transparent:true,opacity:.12,depthWrite:false,toneMapped:false});
    this.errorWash=new THREE.MeshBasicMaterial({color:0xff9fb6,transparent:true,opacity:.11,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});
    this.hintWash=new THREE.MeshBasicMaterial({color:0xf5aadf,transparent:true,opacity:.055,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});
    this.materials=[...this.landMaterials,this.landSide,this.blankMat,this.waterSide,this.rimMat,this.seaMat,this.foamMat,this.errorEdge,this.errorHalo,this.hintEdge,this.hintHalo,this.errorWash,this.hintWash];
    if(this.board.length)this.rebuild();
  }
  update(board,size){
    const resized=this.size!==size||this.board.length!==board.length;this.size=size;this.board=[...board];
    if(this.available){this.rebuild();if(resized)this.resize();else this.layout();}else this.layout();
  }
  clearRoot(){
    for(const child of [...this.root.children]){
      child.traverse(obj=>{if(obj.geometry&&obj.userData.ownedGeometry)obj.geometry.dispose();});this.root.remove(child);
    }
  }
  rebuild(){
    this.clearRoot();this.tileSurfaces=[];const n=this.size;
    for(let i=0;i<this.board.length;i++){
      const r=Math.floor(i/n),c=i%n,x=c-(n-1)/2,z=r-(n-1)/2,value=this.board[i],group=new THREE.Group();group.position.set(x,0,z);
      const base=new THREE.Mesh(this.base,value===1?this.landSide:value===0?this.waterSide:this.blankMat);base.position.y=-.04;group.add(base);
      if(value===1){
        const slab=new THREE.Mesh(this.slab,this.landSide);slab.position.y=.01;group.add(slab);
        const geo=new THREE.PlaneGeometry(.865,.865,20,20);geo.rotateX(-Math.PI/2);
        const vertices=geo.attributes.position;
        for(let j=0;j<vertices.count;j++){
          const px=vertices.getX(j),pz=vertices.getZ(j),fade=Math.max(0,1-Math.max(Math.abs(px),Math.abs(pz))/.435);
          const h=.278+fade*(.07+Math.sin((px+x)*3.4+Math.cos((pz+z)*3.0))*.04+Math.cos((pz+z)*4.5)*.025);
          vertices.setY(j,h);
        }
        geo.computeVertexNormals();const top=new THREE.Mesh(geo,this.landMaterials[(r+c*3)%4]);top.userData.ownedGeometry=true;group.add(top);this.tileSurfaces[i]=top;
        // The narrow, raised ledge and contour relief make land physically 3D.
        const border=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.43,.25,-.43),new THREE.Vector3(.43,.25,-.43),new THREE.Vector3(.43,.25,.43),new THREE.Vector3(-.43,.25,.43)]);
        const line=new THREE.LineLoop(border,this.foamMat);line.userData.ownedGeometry=true;group.add(line);
      }else if(value===0){
        const water=new THREE.Mesh(this.waterSurface,this.seaMat);water.position.y=.047;group.add(water);this.tileSurfaces[i]=water;
      }
      const outlineGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.48,.008,-.48),new THREE.Vector3(.48,.008,-.48),new THREE.Vector3(.48,.008,.48),new THREE.Vector3(-.48,.008,.48)]);
      const outline=new THREE.LineLoop(outlineGeo,this.rimMat);outline.userData.ownedGeometry=true;group.add(outline);this.root.add(group);
    }
    this.rebuildFeedback();this.dirty=true;this.layout();
  }
  setFeedback(errors=[],hints=[]){
    const signature=errors.join(',')+'|'+hints.join(',');
    if(signature===this.feedbackSignature)return;
    this.feedbackSignature=signature;this.feedbackErrors=[...errors];this.feedbackHints=[...hints];
    if(this.available)this.rebuildFeedback();
  }
  clearFeedback(){
    if(!this.feedbackRoot)return;
    for(const child of [...this.feedbackRoot.children]){child.geometry?.dispose();this.feedbackRoot.remove(child);}
  }
  rebuildFeedback(){
    this.clearFeedback();const n=this.size,errors=new Set(this.feedbackErrors);
    for(const i of new Set([...this.feedbackHints,...this.feedbackErrors])){
      if(i<0||i>=this.board.length)continue;
      const value=this.board[i],height=value===1?.255:value===0?.074:.016;
      const points=roundedShape(.94,.065).getPoints(80).map(p=>new THREE.Vector3(p.x,height,-p.y));
      const curve=new THREE.CatmullRomCurve3(points.slice(0,-1),true,'centripetal');
      const x=i%n-(n-1)/2,z=Math.floor(i/n)-(n-1)/2;
      const surface=this.tileSurfaces?.[i];
      if(surface){
        const wash=new THREE.Mesh(surface.geometry.clone(),errors.has(i)?this.errorWash:this.hintWash);
        wash.position.set(x,value===1?.002:.074,z);this.feedbackRoot.add(wash);
      }
      for(const [radius,material] of [[.025,errors.has(i)?this.errorHalo:this.hintHalo],[.008,errors.has(i)?this.errorEdge:this.hintEdge]]){
        const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,96,radius,6,true),material);mesh.position.set(x,0,z);this.feedbackRoot.add(mesh);
      }
    }
    this.canvas.dataset.errorIndicators=this.feedbackErrors.length;this.dirty=true;
  }
  resize(){
    if(!this.available){this.layout();return;}
    const width=this.viewport.clientWidth,height=this.viewport.clientHeight;if(!width||!height)return;
    this.renderer.setSize(width,height,false);
    const n=this.size,aspect=width/height,spanX=n+.55,spanY=spanX/aspect;
    this.camera.left=-spanX/2;this.camera.right=spanX/2;this.camera.top=spanY/2;this.camera.bottom=-spanY/2;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
    this.dirty=true;this.layout();
  }
  point(c,r,height=0){
    if(!this.available)return {x:(c+.5)/this.size,y:(r+.5)/this.size};
    const p=new THREE.Vector3(c-(this.size-1)/2,height,r-(this.size-1)/2);p.project(this.camera);return {x:(p.x+1)/2,y:(1-p.y)/2};
  }
  layout(){
    const n=this.size,positions=this.board.map((v,i)=>this.point(i%n,Math.floor(i/n),v===1?.18:.02));
    const dx=Math.abs(this.point(1,0).x-this.point(0,0).x),dy=Math.abs(this.point(0,1).y-this.point(0,0).y);
    this.onLayout?.({positions,dx,dy,columns:Array.from({length:n},(_,c)=>this.point(c,0).x),rows:Array.from({length:n},(_,r)=>this.point(0,r).y)});
  }
  setMotion(enabled){this.motion=enabled;this.dirty=true;}
  animate(now){
    this.raf=requestAnimationFrame(this.animate);
    if(!this.available||document.hidden||(!this.dirty&&!this.motion)||now-this.previous<33)return;
    const dt=Math.min(.06,Math.max(0,(now-this.previous)/1000));this.previous=now;
    if(this.motion)this.time+=dt;
    this.seaMat.uniforms.uTime.value=this.time;this.renderer.render(this.scene,this.camera);this.canvas.dataset.ready='true';this.dirty=false;
  }
  dispose(){cancelAnimationFrame(this.raf);this.observer?.disconnect();if(this.available){this.clearRoot();this.clearFeedback();this.slab.dispose();this.base.dispose();this.waterSurface.dispose();this.materials.forEach(m=>m.dispose());this.textures.forEach(t=>t.dispose());this.renderer.dispose();}}
}
