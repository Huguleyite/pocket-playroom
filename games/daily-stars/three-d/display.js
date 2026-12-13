import { BOARD_THEMES } from "../core.js";

const storageKey = "daily-stars:v1:display";
const resource = file => new URL(file,import.meta.url).href;

export function wireBoardDisplay({ defaultStyle = "flat" } = {}) {
  const root = document.documentElement;
  const style = document.querySelector("#stars-style");
  const view = document.querySelector("#stars-view");
  const options = document.querySelector("#stars-3d-options");
  const note = document.querySelector("#stars-display-status");
  const feedback = document.querySelector("#stars-3d-feedback");
  style.value=defaultStyle;
  let saved;
  try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch {}
  for(const input of [style,view]){
    const key=input.id.slice(6);
    if(Array.from(input.options).some(option=>option.value===saved?.[key]))input.value=saved[key];
  }

  let loading, table, stylesheet;
  let unavailable = false;
  function updateWallpaper() {
    if (!root.classList.contains("stars-3d")) return;
    const theme=BOARD_THEMES.find(entry=>entry.id===root.dataset.board);
    if(theme?.scene){
      const image=new URL("../assets/"+theme.scene,import.meta.url);
      root.style.setProperty("--preview-wallpaper","url("+image.href+")");
    }else{
      root.style.removeProperty("--preview-wallpaper");
    }
  }
  const wallpaper=new MutationObserver(updateWallpaper);
  wallpaper.observe(root,{attributes:true,attributeFilter:["data-board"]});

  function hide3D() {
    table?.setVisible(false);
    root.classList.remove("stars-preview");
    root.style.removeProperty("--preview-wallpaper");
  }

  function showFallback() {
    unavailable=true;
    style.value="flat";
    options.hidden=true;
    hide3D();
    note.textContent="3D couldn’t load. The flat board is ready.";
    feedback.textContent=note.textContent;
  }

  function loadPresentation() {
    const css=document.createElement("link");
    css.rel="stylesheet";
    css.href=resource("./board-3d.css?v=clean-tiles1");
    document.head.append(css);
    stylesheet ||= new Promise((resolve,reject)=>{
      css.addEventListener("load",resolve,{once:true});
      css.addEventListener("error",reject,{once:true});
    });
    return Promise.all([stylesheet,import("./table.js?v=atlas-engraved1")]).then(([,module])=>
      module.mountTable(document,showFallback));
  }

  async function display() {
    options.hidden=style.value==="flat";
    if(style.value==="flat"){
      hide3D();
      note.textContent="";
      feedback.textContent="";
      return;
    }
    if(unavailable){showFallback();return;}
    if(!table){
      feedback.textContent=note.textContent="Loading the 3D board…";
      try {
        loading ||= loadPresentation();
        table=await loading;
      } catch (error){
        console.warn("Daily Stars 3D could not start",error);
        if(style.value!=="flat")showFallback();
        return;
      }
    }
    if(style.value==="flat" || unavailable)return;
    table.setOptions(view.value,style.value);
    root.classList.add("stars-preview");
    table.setVisible(true);
    updateWallpaper();
    note.textContent="";
    feedback.textContent="";
  }

  for(const input of [style,view])input.addEventListener("change",()=>{
    try { localStorage.setItem(storageKey,JSON.stringify({style:style.value,view:view.value})); } catch {}
    void display();
  });
  void display();
}
