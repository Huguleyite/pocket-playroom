/* SiriusStyle player: Merry & Minor.
   Appears on its own on Dec 1, 2026 at 3:05 a.m. Eastern, after the lyric video publishes.
   To see it early, add ?ssplayer=preview to the page address.
   Remove: delete this file, siriusstyle-cover.jpg and the tagged script line in each page. */
(function(){
 var LAUNCH=Date.parse("2026-12-01T03:05:00-05:00");
 var cs=document.currentScript;
 var COVER=new URL("siriusstyle-cover.jpg",(cs&&cs.src)||location.href).href;
 var SP="https://open.spotify.com/album/0wu4jvWMNfdXDFPN0F9FGc",
  SPE="https://open.spotify.com/embed/album/0wu4jvWMNfdXDFPN0F9FGc?theme=0",
  AP="https://music.apple.com/us/album/merry-minor/6840757943",
  YM="https://music.youtube.com/playlist?list=OLAK5uy_m9K9YDw0fvHY_WeIEebQC-cYTCSpwV-34",
  YT="https://www.youtube.com/@PocketPlayroomWorld?sub_confirmation=1",
  VID="https://www.youtube-nocookie.com/embed/s_SIPPY-vkI?rel=0";
 var T={
  atlas:{n:"Atlas Valley",out:"#0a0e1a",card:"linear-gradient(135deg,#101c38,#0f1625)",fg:"#f0e6cc",dim:"#b8a882",ac:"#c9a84c",on:"#05080f",hf:"Cinzel,serif",bf:"Lora,serif"},
  readtheroom:{n:"Read the Room",out:"#111110",card:"#222220",fg:"#faf9f5",dim:"#b9b5aa",ac:"#c8a96e",on:"#1a1a18",hf:"'Playfair Display',serif",bf:"'DM Sans',sans-serif"},
  vibefrag:{n:"VibeFrag",out:"transparent",card:"#131316",fg:"#e6e6ea",dim:"#a2a2ab",ac:"#d4a878",on:"#09090b",hf:"'Cormorant Garamond',serif",bf:"Inter,sans-serif"},
  pocketplayroom:{n:"Pocket Playroom",out:"transparent",card:"#302d35",fg:"#fff7e8",dim:"#d9cfc2",ac:"#ffd166",on:"#302d35",hf:"Outfit,sans-serif",bf:"'DM Sans',sans-serif"}};

 function live(){return Date.now()>=LAUNCH||/[?&]ssplayer=preview(&|$)/.test(location.search)}
 function a(h,l,c){return '<a '+(c?'class="'+c+'" ':'')+'href="'+h+'" target="_blank" rel="noopener">'+l+'</a>'}
 function spotify(lazy){return '<iframe class="sp" title="Merry &amp; Minor by SiriusStyle on Spotify" src="'+SPE+'"'+(lazy?' loading="lazy"':'')+' allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>'}
 function video(){return '<iframe class="yt" title="Santa, You Outside Tonight lyric video by SiriusStyle" src="'+VID+'" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>'}

 function base(t){return "*{box-sizing:border-box;margin:0;padding:0}[hidden]{display:none!important}button{cursor:pointer}a:focus-visible,button:focus-visible{outline:2px solid "+t.fg+";outline-offset:2px}"}

 /* Wide screens: full card */
 function wide(t){
  var css=":host{display:block;background:"+t.out+";padding:28px 16px;position:relative;z-index:1}"+base(t)+
  ".card{max-width:1040px;margin:0 auto;display:grid;grid-template-columns:1fr 1.1fr;gap:32px;align-items:center;padding:30px;border-radius:18px;border:1px solid "+t.ac+";background:"+t.card+";color:"+t.fg+";font-family:"+t.bf+";text-align:left}"+
  ".eye{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:"+t.ac+";font-weight:700;line-height:1.6}"+
  "h2{font-family:"+t.hf+";font-size:38px;line-height:1.15;margin:8px 0 6px;font-weight:700;color:inherit}"+
  ".lead{font-size:16px;color:"+t.dim+"}.sup{font-size:18px;line-height:1.5;margin:14px 0 18px}"+
  ".btns{display:flex;flex-wrap:wrap;gap:10px}.btns a{font-size:14px;font-weight:700;text-decoration:none;padding:11px 18px;border-radius:999px;border:1px solid "+t.ac+";color:"+t.fg+"}"+
  ".btns a.p{background:"+t.ac+";color:"+t.on+"}.btns a:hover{filter:brightness(1.15)}.fine{font-size:12px;color:"+t.dim+";margin-top:14px}"+
  ".tabs{display:flex;gap:8px;margin-bottom:10px}button{font:700 13px "+t.bf+";padding:8px 18px;border-radius:999px;border:1px solid "+t.ac+";background:transparent;color:"+t.fg+"}"+
  "button[aria-pressed=true]{background:"+t.ac+";color:"+t.on+"}"+
  ".media{min-width:0}.pane{height:352px;display:flex;align-items:center}iframe{width:100%;border:0;border-radius:12px;display:block}.sp{height:352px}.yt{aspect-ratio:16/9;height:auto}"+
  "@media(max-width:760px){.card{grid-template-columns:1fr;gap:20px;padding:22px 18px}h2{font-size:30px}.sup{font-size:16px}.pane{height:auto}.sp{height:152px}}";
  return '<style>'+css+'</style><section class="card" aria-label="Music from SiriusStyle"><div>'+
  '<p class="eye">'+t.n+' &times; SiriusStyle<br>A collaboration</p><h2>Merry &amp; Minor</h2><p class="lead">A new Christmas album, out now.</p>'+
  '<p class="sup">Support the creator of this site by listening or watching.</p>'+
  '<div class="btns">'+a(SP,"Open in Spotify","p")+a(AP,"Apple Music")+a(YM,"YouTube Music")+a(YT,"Subscribe on YouTube")+'</div>'+
  '<p class="fine">Eight songs. AI-assisted music.</p></div>'+
  '<div class="media"><div class="tabs"><button type="button" data-t="l" aria-pressed="true">Listen</button><button type="button" data-t="w" aria-pressed="false">Watch</button></div><div class="pane">'+spotify(true)+'</div></div></section>';
 }

 /* Phones: slim strip, player opens on tap */
 var PLAY='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>';
 var SHUT='<svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
 function strip(t){
  var css=":host{display:block;background:"+t.out+";padding:10px 12px;position:relative;z-index:1}"+base(t)+
  ".m{max-width:520px;margin:0 auto;border:1px solid "+t.ac+";border-radius:14px;background:"+t.card+";color:"+t.fg+";font-family:"+t.bf+";padding:10px;text-align:left}"+
  ".row{display:flex;gap:10px;align-items:center}img{width:60px;height:60px;border-radius:8px;flex:none;display:block}.tx{flex:1;min-width:0}"+
  ".eye{font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:"+t.ac+";font-weight:700;line-height:1.5}"+
  ".ti{font-family:"+t.hf+";font-size:19px;font-weight:700;line-height:1.2;margin:1px 0}.su{font-size:12px;line-height:1.4}.fi{font-size:10.5px;color:"+t.dim+";line-height:1.5}"+
  ".go{width:44px;height:44px;border-radius:50%;border:0;background:"+t.ac+";color:"+t.on+";flex:none;display:flex;align-items:center;justify-content:center}"+
  ".tabs{display:flex;gap:6px;margin-top:10px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}"+
  ".tabs button,.grid a{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;min-height:38px;font:700 12.5px "+t.bf+";border:1px solid "+t.ac+";border-radius:999px;background:transparent;color:"+t.fg+";text-decoration:none}"+
  ".tabs button[aria-pressed=true]{background:"+t.ac+";color:"+t.on+"}"+
  "iframe{width:100%;border:0;border-radius:12px;display:block;margin-top:10px}.sp{height:80px}.yt{aspect-ratio:16/9;height:auto}";
  return '<style>'+css+'</style><section class="m" aria-label="Music from SiriusStyle"><div class="row"><img alt="Merry &amp; Minor album cover" width="60" height="60" src="'+COVER+'">'+
  '<div class="tx"><p class="eye">'+t.n+' &times; SiriusStyle</p><p class="ti">Merry &amp; Minor</p><p class="su">Support the creator: listen or watch.</p><p class="fi">A collaboration &middot; AI-assisted music</p></div>'+
  '<button class="go" type="button" aria-label="Open player" aria-expanded="false">'+PLAY+'</button></div>'+
  '<div class="panel" hidden><div class="tabs"><button type="button" data-t="l" aria-pressed="true">Listen</button><button type="button" data-t="w" aria-pressed="false">Watch</button></div><div class="pane"></div>'+
  '<div class="grid">'+a(SP,"Spotify")+a(AP,"Apple Music")+a(YM,"YouTube Music")+a(YT,"Subscribe on YouTube")+'</div></div></section>';
 }

 function mount(site,after){
  if(!live()||document.getElementById("ss-player"))return;
  var t=T[site]||T.atlas;
  var phone=!!(window.matchMedia&&matchMedia("(max-width:760px),(pointer:coarse) and (max-height:500px)").matches);
  var h=document.createElement("div");h.id="ss-player";
  var r=h.attachShadow({mode:"open"});
  r.innerHTML=phone?strip(t):wide(t);
  var pane=r.querySelector(".pane"),tabs=r.querySelectorAll("[data-t]");
  function show(which){
   tabs.forEach(function(x){x.setAttribute("aria-pressed",String(x.getAttribute("data-t")===which))});
   pane.innerHTML=which==="w"?video():spotify(false);
  }
  tabs.forEach(function(b){b.addEventListener("click",function(){
   if(b.getAttribute("aria-pressed")!=="true")show(b.getAttribute("data-t"));
  })});
  if(phone){
   var go=r.querySelector(".go"),panel=r.querySelector(".panel");
   go.addEventListener("click",function(){
    var open=panel.hidden;panel.hidden=!open;
    go.innerHTML=open?SHUT:PLAY;
    go.setAttribute("aria-expanded",String(open));go.setAttribute("aria-label",open?"Close player":"Open player");
    if(open)show("l");else pane.innerHTML="";
   });
  }
  var ref=after&&document.querySelector(after);
  if(ref&&ref.parentNode)ref.parentNode.insertBefore(h,ref.nextSibling);else document.body.appendChild(h);
 }
 window.siriusStylePlayer=mount;
 if(cs&&cs.getAttribute("data-site")){
  var s=cs.getAttribute("data-site"),f=cs.getAttribute("data-after");
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){mount(s,f)});else mount(s,f);
 }
})();
