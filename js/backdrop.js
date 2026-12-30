/* A picture of one's own behind the page (Settings, Appearance, Background, Picture). The file is made small here, before it is sent: nothing of the original is kept, neither its size nor where it was
   taken. It lies in a private place of the account (bucket sm-backgrounds, a folder per person), so it is there on every device, and nobody else can open it. This device keeps a copy, so it is there at
   once the next time. What is known about it is part of My view (look.js, pic). Rules: js/backdrop-rules.js. Loaded before look.js. */
window.Backdrop = (function () {
  const BD = window.BackdropRules, KEEP = 'sm-backdrop', name = id => `/${KEEP}/${id}`; let cloud = null, url = '', have = '', asked = '', lost = '', div = null;
  const cloudOf = (sb, uid) => { const box = () => sb.storage.from('sm-backgrounds'); return {
    put: async (id, blob) => { const { error } = await box().upload(`${uid}/${id}`, blob, { contentType: blob.type, cacheControl: '31536000' }); if (error) throw error; },
    get: async id => { const { data, error } = await box().download(`${uid}/${id}`); if (error) throw error; return data; },
    list: async () => { const { data, error } = await box().list(uid); if (error) throw error; return data.map(f => f.name); },
    drop: async ids => { if (ids.length) await box().remove(ids.map(id => `${uid}/${id}`)); } }; };
  /* Only for somebody who is signed in here: on the page for signing in nobody's picture is shown. */
  const inside = () => { if (cloud) return true; try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } };
  const active = p => !!(p && p.on && p.id && p.id !== lost && inside());
  const shelf = async f => { try { return await f(await caches.open(KEEP)); } catch (e) { return null; /* no such shelf in this browser: it is fetched each time */ } };
  const keep = (id, blob) => shelf(async c => { for (const k of await c.keys()) if (!k.url.endsWith(id)) await c.delete(k); await c.put(name(id), new Response(blob)); });
  function hang(id, blob) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); have = id; document.documentElement.style.setProperty('--pic', `url("${url}")`); div.classList.add('here'); }
  /* The view changed, or somebody signed in. */
  async function look() {
    const p = Look.get().pic; if (!div) { div = document.createElement('div'); div.className = 'lk-pic'; div.setAttribute('aria-hidden', 'true'); document.body.prepend(div); }
    if (!active(p) || have === p.id || asked === p.id) return; const id = asked = p.id; div.classList.remove('here');
    const near = await shelf(async c => { const r = await c.match(name(id)); return r && r.blob(); }); let blob = near;
    if (!blob && cloud) try { blob = await cloud.get(id); keep(id, blob); } catch (e) { if (asked === id) asked = ''; /* It is gone: the colours come back. No connection: they stay until there is one. */ lost = id; Look.draw(); return; }
    if (asked === id) asked = ''; if (blob && Look.get().pic.id === id) hang(id, blob);
  }
  function use(c) { cloud = c; lost = ''; asked = ''; Look.draw(); }
  async function out() { cloud = null; await shelf(() => caches.delete(KEEP)); }

  /* ---------- a new one ---------- */
  const draw = (img, [w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: w < 100 }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c; };
  const open = async f => { if (window.createImageBitmap) try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { /* the other way */ }
    const i = new Image(), u = URL.createObjectURL(f); try { i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } };
  const pack = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
  /* { blob, ext, low, high, tint } of the file somebody chose. */
  async function make(f) {
    if (f.size > BD.MOST) throw new Error(_t('That picture is too large. Choose one of up to 40 MB.')); let img; try { img = await open(f); } catch (e) { throw new Error(_t('This browser cannot open that picture. Choose a JPG, PNG or WebP.')); }
    const w = img.width, h = img.height; if (!w || !h) throw new Error(_t('This browser cannot open that picture. Choose a JPG, PNG or WebP.')); let long = BD.LONG, blob = null, ext = 'webp';
    /* What was clear in a PNG is paper here. */
    const flat = size => { const c = document.createElement('canvas'); [c.width, c.height] = size; const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, ...size); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, ...size); return c; };
    for (let q = .84; ; q -= .08) { const c = flat(BD.fit(w, h, long)); blob = await pack(c, 'image/webp', q); ext = 'webp'; if (!blob || blob.type !== 'image/webp') { blob = await pack(c, 'image/jpeg', q); ext = 'jpg'; } if (!blob) throw new Error(_t('This browser cannot open that picture. Choose a JPG, PNG or WebP.')); if (blob.size <= BD.HEAVY) break; if (q < .6) { long = Math.round(long * .8); q = .84; } if (long < 900) break; }
    const small = draw(flat(BD.fit(w, h, 64)), BD.fit(w, h, 64)), m = BD.measure(small.getContext('2d').getImageData(0, 0, small.width, small.height).data); if (img.close) img.close(); return { blob, ext, ...m };
  }
  /* It is behind the page as soon as it is saved. The one before it stays until the next one comes, so Undo has something to bring back. */
  async function add(f) {
    if (!cloud) throw new Error(_t('Sign in first.')); const { blob, ext, ...m } = await make(f), id = `${crypto.randomUUID()}.${ext}`, was = Look.get().pic;
    try { await cloud.put(id, blob); } catch (e) { throw new Error(_t('The picture could not be saved. Check your connection and try again.')); }
    await keep(id, blob); hang(id, blob); Look.set({ pic: { ...was, ...m, id, on: true } }); cloud.list().then(l => cloud.drop(l.filter(n => n !== id && n !== was.id))).catch(() => {});
  }
  /* Taken away: the file goes too, a moment later, for as long as Undo is offered. */
  function remove() {
    const was = Look.get().pic, c = cloud; Look.set({ pic: { ...was, on: false, id: '' } }); const t = setTimeout(() => { if (Look.get().pic.id !== was.id && c) { c.drop([was.id]).catch(() => {}); shelf(s => s.delete(name(was.id))); } }, 9000);
    toast(_t('Picture removed'), 7000, { label: _t('Undo'), run: () => { clearTimeout(t); Look.set({ pic: was }); if (Settings.page() === 'appearance') Look.panel(); } });
  }
  return { cloud: cloudOf, use, out, look, active, add, remove, make };
})();
