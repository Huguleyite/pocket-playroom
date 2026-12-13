import * as T from "three";

const colorValues = [0x6036aa, 0x39c3d5, 0xf4be4f, 0xea8daa, 0x386ab9, 0x5b6215, 0xb75128];

function keepTextureGrain(shader) {
  // Recolor the supplied diffuse maps while keeping the original weave and bump maps.
  shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
    vec3 grainSample = texture2D(map, vMapUv).rgb;
    float grain = dot(grainSample, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb *= mix(0.65, 1.12, clamp(grain * 1.6, 0.0, 1.0));
  `);
}

function grainHash(x, y) {
  const seed = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  const mixed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

function stoneNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const tx = T.MathUtils.smoothstep(x - ix, 0, 1), ty = T.MathUtils.smoothstep(y - iy, 0, 1);
  const top = T.MathUtils.lerp(grainHash(ix, iy), grainHash(ix + 1, iy), tx);
  const bottom = T.MathUtils.lerp(grainHash(ix, iy + 1), grainHash(ix + 1, iy + 1), tx);
  return T.MathUtils.lerp(top, bottom, ty);
}

function stoneVein(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let closest = Infinity, second = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy;
      const vx = cx + .16 + .68 * grainHash(cx, cy) - x;
      const vy = cy + .16 + .68 * grainHash(cx + 8, cy) - y;
      const dist = vx * vx + vy * vy;
      if (dist < closest) {
        second = closest;
        closest = dist;
      } else if (dist < second) {
        second = dist;
      }
    }
  }
  return 1 - T.MathUtils.smoothstep(second - closest, .006, .083);
}

function makeStoneRelief() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const u = col / size, v = row / size;
      const warpX = stoneNoise(u * 20 + 11, v * 20 + 17);
      const warpY = stoneNoise(u * 20 + 39, v * 20 + 23);
      const grain = stoneNoise(u * 75 + 10, v * 75);
      const vein = stoneVein(u * 8.8 + v * 1.8 + .32 * warpX, v * 8.4 - u * 1.4 + .32 * warpY);
      const relief = .52 + .10 * warpX + .13 * grain - .11 * vein;
      const at = (row * size + col) * 4;
      pixels[at] = Math.round(255 * relief);
      pixels[at + 1] = Math.round(255 * vein);
      pixels[at + 3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function useStoneGrain(shader) {
  shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `
    #include <uv_vertex>
    vec2 gridCell = floor(modelMatrix[3].xz + 3.5);
    float turn = mod(gridCell.x + 3.0 * gridCell.y, 8.0);
    if (turn >= 4.0) vBumpMapUv = vBumpMapUv.yx;
    if (mod(turn, 2.0) >= 1.0) vBumpMapUv.x = 1.0 - vBumpMapUv.x;
    if (mod(floor(turn / 2.0), 2.0) >= 1.0) vBumpMapUv.y = 1.0 - vBumpMapUv.y;
  `);
  shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
    vec3 weave = texture2D(map, vMapUv).rgb;
    float grain = dot(weave, vec3(0.2126, 0.7152, 0.0722));
    vec2 surface = texture2D(bumpMap, vBumpMapUv).rg;
    float matteGlaze = .94 + .13 * smoothstep(.48, .80, surface.r);
    diffuseColor.rgb *= mix(0.93, 1.09, clamp(grain * 1.6, 0.0, 1.0)) * matteGlaze * (1.0 - .21 * surface.g);
  `);
}

function makeEngravingAtlas() {
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size * 7;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const path = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  };
  const circle = (x, y, radius, filled = false) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (filled) ctx.fill();
    else ctx.stroke();
  };
  const marks = [
    () => circle(.48,.49,.24),
    () => {
      path([[.15,.53],[.50,.19]]);
      path([[.25,.73],[.73,.25]]);
      path([[.48,.80],[.84,.44]]);
    },
    () => {
      path([[.48,.20],[.48,.78]]);
      path([[.20,.49],[.76,.49]]);
    },
    () => {
      path([[.16,.49],[.49,.22],[.82,.49]]);
      path([[.16,.75],[.49,.48],[.82,.75]]);
    },
    () => {
      for (const radius of [.25,.40,.55]) {
        ctx.beginPath();
        ctx.arc(.68,.82,radius,1.02*Math.PI,1.73*Math.PI);
        ctx.stroke();
      }
    },
    () => {
      circle(.27,.31,.105,true);
      circle(.67,.49,.105,true);
      circle(.33,.70,.105,true);
    },
    () => path([[.49,.15],[.81,.49],[.49,.82],[.18,.49],[.49,.15]])
  ];
  ctx.fillStyle = "#000000";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = ctx.fillStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = .096;
  marks.forEach((mark,i)=>{
    ctx.setTransform(size,0,0,size,i*size,0);
    mark();
  });
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}

function etchStone(material, engravings, region) {
  material.onBeforeCompile = shader => {
    useStoneGrain(shader);
    shader.uniforms.atlasEngravings = {value:engravings};
    shader.uniforms.atlasRegion = {value:region};
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 atlasLocalPoint;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\natlasLocalPoint = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `
        #include <common>
        uniform sampler2D atlasEngravings;
        uniform float atlasRegion;
        varying vec3 atlasLocalPoint;
        float atlasGroove(vec2 point) {
          vec2 uv = (point + vec2(.44)) / .30;
          if (min(uv.x,uv.y) < 0.0 || max(uv.x,uv.y) > 1.0) return 0.0;
          return texture2D(atlasEngravings, vec2((atlasRegion + uv.x)/7.0, uv.y)).r;
        }
      `)
      .replace("#include <color_fragment>", `
        #include <color_fragment>
        vec2 point = atlasLocalPoint.xz;
        float topFace = smoothstep(.414,.453,atlasLocalPoint.y);
        float groove = atlasGroove(point) * topFace;
        float lip = max(atlasGroove(point - vec2(.012,.012)) * topFace - groove, 0.0);
        diffuseColor.rgb *= 1.0 - .60*groove;
        diffuseColor.rgb += diffuseColor.rgb * (.62*lip) + .013*lip;
      `);
  };
}

export function makeTilePalettes(original) {
  const stone = makeStoneRelief();
  const engravings = makeEngravingAtlas();
  return Object.fromEntries(["atlas","prism"].map(style => {
    const glass = style === "prism";
    const normal = original.map((base,i) => {
      const material = new T.MeshPhysicalMaterial({
        color:colorValues[i], map:base.map, normalMap:glass ? base.normalMap : null,
        normalScale:base.normalScale.clone().multiplyScalar(.37),
        bumpMap:glass ? null : stone, bumpScale:glass ? 1 : .029,
        roughness:glass ? .25 : .81, metalness:0,
        clearcoat:glass ? .82 : .08, clearcoatRoughness:glass ? .16 : .55
      });
      if (glass) material.onBeforeCompile = keepTextureGrain;
      else etchStone(material, engravings, i);
      return material;
    });
    const error = normal.map((base,i) => {
      const material=base.clone();
      if (glass) material.onBeforeCompile = keepTextureGrain;
      else etchStone(material, engravings, i);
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
