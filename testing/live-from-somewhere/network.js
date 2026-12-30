/* Hosted multiplayer: the TV owns the game state; each phone receives only its view.
 * PeerJS carries data over WebRTC. No simulation, microphone, or camera is used.
 */
(() => {
  const E = window.LfsEngine;
  const prefix = 'pp-lfs-v1-';
  let room, hostPeer, guestPeer, link, connecting, serial = 0, savingAt = 0;
  const pending = new Map(), connections = new Set();
  const snapshotKey = 'lfs-web-host-room-v1';
  const fail = (message,status=503) => Object.assign(new Error(message),{status});
  const checkPeer = () => { if(!window.Peer) throw fail('The room connection library did not load. Refresh and try again.'); };
  const clone = value => JSON.parse(JSON.stringify(value));
  function openPeer(id) {
    checkPeer();
    return new Promise((resolve,reject) => {
      const peer = id ? new Peer(id,{secure:true,debug:0}) : new Peer({secure:true,debug:0});
      const timer=setTimeout(()=>{peer.destroy();reject(fail('Could not reach the room service. Check your internet connection.'));},15000);
      let opened=false;
      peer.on('open',()=>{if(opened)return;opened=true;clearTimeout(timer);resolve(peer);});
      peer.on('error',error=>{
        if(!opened){clearTimeout(timer);peer.destroy();reject(fail(error.type==='unavailable-id'?'That room code is already in use.': 'Could not connect to the room service.',error.type==='unavailable-id'?409:503));}
      });
      peer.on('disconnected',()=>{if(opened&&!peer.destroyed)try{peer.reconnect();}catch{}});
    });
  }
  function saveRoom() { if(room)try{room.savedAt=Date.now();sessionStorage.setItem(snapshotKey,JSON.stringify(room));}catch{} }
  function response(id,body,status=200) { return {id,status,body:clone(body)}; }
  function serve(connection,message) {
    const id=message?.id;
    try {
      E.assert(room,'The host room is closed.',404);
      E.assert(message&&typeof message==='object'&&typeof id==='number','Invalid controller message.');
      E.assert(JSON.stringify(message).length<4096,'Controller message is too large.');
      const now=Date.now();
      if(!connection.bucketAt||now-connection.bucketAt>1000){connection.bucketAt=now;connection.requests=0;}
      E.assert(++connection.requests<=15,'Too many controller requests.',429);
      const data=message.data||{};
      E.assert(data.code===room.code,'Wrong room code.',404);
      if(message.endpoint==='join') {
        E.assert(!connection.playerId,'This controller has already joined.');
        E.assert([-1,-2,7].includes(room.phase),'A broadcast is live. Join when it finishes.');
        E.assert(room.players.length<8,'The newsroom already has 8 players.');
        const name=E.clean(data.name,20);E.assert(name,'Enter your on-air name.');
        E.assert(!room.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'That name is already in the newsroom.');
        const p={id:E.token(),token:E.token(),name,role:null,seen:now};
        room.players.push(p);connection.playerId=p.id;saveRoom();
        return response(id,{code:room.code,token:p.token});
      }
      E.assert(['state','action'].includes(message.endpoint),'Phones cannot use host controls.',403);
      const player=room.players.find(p=>p.token===data.token);
      E.assert(player,'This controller session has expired. Rejoin the room.',401);
      E.assert(!connection.playerId||connection.playerId===player.id,'This connection belongs to another player.',403);
      connection.playerId=player.id;player.seen=now;
      if(message.endpoint==='action'){E.action(room,player,data,false);saveRoom();}
      return response(id,E.view(room,player,false));
    }catch(error){return response(id,{error:error.message},error.status||400);}
  }
  function bindHost(peer) {
    peer.on('connection',connection=>{
      if(connections.size>=24){connection.close();return;}
      connections.add(connection);
      connection.on('data',message=>{if(connection.open)connection.send(serve(connection,message));});
      connection.on('close',()=>connections.delete(connection));
      connection.on('error',()=>connections.delete(connection));
    });
  }
  async function create() {
    hostPeer?.destroy();for(const c of connections)c.close();connections.clear();
    for(let attempt=0;attempt<5;attempt++){
      const code=E.code();
      try{
        hostPeer=await openPeer(prefix+code);
        room={code,hostToken:E.token(),players:[],round:0,storyIndex:Math.floor(Math.random()*4),phase:-1,deadline:0,paused:false,touched:Date.now()};
        E.rooms.set(code,room);bindHost(hostPeer);saveRoom();
        return {code,token:room.hostToken};
      }catch(error){if(error.status!==409||attempt===4)throw error;}
    }
  }
  async function restore(data) {
    let saved;try{saved=JSON.parse(sessionStorage.getItem(snapshotKey));}catch{}
    E.assert(saved&&saved.code===data.code&&saved.hostToken===data.token,'That host room is no longer available. Create a new room.',401);
    hostPeer=await openPeer(prefix+saved.code);room=saved;
    // Refreshing the TV pauses an active round so performers do not lose their place.
    if(room.phase>=0&&room.phase<7){
      if(room.paused){
        // Paused seconds and the original pause instant survive a TV reload.
        room.remaining=Math.max(0,Number(room.remaining)||0);
        room.pausedAt=room.pausedAt||room.savedAt||Date.now();
      }else{
        // Freeze at the last snapshot, rather than charging performers for downtime.
        const savedAt=room.savedAt||Date.now();
        room.remaining=Math.max(0,Math.ceil((room.deadline-savedAt)/1000));
        room.paused=true;room.pausedAt=savedAt;
      }
    }
    E.rooms.set(room.code,room);bindHost(hostPeer);saveRoom();
  }
  async function connect(code) {
    if(link?.open&&link.roomCode===code)return link;
    if(connecting){await connecting;if(link?.open&&link.roomCode===code)return link;}
    connecting=(async()=>{
      if(!guestPeer||guestPeer.destroyed)guestPeer=await openPeer();
      if(link)link.close();
      const connection=guestPeer.connect(prefix+code,{reliable:true,serialization:'json'});
      connection.roomCode=code;link=connection;
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{connection.close();reject(fail('The TV could not be reached. Keep its host tab open and check the room code.'));},12000);
        const rejectConnection=error=>{clearTimeout(timer);reject(error);};
        connection.on('open',()=>{clearTimeout(timer);resolve();});
        connection.on('error',()=>rejectConnection(fail('Connection interrupted. Reconnecting…')));
        connection.on('close',()=>rejectConnection(fail('The TV connection closed. Reconnecting…')));
        guestPeer.on('error',error=>{if(error.type==='peer-unavailable')rejectConnection(fail('Room not found. Check the code and keep the TV host open.',404));});
      });
      connection.on('data',message=>{
        const request=pending.get(message?.id);if(!request)return;
        pending.delete(message.id);clearTimeout(request.timer);
        message.status>=400?request.reject(fail(message.body?.error||'Controller request failed.',message.status)):request.resolve(message.body);
      });
      connection.on('close',()=>{for(const [id,p]of pending){clearTimeout(p.timer);p.reject(fail('Connection interrupted. Reconnecting…'));pending.delete(id);}});
      return connection;
    })();
    try{return await connecting;}finally{connecting=null;}
  }
  async function remote(endpoint,data) {
    let connection;
    try{connection=await connect(data.code);}catch(error){
      // During host refresh PeerServer briefly reports a missing peer. Existing
      // controllers must keep their credentials and retry, rather than rejoin.
      if(endpoint!=='join'&&error.status===404)throw fail('The TV is reconnecting. Keep this controller open.',503);
      throw error;
    }
    return new Promise((resolve,reject)=>{
      const id=++serial;
      const timer=setTimeout(()=>{pending.delete(id);reject(fail('The TV is not responding. Keep its browser tab open.'));},6000);
      pending.set(id,{resolve,reject,timer});
      try{connection.send({id,endpoint,data});}catch{clearTimeout(timer);pending.delete(id);reject(fail('Connection interrupted. Reconnecting…'));}
    });
  }
  async function request(path,data) {
    const [endpoint,query]=path.split('?');
    data=data||Object.fromEntries(new URLSearchParams(query||''));
    if(endpoint==='info')return {public:true,addresses:[],port:null};
    if(endpoint==='create')return create();
    const isHost=new URLSearchParams(location.search).get('mode')==='host';
    if(isHost){
      if(!room)await restore(data);
      E.assert(data.token===room.hostToken&&data.code===room.code,'Host session expired.',401);
      if(endpoint==='action'){E.action(room,null,data,true);saveRoom();}
      else E.assert(endpoint==='state','Unknown host request.');
      return clone(E.view(room,null,true));
    }
    return remote(endpoint,{...data,code:String(data.code||'').toUpperCase()});
  }
  setInterval(()=>{if(room){E.tickRoom(room);if(Date.now()-savingAt>1500){saveRoom();savingAt=Date.now();}}},250);
  window.addEventListener('beforeunload',saveRoom);
  window.LfsNetwork={request};
})();
