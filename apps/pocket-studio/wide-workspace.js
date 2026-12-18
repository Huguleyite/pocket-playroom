/* Approved A desktop rail / B unfolded editors. Moves existing controls only. */
(async()=>{
 'use strict';
 if(!window.pocketTools?.captureProject)await new Promise(resolve=>addEventListener('pocket-tools-ready',resolve,{once:true}));
 await beatmaker.ready;
 const by=id=>document.getElementById(id),root=by('workspace'),song=by('bm-song'),mix=by('studio-mix'),exports=by('export-section');
 if(!song||!mix||!exports)return;
 const rail=document.createElement('aside');rail.id='studio-wide-rail';rail.setAttribute('aria-label','Song, mix and export');rail.hidden=true;root.append(rail);
 const songPanel=document.createElement('section');songPanel.id='studio-song-panel';songPanel.className='c';songPanel.setAttribute('aria-labelledby','studio-song-title');
 song.querySelector('summary').id='studio-song-title';
 const songHome=document.createComment('Song builder phone position');song.before(songHome);
 const homes=new Map([[song,songHome]]);
 for(const node of [mix,exports]){const home=document.createComment(node.id+' compact position');home.workspaceSectionId=node.id;node.before(home);homes.set(node,home);}
 const coarse=matchMedia('(pointer:coarse)'),desktop=matchMedia('(min-width:1200px)'),unfolded=matchMedia('(min-width:680px)');
 let mode='phone',wide=false,phoneSongOpen=song.open,wideSongOpen=true;
 const editorPanels=[];
 function editorPanel(id,title,nodes){
   if(!nodes.length||!nodes[0])return;
   const details=document.createElement('details');details.id=id;details.className='studio-editor-details';
   const summary=document.createElement('summary');summary.textContent=title;details.append(summary);
   const positions=nodes.map(node=>{const home=document.createComment(id+' control position');node.before(home);return [node,home];});
   editorPanels.push({details,positions});
 }
 editorPanel('studio-hit-details','Hit details · timing & style',[by('rhythm-editor')]);
 editorPanel('studio-beat-sound-details','Selected sound & effects',[by('beatmaker').querySelector('.studio-beat-bottom')]);
 const bassEditor=by('bm-808-editor'),bassExact=by('bm-808-start').closest('.bm-controls');
 editorPanel('studio-bass-note-details','Edit 808 notes & recording',[...bassEditor.children].slice([...bassEditor.children].indexOf(bassExact)));
 const beat=by('beatmaker'),foldMoves=[];
 let folded=false;
 const primary=document.createElement('section');primary.id='studio-beat-primary';primary.className='c';primary.setAttribute('aria-label','Beat and 808 grids');
 const secondary=document.createElement('section');secondary.id='studio-beat-secondary';secondary.className='c';secondary.setAttribute('aria-labelledby','studio-beat-secondary-title');
 const secondaryTitle=document.createElement('h2');secondaryTitle.id='studio-beat-secondary-title';secondaryTitle.className='h';secondaryTitle.textContent='Sound, recording & 808';secondary.append(secondaryTitle);
 const bassSettings=document.createElement('details');bassSettings.id='studio-bass-settings';
 const bassSummary=document.createElement('summary');bassSummary.textContent='808 settings & notes';bassSettings.append(bassSummary);
 const gridSettings=document.createElement('details');gridSettings.id='studio-beat-grid-settings';const gridSummary=document.createElement('summary');gridSummary.textContent='Pattern & grid settings';gridSettings.append(gridSummary);
 const lane=document.createElement('section');lane.id='studio-808-lane';lane.setAttribute('aria-label','808 notes');
 const laneHeading=document.createElement('div');laneHeading.className='r studio-808-heading';
 const laneTitle=document.createElement('h3');laneTitle.textContent='808';const editBass=document.createElement('button');editBass.type='button';editBass.textContent='Edit 808';editBass.setAttribute('aria-controls','studio-bass-settings');
 editBass.onclick=()=>{bassSettings.open=true;by('studio-bass-note-details').open=true;bassSettings.scrollIntoView({block:'nearest'});};laneHeading.append(laneTitle,editBass);lane.append(laneHeading);
 const sound=by('studio-beat-sound-details')||editorPanels.find(p=>p.details.id==='studio-beat-sound-details').details,recordOptions=by('bm-record-options');
 const panelObserver=new MutationObserver(()=>syncPanels());
 function syncPanels(){if(!folded)return;lane.hidden=bassEditor.hidden;sound.hidden=recordOptions.hidden=gridSettings.hidden=by('bm-editor').hidden;by('bm-bar').closest('label').hidden=by('bm-bar').options.length<=1;}
 function relocate(node,target){const home=document.createComment('unfolded control position');node.before(home);foldMoves.push([node,home]);target.append(node);}
 function restoreFold(){
   if(!folded)return;panelObserver.disconnect();
   for(const [node,home]of foldMoves.reverse()){home.after(node);home.remove();}
   foldMoves.length=0;primary.remove();secondary.remove();lane.remove();bassSettings.remove();gridSettings.remove();sound.hidden=recordOptions.hidden=false;by('bm-bar').closest('label').hidden=false;folded=false;
 }
 function compactFold(){
   if(folded)return;
   const children=[...beat.children].filter(node=>!node.classList.contains('layout-controls'));
   beat.append(primary,secondary);secondary.append(gridSettings,bassSettings);
   const bass=beat.querySelector('.studio-bass'),advanced=by('bm-settings');
   for(const node of children)relocate(node,node===bass?bassSettings:node===advanced?secondary:primary);
   relocate(by('bm-copy'),gridSettings);relocate(by('bm-preset').closest('label'),gridSettings);relocate(by('bm-step-view').querySelector('.bm-controls'),gridSettings);relocate(by('bm-bar').closest('label'),beat.querySelector('.bm-pattern-group>.bm-controls'));relocate(by('bm-fill'),gridSettings);relocate(by('bm-status'),secondary);
   relocate(sound,secondary);relocate(recordOptions,secondary);
   primary.append(lane);relocate(by('bm-808-bar').closest('label'),laneHeading);relocate(by('bm-808-ruler'),lane);relocate(by('bm-808-track'),lane);
   folded=true;syncPanels();panelObserver.observe(bassEditor,{attributes:true,attributeFilter:['hidden']});panelObserver.observe(by('bm-editor'),{attributes:true,attributeFilter:['hidden']});panelObserver.observe(by('bm-bar'),{childList:true});
 }
 const ideas=document.createElement('button');ideas.id='studio-ideas-open';ideas.type='button';ideas.textContent='Ideas';ideas.setAttribute('aria-controls','studio-ideas');
 ideas.onclick=async()=>{await pocketTools.showScreen('studio');const panel=by('studio-ideas');panel.open=true;panel.scrollIntoView({block:'center'});by('ideas-save-as').focus({preventScroll:true});};
 by('studio-screen-nav').append(ideas);
 const arrangement=document.createElement('div');arrangement.id='studio-arranging';arrangement.hidden=true;arrangement.setAttribute('role','status');
 const arrangementText=document.createElement('span');arrangementText.textContent='Arranging sections — finish arranging to return to the automatic layout.';
 const finish=document.createElement('button');finish.id='studio-finish-arranging';finish.type='button';finish.textContent='Finish arranging';finish.onclick=()=>by('layout-lock').click();arrangement.append(arrangementText,finish);by('transport-section').append(arrangement);
 function restore(){
   if(!wide)return;
   const editingSong=song.contains(document.activeElement);
   restoreFold();
   wideSongOpen=song.open;
   for(const [node,home]of homes)home.after(node);
   for(const {details,positions}of editorPanels){for(const [node,home]of positions)home.after(node);details.remove();}
   song.open=editingSong||phoneSongOpen;if(editingSong)for(let parent=song.parentElement;parent&&parent!==root;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;rail.hidden=true;wide=false;
 }
 function arrange(){
   const focus=document.activeElement;
   const caret=typeof focus?.selectionStart==='number'?[focus.selectionStart,focus.selectionEnd,focus.selectionDirection]:null;
   const next=by('layout-lock').getAttribute('aria-pressed')!=='true'?'custom':!unfolded.matches?'phone':desktop.matches&&!coarse.matches?'desktop':'unfolded';
   if(next===mode&&document.body.dataset.studioLayout===next&&wide===['desktop','unfolded'].includes(next))return;
   if(next!=='unfolded')restoreFold();
   if(!['desktop','unfolded'].includes(next))restore();
   else if(!wide){phoneSongOpen=song.open;for(const node of [mix,exports])node.before(homes.get(node));songPanel.append(song);rail.replaceChildren(songPanel,mix,exports);rail.hidden=false;song.open=wideSongOpen;for(const {details,positions}of editorPanels){positions[0][1].after(details);details.append(...positions.map(([node])=>node));}wide=true;}
   mode=next;document.body.dataset.studioLayout=mode;
   if(mode==='unfolded')compactFold();
   arrangement.hidden=mode!=='custom';
   if(focus?.isConnected&&focus!==document.body){focus.focus({preventScroll:true});if(caret)focus.setSelectionRange(...caret);}
 }
 addEventListener('chordially:layout-before-change',()=>{restore();mode='phone';document.body.dataset.studioLayout='custom';});
 addEventListener('chordially:layout-changed',arrange);
 for(const query of [coarse,desktop,unfolded])query.addEventListener('change',arrange);
 addEventListener('resize',arrange);
 document.addEventListener('pointerup',e=>{if(!wide)return;const hit=!!e.target.closest('#rhythm-lanes .rhythm-hit'),bass=!!e.target.closest('#bm-808-track');queueMicrotask(()=>{if(!wide)return;if(hit)by('studio-hit-details').open=true;if(bass){by('studio-bass-note-details').open=true;if(folded)bassSettings.open=true;}});},true);
 document.addEventListener('click',e=>{if(wide&&e.target.closest('#beatmaker .bm-row-label'))queueMicrotask(()=>{if(wide)by('studio-beat-sound-details').open=true;});},true);
 document.body.dataset.studioLayout='phone';arrange();
 window.pocketWideWorkspace={inspect:()=>({mode,wide})};
})();
