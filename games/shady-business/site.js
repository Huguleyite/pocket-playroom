/* Small Pocket Playroom adapter. No gameplay, rendering or audio changes. */
(() => {
  'use strict';
  const NIGHT = 'room-for-play:night', ID = 'shady-business';
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  let applyNight;
  const sharedNight = fallback => {
    const prefs = read(NIGHT);
    return typeof prefs?.overrides?.[ID] === 'boolean' ? prefs.overrides[ID] :
      typeof prefs?.global === 'boolean' ? prefs.global : fallback;
  };
  const acceptNight = value => { if (typeof value === 'boolean') applyNight?.(value); };
  window.ShadySite = {
    begin() { document.getElementById('site-completion').hidden = true; },
    connectNight(apply, fallback) { applyNight = apply; acceptNight(sharedNight(fallback)); },
    publishNight(value) {
      const prefs = read(NIGHT) || {};
      write(NIGHT, {...prefs, overrides: {...prefs.overrides, [ID]: value}});
    },
    complete({day, level, stars, streak}) {
      const badge = document.getElementById('site-completion');
      if (day !== null) {
        const date = new Date(day * 864e5).toISOString().slice(0, 10);
        write('room-for-play:completed:' + ID, date);
        badge.textContent = `Daily complete · ${streak} day${streak === 1 ? '' : 's'} in your streak`;
      } else badge.textContent = `Level ${level + 1} complete · ${stars} of 3 stars`;
      badge.hidden = false;
    }
  };
  addEventListener('storage', event => {
    if (event.key === NIGHT || event.key === null) acceptNight(sharedNight(false));
  });
  addEventListener('room:night', event => acceptNight(event.detail));
  addEventListener('message', event => {
    if (event.source === parent && event.origin === location.origin && event.data?.type === 'room:night')
      acceptNight(event.data.enabled);
  });
  const instructions = document.getElementById('site-instructions');
  const instructionsKey = 'pocket-playroom:instructions:v1:' + ID;
  document.getElementById('site-help').onclick = () => instructions.showModal();
  document.getElementById('site-instructions-close').onclick = () => instructions.close();
  instructions.addEventListener('close', () => { write(instructionsKey, true); document.getElementById('c').focus({preventScroll:true}); });
  const privacy = document.getElementById('site-privacy-dialog');
  document.getElementById('site-privacy').onclick = () => privacy.showModal();
  document.getElementById('site-privacy-close').onclick = () => privacy.close();
  dispatchEvent(new Event('shady:site-ready'));
  if (!read(instructionsKey)) instructions.showModal();
})();
