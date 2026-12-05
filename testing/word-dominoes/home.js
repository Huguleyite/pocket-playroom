// Local files can always reach the live family hub; hosted copies stay on their origin.
const familyGamesLink=document.getElementById('familyGamesLink');
if(location.protocol==='http:'||location.protocol==='https:')familyGamesLink.href='/families-and-games.html';
familyGamesLink.addEventListener('click',()=>{
 cancelIntermissionTimer();stopPartyVoice();clearInterval(app.hotTimer);
 if(app.wheelAnimId)cancelAnimationFrame(app.wheelAnimId);
 if(app.peer){try{app.peer.destroy();}catch(e){}}
});
