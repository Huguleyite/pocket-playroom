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
  // Measure the actual visible UI instead of subtracting a fixed amount from screen height.
  // This handles wrapped controls, win messages, font loading, browser bars and rotation.
  const main = document.querySelector('body > main'), board = document.getElementById('c');
  let fitFrame = 0;
  const fitBoard = () => {
    fitFrame = 0;
    const height = Math.floor(Math.min(innerHeight, window.visualViewport?.height || innerHeight));
    main.style.setProperty('--shady-viewport-height', height + 'px');
    if (document.getElementById('play').hidden) return;
    const style = getComputedStyle(main);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const landscape = matchMedia('(min-width:650px) and (max-height:600px) and (orientation:landscape)').matches;
    const items = [...main.children].flatMap(element => element.id === 'play' ? [...element.children] : [element])
      .filter(element => element.getClientRects().length && element.id !== 'stage');
    const chrome = items.reduce((sum, element) => sum + element.getBoundingClientRect().height, 0);
    const gaps = (parseFloat(style.rowGap) || 0) * items.length;
    const availableHeight = Math.max(0, height - padding - (landscape ? 0 : chrome + gaps) - 2);
    const width = Math.max(0, Math.min(800, document.getElementById('stage').clientWidth, availableHeight * 1500 / 1320));
    const value = Math.floor(width) + 'px';
    if (main.style.getPropertyValue('--shady-board-width') !== value) main.style.setProperty('--shady-board-width', value);
  };
  const queueFit = () => { if (!fitFrame) fitFrame = requestAnimationFrame(fitBoard); };
  addEventListener('resize', queueFit, {passive:true});
  window.visualViewport?.addEventListener('resize', queueFit, {passive:true});
  const observer = new ResizeObserver(queueFit);
  for (const element of [main.querySelector('header'), main.querySelector('.site-nav'), main.querySelector('.top'), document.getElementById('say'), document.getElementById('tools'), document.getElementById('won'), document.getElementById('preferences'), main.querySelector('.site-footer')]) observer.observe(element);
  new MutationObserver(queueFit).observe(main, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['hidden']});
  document.fonts?.ready.then(queueFit);
  fitBoard();
  dispatchEvent(new Event('shady:site-ready'));
  if (!read(instructionsKey)) instructions.showModal();
})();
