/* Testing links use the production v1 token format and point to the preview. */
(() => {
  const tokenFrom = url => url.searchParams.get('challenge') ??
    (url.hash.startsWith('#challenge/') ? url.hash.slice(11) : null);
  const raw = tokenFrom(new URL(location.href));
  const variants = ['balanced-v1', 'balanced-v2', 'wired-v3'];
  const prefix = 'pocket-playroom:testing:binario:';
  const encode = challenge => btoa(JSON.stringify(challenge)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let incoming = null;
  let invalid = false;
  let variant = 'wired-v3';

  function decode(value) {
    if (!value || value.length > 1200) throw new Error('Invalid challenge');
    const c = JSON.parse(atob(value.replace(/-/g, '+').replace(/_/g, '/')));
    const date = new Date(c.day + 'T12:00:00Z');
    if (c.v !== '1' || c.id !== 'binario' || !/^\d{4}-\d{2}-\d{2}$/.test(c.day) ||
        !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== c.day ||
        !Number.isSafeInteger(c.seed) || c.seed < 0 || c.seed > 4294967295 ||
        !Number.isSafeInteger(c.target) || c.target < 0 || c.target > 1000000000 ||
        !['daily', 'extra'].includes(c.mode) ||
        (c.variant !== undefined && !variants.includes(c.variant))) throw new Error('Unsupported challenge');
    return c;
  }

  if (raw) {
    try { incoming = decode(raw); }
    catch { invalid = true; }
  }

  function key(name) {
    return incoming ? `pocket:challenge:${raw}:${name}` : name;
  }

  const storage = {
    getItem(name) { return localStorage.getItem(prefix + key(name)); },
    setItem(name, value) { localStorage.setItem(prefix + key(name), value); },
    legacyItem(name) { return localStorage.getItem(key(name)); },
  };

  function link(id, data) {
    const c = {
      v: '1', id, day: data.day, seed: incoming?.seed ?? 0,
      mode: data.mode, target: data.value, variant: data.variant,
    };
    const token = encode(c);
    decode(token);
    const url = new URL('./', location.href);
    url.searchParams.set('challenge', token);
    return url.href;
  }

  const metric = () => ({ unit: variant === 'wired-v3' ? 'seconds' : 'moves', lower: true });
  function compare(id, value) {
    if (incoming?.id !== id) return '';
    if (value === incoming.target) return 'You tied the challenge.';
    return value < incoming.target ? 'You beat the challenge!' : 'Challenge complete.';
  }

  window.PocketChallenge = Object.freeze({
    incoming, invalid, storage, metric, link, compare,
    previewLink(input) {
      const token = tokenFrom(new URL(input));
      decode(token);
      const url = new URL('./', location.href);
      url.searchParams.set('challenge', token);
      return url.href;
    },
    setVariant(value) { variant = value; },
  });
})();
