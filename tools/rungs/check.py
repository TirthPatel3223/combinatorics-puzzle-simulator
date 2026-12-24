"""Opens the solver rungs of every puzzle in a browser and checks that the solver's pieces were found on the 3D model.

    npm run dev                                     (or a preview of the build, in another terminal)
    python tools/rungs/check.py [--url URL] [--shots DIR] [--jobs 4] [--moments 2:before,2:after] [entry id ...]

Prints one line for every puzzle that fails: a sticker with nothing (or another colour) at its place, a piece without a mesh,
two pieces drawn as one, or an error on the page. Needs `pip install playwright` and Chrome.
"""
import argparse
import asyncio
import json
import sys
import time
from pathlib import Path

from playwright.async_api import async_playwright

ap = argparse.ArgumentParser()
ap.add_argument('names', nargs='*')
ap.add_argument('--url', default='http://localhost:5173/')
ap.add_argument('--shots')
ap.add_argument('--jobs', type=int, default=4)
ap.add_argument('--moments', default='')
ap.add_argument('--theme', default='light')
ap.add_argument('--size', default='1280x800')
ap.add_argument('--report')
args = ap.parse_args()
W, H = map(int, args.size.split('x'))


async def main() -> int:
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        ctx = await browser.new_context(viewport={'width': W, 'height': H}, color_scheme=args.theme, reduced_motion='reduce')
        page = await ctx.new_page()
        await page.goto(args.url)
        for _ in range(100):  # until the page listens
            await page.keyboard.press('Control+k')
            if await page.locator('#puzzle-library a[data-entry]').count():
                break
            await page.wait_for_timeout(100)
        entries = await page.eval_on_selector_all('#puzzle-library a[data-entry]', 'xs => xs.map(a => [a.dataset.entry, a.getAttribute("href")])')
        await page.close()
        if args.names:
            entries = [e for e in entries if e[0] in args.names]
        print(len(entries), 'puzzles', flush=True)
        queue = list(entries)
        results = {}

        async def one(name, href):
            page = await ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)[:200]))
            page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
            t = time.time()
            try:
                await page.goto(args.url + href.lstrip('./') + '&rungs=1')
                await page.wait_for_function('window.rungs && (window.rungs.error || window.rungs.ready)', timeout=100_000)
                r = await page.evaluate('window.rungs.error ? { error: window.rungs.error } : window.rungs.report')
                if args.shots and 'error' not in r:
                    for m in filter(None, args.moments.split(',')):
                        i, moment = m.split(':')
                        n = await page.evaluate('document.querySelectorAll("[data-rung]").length')
                        i = min(int(i), n) if int(i) > 0 else n + int(i)
                        await page.evaluate('([i, m]) => window.rungs.show(i, m)', [max(0, i - 1), moment])
                        await page.wait_for_timeout(120)
                        await page.screenshot(path=Path(args.shots) / (name + '-' + m + '.png').replace(':', '_'))
            except Exception as e:  # noqa: BLE001 - reported for this puzzle, the others go on
                r = {'error': str(e)[:200]}
            r['errors'] = errors
            r['seconds'] = round(time.time() - t, 1)
            results[name] = r
            await page.close()

        async def worker():
            while queue:
                await one(*queue.pop(0))

        await asyncio.gather(*(worker() for _ in range(args.jobs)))
        await browser.close()
    bad = 0
    for name, _ in entries:
        r = results[name]
        why = []
        if 'error' in r:
            why.append(r['error'])
        else:
            if r['lost']:
                why.append(f"{len(r['lost'])} of {r['stickers']} stickers not found, such as {r['lost'][0]}")
            if r['empty']:
                why.append(f"nothing at the places of colours {r['empty']}")
            if r['wrongColour']:
                why.append(f"{r['wrongColour']} wrong colours")
            if r['missing']:
                why.append(f"{len(r['missing'])} pieces without a mesh")
            if r['torn']:
                why.append(f"{len(r['torn'])} pairs drawn as one")
            if r['hidden']:
                why.append(f"({len(r['hidden'])} hidden)")
            if r['fit'] != '1 1 1 0 0 0':
                why.append(f"(fit {r['fit']} of {r['tries']})")
            if r['loose']:
                names = r['loose']
                why.append(f"({len(names)} loose: {sorted(set(names))[:4]})")
        why += r['errors'][:2]
        fails = [w for w in why if not w.startswith('(')]
        bad += bool(fails)
        if why:
            print('FAIL' if fails else 'note', name, '|', '; '.join(why), f"[{r['seconds']} s]")
    print(f'{len(entries) - bad} of {len(entries)} good, slowest {max(r["seconds"] for r in results.values())} s')
    if args.report:
        Path(args.report).write_text(json.dumps(results, indent=1), encoding='utf-8')
    return bad


sys.exit(1 if asyncio.run(main()) else 0)
