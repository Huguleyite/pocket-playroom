import * as T from "three";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { createRegionEffects, makeTilePalettes, regionMarks } from "./region-effects.js";

// The puzzle game's region indices are purple, teal, gold, rose, blue, green, orange.
const regionCodes = ["P", "M", "Y", "R", "B", "O", "A"];
const cellCenters = Array.from({ length: 49 }, (_, i) => [i % 7 - 3, Math.floor(i / 7) - 3]);
const buttonNames = ["Undo", "Reset", "Check", "Hint"];
const resource = file => new URL(file, import.meta.url).href;

function addLight(scene, color, intensity, position) {
  const light = new T.DirectionalLight(color, intensity);
  light.position.set(...position);
  scene.add(light);
  return light;
}

function makeEnvironment(renderer) {
  // A small studio environment with soft highlights for the model's brass.
  const width = 64;
  const height = 32;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const warm = Math.exp(-((x - 16) ** 2 / 60 + (y - 9) ** 2 / 15));
      const cool = Math.exp(-((x - 42) ** 2 / 90 + (y - 15) ** 2 / 55));
      const at = (x + y * width) * 4;
      data[at] = 58 + warm * 185 + cool * 10;
      data[at + 1] = 65 + warm * 158 + cool * 24;
      data[at + 2] = 81 + warm * 119 + cool * 39;
      data[at + 3] = 255;
    }
  }
  const image = new T.DataTexture(data, width, height);
  image.colorSpace = T.SRGBColorSpace;
  image.mapping = T.EquirectangularReflectionMapping;
  image.needsUpdate = true;
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromEquirectangular(image);
  generator.dispose();
  image.dispose();
  return environment.texture;
}

function placeHit(element, camera, x, y, z, halfW, halfD) {
  const points = [[x-halfW,z-halfD],[x+halfW,z-halfD],[x+halfW,z+halfD],[x-halfW,z+halfD]]
    .map(([px,pz]) => {
      const ndc = new T.Vector3(px, y, pz).project(camera);
      return [(ndc.x + 1) * 50, (1 - ndc.y) * 50];
    });
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const corners = points.map(([px,py]) => (px-left)/width*100 + "% " + (py-top)/height*100 + "%");
  element.style.setProperty("--hit-x", left + "%");
  element.style.setProperty("--hit-y", top + "%");
  element.style.setProperty("--hit-w", width + "%");
  element.style.setProperty("--hit-h", height + "%");
  element.style.setProperty("--hit-shape", "polygon(" + corners.join(",") + ")");
}

