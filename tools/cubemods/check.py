"""Writes jobs for shot.mjs that check every puzzle in the browser: python check.py outprefix PARTS"""
import json, re, sys
pre, parts = sys.argv[1], int(sys.argv[2])
every = re.findall(r"\{ id: '([^']+)'", open('src/cubemods/ids.ts', encoding='utf8').read())
JS = """(async () => {
  const q = (s) => document.querySelector(s), nap = (ms) => new Promise((r) => setTimeout(r, ms)), till = async (f, ms = 20000) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await nap(40); return !!f(); };
  const status = () => q('[data-ref=status]').textContent, out = {};
  await till(() => q('[data-ref=status]') && !status().startsWith('Building'));
  const wide = () => { const w = document.documentElement; const bad = [...document.querySelectorAll('#panel *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length; return w.scrollWidth <= innerWidth && !bad; };
  out.fits = wide(); out.start = status();
  // pixels between neighbouring turn buttons, 8 on every puzzle
  const boxes = [...document.querySelectorAll('.mv')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect()); out.gap = Math.round(Math.min(...boxes.flatMap((a, i) => boxes.slice(i + 1).map((b) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)))));
  const c = q('.stage canvas, #stage canvas, canvas'), b = c.getBoundingClientRect(), at = { clientX: b.x + b.width / 2 + 25, clientY: b.y + b.height / 2 + 12, bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true };
  c.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 })); c.dispatchEvent(new PointerEvent('pointerdown', at)); c.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 })); await nap(150);
  out.click = !q('[data-action=undo]').disabled; out.clickListed = +q('[data-ref=count]').textContent; await nap(700); q('[data-action=reset]').click(); await nap(100);
  const r = q('[data-ref=speed]'); r.value = r.max; r.dispatchEvent(new Event('input')); q('[data-action=scramble]').click();
  const t0 = performance.now(); out.found = await till(() => document.querySelector('[data-ref=scrambleText] span') && !q('[data-ref=scrambleBox]').hidden); out.wait = Math.round(performance.now() - t0); out.played = await till(() => !document.querySelector('[data-ref=scrambleText] .is-ahead'), 30000); out.listed = document.querySelectorAll('[data-ref=scrambleText] span').length; out.moves = +q('[data-ref=count]').textContent; out.scrambled = status(); out.fits2 = wide();
  for (let i = 0; i < 200 && !q('[data-action=undo]').disabled; i++) q('[data-action=undo]').click(); await nap(200); out.undone = status();
  // only an applied algorithm is listed under Moves: clickListed and moves are 0, applied is its length
  const alg = q('[data-ref=alg]'); alg.value = alg.placeholder; q('[data-ref=algForm]').requestSubmit(); out.applied = +q('[data-ref=count]').textContent; return out; })()"""
for k in range(parts):
    json.dump([dict(url=f'/?puzzle={i}', w=w, h=h, load=2500, steps=[dict(js=JS)]) for i in every[k::parts] for w, h in ((1280, 820), (390, 844))], open(f'{pre}{k}.json', 'w'))
