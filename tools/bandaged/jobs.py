"""Writes a job for shot.mjs: python jobs.py out.json W H ids|all [step...]; steps: corner face edge scramble names alg=<text>"""
import json, os, re, sys
out, w, h, ids, *steps = sys.argv[1:]
EXTRA = os.environ.get('EXTRA', '')
every = re.findall(r"\{ id: '([^']+)'", open('src/bandaged/ids.ts', encoding='utf8').read())
jobs = []
for i in every if ids == 'all' else ids.split(','):
    s = [{'js': "new Promise(ok => { const t0 = performance.now(); const t = setInterval(() => { const e = document.querySelector('[data-ref=status]'); if ((e && !e.textContent.startsWith('Building')) || performance.now() - t0 > 15000) { clearInterval(t); ok(e?.textContent) } }, 50) })"}, {'wait': 400}]
    for k in steps:
        if k in ('corner', 'face', 'edge'): s += [{'js': f"document.querySelector('[data-view={k}]').click()"}, {'wait': 700}]
        elif k == 'scramble': s += [{'js': "(() => { const r = document.querySelector('[data-ref=speed]'); r.value = r.max; r.dispatchEvent(new Event('input')); document.querySelector('[data-action=scramble]').click(); })()"}, {'js': "new Promise(ok => { const t0 = performance.now(); const t = setInterval(() => { const n = document.querySelectorAll('[data-ref=scrambleText] .is-ahead').length; if (!n || performance.now() - t0 > 20000) { clearInterval(t); ok(n + ' left, ' + document.querySelector('[data-ref=status]').textContent) } }, 50) })"}, {'wait': 300}]
        elif k == 'names': s += [{'js': "document.querySelector('[data-ref=labels]').click()"}, {'wait': 300}]
        elif k.startswith('alg='): s += [{'js': f"(() => {{ document.querySelector('[data-ref=alg]').value = {json.dumps(k[4:])}; document.querySelector('[data-ref=algForm]').requestSubmit(); }})()"}, {'wait': 3500}]
        s.append({'shot': f"{i}.{k.split('=')[0]}.png"})
    jobs.append({'url': f'/?puzzle={i}{EXTRA}', 'w': int(w), 'h': int(h), 'load': 800, 'steps': s})
json.dump(jobs, open(out, 'w'))