export async function mountTable(doc, onContextLost) {
  const win = doc.defaultView;
  const board = doc.querySelector("#board");
  const shell = board.parentElement;
  const controls = doc.querySelector(".actions .controls");
  const controlsHome = controls.parentElement;
  const controlsNext = controls.nextSibling;
  const canvas = doc.createElement("canvas");
  canvas.className = "star-table-canvas";
  canvas.hidden = true;
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL 2 is unavailable.");
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  let model;
  try {
    model = (await new GLTFLoader().loadAsync(resource("./daily-stars-board.glb"))).scene;
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const scene = new T.Scene();
  scene.add(model);
  scene.environment = makeEnvironment(renderer);
  const ambient = new T.HemisphereLight(0xfff4da, 0x8eabd3, 1.35);
  scene.add(ambient);
  const key = addLight(scene, 0xffead0, 2.6, [-0.54, 0.70, -0.47]);
  addLight(scene, 0xb7d8ff, 1.15, [5, 7, 3]);
  addLight(scene, 0xffcb69, 1.55, [-6, 4, -5]);

  const angled = new T.PerspectiveCamera(23.9, 10/11, 0.1, 80);
  angled.position.set(0, 23.75, 10.88);
  angled.lookAt(0, 0, 0.3);
  angled.updateMatrixWorld();
  const plan = new T.OrthographicCamera(-5.2,5.2,5.72,-5.72,.1,80);
  plan.position.set(0,24,.24);
  plan.up.set(0,0,-1);
  plan.lookAt(0,0,.24);
  plan.updateMatrixWorld();
  let camera=angled;
  const materials = new Map();
  model.traverse(node => {
    if (node.isMesh && typeof node.material?.name === "string" && node.material.name.startsWith("tile_")) {
      materials.set(node.material.name, node.material);
    }
  });
  const palette = regionCodes.map(code => materials.get("tile_" + code));
  const meshes = cellCenters.map((_, i) => model.getObjectByName("Tile_r" + (Math.floor(i/7)+1) + "c" + (i%7+1)));
  const starTemplate = model.getObjectByName("Star_r6c4");
  const ring = model.getObjectByName("Star_Ring");
  const tableButtons = buttonNames.map(name => ({
    element: doc.getElementById(name.toLowerCase()),
    mesh: model.getObjectByName("Button_" + name),
    caption: model.getObjectByName("Button_" + name + "_Text")
  }));
  if (palette.some(m => !m) || meshes.some(m => !m) || !starTemplate || !ring || tableButtons.some(b => !b.mesh)) {
    renderer.dispose();
    throw new Error("The board model is missing a tile, marker or button.");
  }
  const palettes=makeTilePalettes(palette);
  const effects=createRegionEffects(scene);
  const tileHeights=meshes.map(mesh=>mesh.position.y);
  starTemplate.visible = false;
  ring.visible = false;
  const dotMaterial = new T.MeshStandardMaterial({ color: 0x152747, roughness: 0.74 });
  const dotGeometry = new T.CylinderGeometry(.09, .105, .048, 16);
  const dotRim = new T.CylinderGeometry(.115,.12,.025,18);
  const dotRimMaterial = new T.MeshBasicMaterial({color:0xf9dfaa});
  const starBacking = new T.CylinderGeometry(.405,.405,.027,36);
  const starBackingMaterial = new T.MeshBasicMaterial({color:0x101b31});
  const stars = [];
  const dots = [];
  const backings = [];
  const dotRims = [];
  for (const [x,z] of cellCenters) {
    const star = starTemplate.clone();
    star.position.set(x, .495, z);
    stars.push(star);
    const dot = new T.Mesh(dotGeometry, dotMaterial);
    dot.position.set(x, .50, z);
    dots.push(dot);
    const backing = new T.Mesh(starBacking,starBackingMaterial);
    backing.position.set(x,.494,z);
    backings.push(backing);
    const rim = new T.Mesh(dotRim,dotRimMaterial);
    rim.position.set(x,.489,z);
    dotRims.push(rim);
    scene.add(star,dot,backing,rim);
  }

  let active = false;
  let draw = 0;
  let layout = "";
  let hitNodes;
  let skin="atlas";
  let regions=[];
  let target=-1;
  let hoverStart=0;
  let touchEnd;
  const reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
  for (const button of tableButtons) {
    button.rest = button.mesh.position.y;
    if(button.caption)button.caption.visible=false;
  }

  function refresh(now) {
    draw = 0;
    if (!active) return;
    const cells = Array.from(board.children);
    if (cells.length !== 49) return;
    const signature = cells.map(cell => cell.style.getPropertyValue("--region")).join();
    if (layout !== signature) {
      layout = signature;
      regions=cells.map(cell=>Number(cell.style.getPropertyValue("--region").match(/--r(\d)/)?.[1] ?? 0));
      effects.setRegions(regions);
    }
    if (hitNodes !== cells[0]) {
      hitNodes = cells[0];
      cells.forEach((cell,i) => {
        const [x,z] = cellCenters[i];
        placeHit(cell, camera, x, .49, z, .5, .5);
      });
      tableButtons.forEach(({element,mesh,rest})=>placeHit(element,camera,mesh.position.x,rest+.4,mesh.position.z,.72,.49));
    }
    const motion=!reduced.matches && !doc.documentElement.classList.contains("quiet");
    const age=Math.max(0,now-hoverStart);
    const hovered = cells[target] ? regions[target] : -1;
    if(hovered<0) delete board.dataset.hoverRegion;
    else board.dataset.hoverRegion=String(hovered);
    effects.paint(hovered,skin,age,motion,cellCenters[target]);
    cells.forEach((cell,i) => {
      const color=regions[i];
      let mark=cell.querySelector(".region-symbol");
      if(!mark){
        mark=doc.createElement("span");
        mark.className="region-symbol";
        mark.setAttribute("aria-hidden","true");
        cell.append(mark);
      }
      if(mark.textContent!==regionMarks[color])mark.textContent=regionMarks[color];
      const lift=i===target && motion ? .14*(1-Math.exp(-age/65)) : 0;
      meshes[i].position.y=tileHeights[i]+lift;
      meshes[i].material = palettes[skin][cell.classList.contains("error") ? "error" : "normal"][color];
      stars[i].position.y=.495+lift;
      stars[i].visible = cell.classList.contains("star");
      backings[i].position.y=.491+lift;
      backings[i].visible=stars[i].visible;
      dots[i].position.y=.50+lift;
      dots[i].visible = cell.classList.contains("dot");
      dotRims[i].position.y=.491+lift;
      dotRims[i].visible=dots[i].visible;
      if (cell.classList.contains("given")) {
        const [x,z] = cellCenters[i];
        ring.position.set(x, .511+lift, z);
        ring.visible = true;
      }
    });
    const night = doc.documentElement.classList.contains("night-play");
    renderer.toneMappingExposure = night ? .93 : 1.15;
    key.intensity = night ? 2 : 2.6;
    ambient.intensity = night ? 1.1 : 1.35;
    renderer.render(scene, camera);
    if(hovered>=0 && motion && age<920)schedule();
  }

  function schedule() {
    if (active && !draw) draw = win.requestAnimationFrame(refresh);
  }

  function resize() {
    if (!active) return;
    const width = shell.clientWidth;
    const height = shell.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(win.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    schedule();
  }

  function bindButton(button) {
    const { element, mesh, rest } = button;
    element.addEventListener("pointerdown", event => {
      if (!active || reduced.matches || doc.documentElement.classList.contains("quiet") || event.button !== 0 || element.disabled) return;
      win.cancelAnimationFrame(button.spring);
      mesh.position.y = rest - .08;
      schedule();
    });
    const release = () => {
      if (!active || mesh.position.y === rest) return;
      win.cancelAnimationFrame(button.spring);
      const start = win.performance.now();
      const from = mesh.position.y;
      function spring(now) {
        const t = Math.min(1,(now-start)/160);
        mesh.position.y = rest + (from-rest)*(1-t)**3;
        schedule();
        if (t < 1) button.spring = win.requestAnimationFrame(spring);
      }
      button.spring = win.requestAnimationFrame(spring);
    };
    for (const event of ["pointerup", "pointerleave", "pointercancel", "blur"]) element.addEventListener(event,release);
  }

  function hover(index) {
    if (!active || index === target) return;
    target=index;
    hoverStart=win.performance.now();
    schedule();
  }
  function cellIndex(element) {
    const cell=element?.closest("#board .cell");
    return cell ? Number(cell.dataset.index) : -1;
  }
  board.addEventListener("pointerover",event=>{
    if(event.pointerType!=="touch")hover(cellIndex(event.target));
  });
  board.addEventListener("pointerleave",()=>hover(-1));
  board.addEventListener("pointerdown",event=>{
    if(event.pointerType!=="touch")return;
    win.clearTimeout(touchEnd);
    hover(cellIndex(event.target));
    touchEnd=win.setTimeout(()=>hover(-1),940);
  });
  board.addEventListener("focusin",event=>{
    if(event.target.matches(":focus-visible"))hover(cellIndex(event.target));
  });
  board.addEventListener("focusout",event=>{
    if(!board.contains(event.relatedTarget))hover(-1);
  });
  reduced.addEventListener("change",schedule);
  tableButtons.forEach(bindButton);

  shell.prepend(canvas);
  const mutations = new MutationObserver(schedule);
  mutations.observe(board, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-label", "hidden"] });
  mutations.observe(doc.documentElement, { attributes: true, attributeFilter: ["class", "data-board"] });
  const dimensions = new ResizeObserver(resize);
  dimensions.observe(shell);
  canvas.addEventListener("webglcontextlost", onContextLost, { once: true });

  return {
    setOptions(view,style,markers) {
      camera=view==="top" ? plan : angled;
      skin=style;
      hitNodes=null;
      doc.documentElement.dataset.starsView=view;
      doc.documentElement.dataset.starsStyle=style;
      doc.documentElement.dataset.starsMarkers=markers;
      if(target>=0)hoverStart=win.performance.now();
      schedule();
    },
    setVisible(visible) {
      if (visible === active) return;
      active = visible;
      canvas.hidden = !active;
      doc.documentElement.classList.toggle("stars-3d", active);
      if (active) {
        shell.append(controls);
        hitNodes = null;
        resize();
      } else {
        target=-1;
        delete board.dataset.hoverRegion;
        win.clearTimeout(touchEnd);
        controlsHome.insertBefore(controls, controlsNext);
        for (const button of tableButtons) {
          win.cancelAnimationFrame(button.spring);
          button.mesh.position.y = button.rest;
        }
      }
    }
  };
}
