import * as T from "three";

export const regionMarks = ["◌", "≋", "+", "⌃", "◆", "∴", "◇"];
const colorValues = [0x6036aa, 0x39c3d5, 0xf4be4f, 0xea8daa, 0x386ab9, 0x5b6215, 0xb75128];

function keepTextureGrain(shader) {
  // Recolor the supplied diffuse maps while keeping the original weave and bump maps.
  shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
    vec3 grainSample = texture2D(map, vMapUv).rgb;
    float grain = dot(grainSample, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb *= mix(0.65, 1.12, clamp(grain * 1.6, 0.0, 1.0));
  `);
}

export function makeTilePalettes(original) {
  return Object.fromEntries(["atlas","prism"].map(style => {
    const glass = style === "prism";
    const normal = original.map((base,i) => {
      const material = new T.MeshPhysicalMaterial({
        color:colorValues[i], map:base.map, normalMap:base.normalMap,
        normalScale:base.normalScale.clone().multiplyScalar(glass ? .37 : 1),
        roughness:glass ? .25 : .7, metalness:0,
        clearcoat:glass ? .82 : .08, clearcoatRoughness:glass ? .16 : .55
      });
      material.onBeforeCompile = keepTextureGrain;
      return material;
    });
    const error = normal.map(base => {
      const material=base.clone();
      material.onBeforeCompile = keepTextureGrain;
      material.emissive.set(0xd45450);
      material.emissiveIntensity = .38;
      return material;
    });
    return [style,{normal,error}];
  }));
}

// Each directed edge has its region on the same side. That lets the spark
// follow the actual stepped border, including enclosed contours.
function regionEdges(regions) {
  const contours=Array.from({length:7},()=>[]);
  regions.forEach((region,i)=>{
    const col=i%7, row=Math.floor(i/7), x=col-3.5, z=row-3.5;
    const edges=contours[region];
    if (row===0 || regions[i-7]!==region) edges.push([x,z,x+1,z]);
    if (col===6 || regions[i+1]!==region) edges.push([x+1,z,x+1,z+1]);
    if (row===6 || regions[i+7]!==region) edges.push([x+1,z+1,x,z+1]);
    if (col===0 || regions[i-1]!==region) edges.push([x,z+1,x,z]);
  });
  return contours.map(edges=>{
    const pending=edges.slice(), ordered=[];
    while(pending.length){
      let i=0;
      do {
        const [edge]=pending.splice(i,1);
        ordered.push(edge);
        i=pending.findIndex(([x,z])=>x===edge[2]&&z===edge[3]);
      } while(i!==-1);
    }
    return ordered;
  });
}

export function createRegionEffects(scene) {
  const seam = new T.InstancedMesh(new T.BoxGeometry(.029,.013,1.015),
    new T.MeshStandardMaterial({color:0x8b713b,roughness:.6,metalness:.3}),112);
  const lightMaterial = new T.MeshBasicMaterial({transparent:true,depthWrite:false});
  const light = new T.InstancedMesh(new T.BoxGeometry(.048,.018,1.01),lightMaterial,112);
  const sparks = Array.from({length:3},(_,i)=>new T.Mesh(new T.SphereGeometry(.06-i*.017,10,6),
    new T.MeshBasicMaterial({color:i ? 0xffca67 : 0xfff7bd})));
  const waveGeometry=new T.PlaneGeometry(.88,.88);
  waveGeometry.rotateX(-Math.PI/2);
  const waveMaterial=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{ origin:{value:new T.Vector2()}, phase:{value:0} },
    vertexShader:`
      varying vec2 faceUv;
      varying vec2 boardPos;
      void main(){
        vec4 pos=instanceMatrix*vec4(position,1.0);
        faceUv=uv;
        boardPos=pos.xz;
        gl_Position=projectionMatrix*modelViewMatrix*pos;
      }`,
    fragmentShader:`
      uniform vec2 origin;
      uniform float phase;
      varying vec2 faceUv;
      varying vec2 boardPos;
      void main(){
        float radius=phase*8.0;
        float band=1.0-smoothstep(0.0,0.84,abs(distance(boardPos,origin)-radius));
        vec2 cut=max(abs(faceUv-0.5)-0.39,0.0);
        float rounded=1.0-smoothstep(0.08,0.12,length(cut));
        gl_FragColor=vec4(0.51,0.9,1.0,0.27*rounded*band*sin(phase*3.141593));
      }`
  });
  const shimmer=new T.InstancedMesh(waveGeometry,waveMaterial,49);
  shimmer.frustumCulled=false;
  shimmer.visible=false;
  const change = new T.Object3D();
  let contours=[];
  let regionCells=[];
  let showing=-1;
  seam.frustumCulled=light.frustumCulled=false;
  light.visible=false;
  for(const spark of sparks)spark.visible=false;
  scene.add(seam,light,shimmer,...sparks);

  function fill(mesh,edges,height){
    edges.forEach(([x,z,xx,zz],i)=>{
      change.rotation.y=x===xx ? 0 : Math.PI/2;
      change.position.set((x+xx)/2,height,(z+zz)/2);
      change.updateMatrix();
      mesh.setMatrixAt(i,change.matrix);
    });
    mesh.count=edges.length;
    mesh.instanceMatrix.needsUpdate=true;
  }

  return {
    setRegions(regions){
      contours=regionEdges(regions);
      regionCells=Array.from({length:7},()=>[]);
      regions.forEach((region,i)=>regionCells[region].push([i%7-3,Math.floor(i/7)-3]));
      const edges=contours.flat().filter(([x,z,xx,zz])=>
        x===xx ? zz>z && Math.abs(x)<3.5 : xx>x && Math.abs(z)<3.5);
      fill(seam,edges,.437);
      showing=-1;
    },
    paint(region,style,age,motion,center){
      const edges=contours[region];
      light.visible=Boolean(edges);
      if(edges && showing!==region){
        fill(light,edges,.493);
        change.rotation.y=0;
        const cells=regionCells[region];
        cells.forEach(([x,z],i)=>{
          change.position.set(x,.506,z);
          change.updateMatrix();
          shimmer.setMatrixAt(i,change.matrix);
        });
        shimmer.count=cells.length;
        shimmer.instanceMatrix.needsUpdate=true;
      }
      showing=region;
      const glass=style==="prism";
      lightMaterial.color.set(glass ? 0x8ef6ff : 0xffd56c);
      lightMaterial.opacity=!motion ? .85 : glass ? .71+.24*Math.sin(Math.min(age,900)/900*Math.PI) : .67;
      shimmer.visible=Boolean(edges && center && glass && motion && age<900);
      if(shimmer.visible){
        waveMaterial.uniforms.origin.value.set(...center);
        waveMaterial.uniforms.phase.value=age/900;
      }
      sparks.forEach((spark,i)=>{
        spark.visible=Boolean(edges?.length && motion && !glass && age<900);
        if(!spark.visible)return;
        const distance=(age/900*edges.length + edges.length-i*.25)%edges.length;
        const [x,z,xx,zz]=edges[Math.floor(distance)];
        const f=distance%1;
        spark.position.set(T.MathUtils.lerp(x,xx,f),.54,T.MathUtils.lerp(z,zz,f));
      });
    }
  };
}
