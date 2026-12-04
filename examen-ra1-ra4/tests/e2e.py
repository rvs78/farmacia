# Proves de punta a punta amb el servidor simulat (node tests/serve.mjs 8790). Ús: python3 tests/e2e.py [m]
import asyncio, json, sys, urllib.request
from playwright.async_api import async_playwright

BASE = 'http://localhost:8790'
URL = BASE + '/?api=/exec'
M = len(sys.argv) > 1 and sys.argv[1] == 'm'
OUT = '/tmp/exshots/'
errs = []

def KEY():
    return json.loads(urllib.request.urlopen(BASE + '/__key').read())
def wrong(k, qid):
    return next(o for o in 'abcd' if o != k[qid])
def sheet():
    return json.loads(urllib.request.urlopen(BASE + '/__sheet').read())
def http(path):
    urllib.request.urlopen(BASE + path).read()
def result_for(email):
    rows = sheet().get('Resultados', [])
    return next((r for r in rows[1:] if r[1] == email), None)

async def ctx_page(b, lang_tag):
    opts = {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True, 'device_scale_factor': 2} if M else {'viewport': {'width': 1366, 'height': 768}}
    c = await b.new_context(**opts)
    p = await c.new_page()
    p.on('pageerror', lambda e: errs.append(f'{lang_tag}: {e}'))
    p.on('console', lambda m: m.type == 'error' and 'ERR_EMPTY_RESPONSE' not in m.text and errs.append(f'{lang_tag} console: {m.text}'))
    return p

async def login(p, lang, name, surname, email, code='RIBOSOMA', shot=None):
    await p.goto(URL); await p.wait_for_timeout(200)
    if shot: await p.screenshot(path=OUT + f'{shot}-1-idioma.png', full_page=True)
    await p.click(f'[data-l={lang}]')
    await p.fill('[name=name]', name); await p.fill('[name=surname]', surname); await p.fill('[name=email]', email); await p.fill('[name=code]', code)
    if shot: await p.screenshot(path=OUT + f'{shot}-2-dades.png', full_page=True)
    await p.click('.idform [type=submit]'); await p.wait_for_timeout(150)
    if shot: await p.screenshot(path=OUT + f'{shot}-3-normes.png', full_page=True)
    await p.click('[data-start]'); await p.wait_for_selector('.qbox'); await p.wait_for_timeout(300)
    if await p.is_visible('#shield'):
        await p.click('[data-back-exam]'); await p.wait_for_timeout(300)

async def answer(p, qid_to_opt):
    for i in range(15):
        await p.click(f'.dot[data-go="{i}"]'); await p.wait_for_selector('.qbox')
        qid = f'q{i + 1:02d}'
        if qid in qid_to_opt:
            await p.click(f'.opt[data-o="{qid_to_opt[qid]}"]')

def check(c, msg):
    if not c: errs.append(msg); print('✗', msg)

async def main():
    tag = 'm' if M else 'd'
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        # 1) flux complet en català (o castellà en mòbil), amb 3 errors i 1 en blanc → 11/15
        lang = 'es' if M else 'ca'
        email = f'alumne.{tag}@isvh.cat'
        p = await ctx_page(b, 'flux')
        await login(p, lang, 'Laia', 'Serra Pons', email, shot=tag)
        check(not await p.is_visible('#shield'), 'escut visible després de començar')
        await p.screenshot(path=OUT + f'{tag}-4-pregunta.png', full_page=True)
        key = KEY(); ans = dict(key); ans.update({q: wrong(key, q) for q in ('q02', 'q06', 'q10')}); del ans['q15']
        await answer(p, ans)
        # canvi de resposta: la darrera val
        await p.click('.dot[data-go="0"]'); await p.click(f'.opt[data-o="{wrong(key, "q01")}"]'); await p.click(f'.opt[data-o="{key["q01"]}"]')
        await p.click('.dot[data-go="4"]'); await p.check('[data-flag]')
        # ordre barrejat però estable
        o1 = await p.eval_on_selector_all('.opt', 'e => e.map(x => x.dataset.o).join("")')
        await p.click('.dot[data-go="5"]'); await p.click('.dot[data-go="4"]')
        o2 = await p.eval_on_selector_all('.opt', 'e => e.map(x => x.dataset.o).join("")')
        check(o1 == o2, 'l\'ordre de les opcions ha de ser estable')
        # cap pista de correcció a la pàgina
        html = await p.content()
        check('correct' not in html.lower() or 'correcta' in html.lower(), 'no hi ha marques de correcció')
        await p.click('[data-review] >> nth=0'); await p.wait_for_selector('.review')
        blanks = await p.eval_on_selector_all('.rcard.blank', 'e => e.length')
        check(blanks == 1, f"repàs: 1 en blanc (n'hi ha {blanks})")
        check(await p.eval_on_selector_all('.rcard.flag', 'e => e.length') == 1, 'repàs: 1 marcada')
        await p.screenshot(path=OUT + f'{tag}-5-repas.png', full_page=True)
        await p.click('[data-send]'); await p.wait_for_selector('.modal')
        await p.screenshot(path=OUT + f'{tag}-6-confirma.png')
        await p.click('[data-yes]'); await p.wait_for_selector('.sent', timeout=10000)
        txt = await p.inner_text('.sent')
        check('/10' not in txt and 'nota:' not in txt.lower(), 'la pantalla final no mostra la nota')
        await p.screenshot(path=OUT + f'{tag}-7-enviat.png', full_page=True)
        r = result_for(email)
        check(r and r[7] == 11 and abs(r[9] - 7.33) < 0.01, f'nota 11/15 = 7,33 (fila: {r and r[7:10]})')
        check(r and r[6] == 'manual' and r[3] == lang, 'tipus d\'enviament i idioma')
        # recarregar després d'enviar: segueix a «enviat»
        await p.reload(); await p.wait_for_timeout(300)
        check(await p.is_visible('.sent'), 'després de recarregar continua enviat')

        # 2) sortides de pantalla: a la 2a es bloqueja i s'envia
        p2 = await ctx_page(b, 'sortides')
        email2 = f'sortides.{tag}@isvh.cat'
        await login(p2, 'ca', 'Pau', 'Gil', email2)
        await p2.click('.opt >> nth=0')
        for k in range(2):
            await p2.evaluate("() => { document.hasFocus = () => false; window.dispatchEvent(new Event('blur')); }")
            await p2.wait_for_timeout(300)
            if k == 0:
                check(await p2.is_visible('#shield'), 'escut quan surt')
                check('si tornes a sortir' in (await p2.inner_text('#shield')).lower(), 'avís a la 1a sortida')
                await p2.screenshot(path=OUT + f'{tag}-8-escut.png')
            if k < 1:
                await p2.evaluate("() => { document.hasFocus = () => true; window.dispatchEvent(new Event('focus')); }")
                await p2.wait_for_timeout(300)
                check(not await p2.is_visible('#shield'), f'escut desapareix en tornar ({k + 1})')
        await p2.wait_for_selector('.sent', timeout=10000)
        r2 = result_for(email2)
        check(r2 and r2[6] == 'bloqueado por salidas de pantalla' and r2[16] == 2, f'bloquejat a la 2a sortida (fila: {r2 and r2[6:17]})')
        check(r2 and 'altre-programa' in str(r2[17]), 'incidències registrades')

        # 3) temps esgotat amb un tall de xarxa: s'envia quan torna la connexió
        p3 = await ctx_page(b, 'temps')
        email3 = f'temps.{tag}@isvh.cat'
        await login(p3, 'es', 'Nil', 'Roca', email3)
        await p3.click('.opt >> nth=1')
        http('/__offline?on=1')
        await p3.evaluate("() => { window.__exam.state.deadline = Date.now() + 2500; }")
        await p3.wait_for_selector('.sending', timeout=8000)
        await p3.screenshot(path=OUT + f'{tag}-9-enviant.png')
        await p3.wait_for_timeout(2500)
        check(result_for(email3) is None, 'sense xarxa no hi ha fila')
        http('/__offline?on=0')
        await p3.wait_for_selector('.sent', timeout=20000)
        r3 = result_for(email3)
        check(r3 and r3[6].startswith('tiempo agotado') and r3[7] in (0, 1), f'enviat per temps (fila: {r3 and r3[6:10]})')

        # 4) un altre equip amb el mateix correu no pot entrar; el codi erroni torna a les dades
        p4 = await ctx_page(b, 'altre')
        await p4.goto(URL); await p4.click('[data-l=ca]')
        await p4.fill('[name=name]', 'X'); await p4.fill('[name=surname]', 'Y'); await p4.fill('[name=email]', 'gmail@gmail.com'); await p4.fill('[name=code]', 'RIBOSOMA')
        await p4.click('.idform [type=submit]')
        check(await p4.is_visible('.err'), 'correu de fora del centre rebutjat')
        await p4.fill('[name=email]', email); await p4.click('.idform [type=submit]'); await p4.click('[data-start]'); await p4.wait_for_timeout(500)
        check('ja ha enviat' in (await p4.inner_text('.err')).lower(), 'un correu que ja ha enviat no pot tornar a començar')

        # 5) NESE: temps ampliat
        p5 = await ctx_page(b, 'nese')
        await login(p5, 'ca', 'Nesa', 'Prova', 'nese.prova@isvh.cat')
        t = await p5.inner_text('#clockv')
        check(t.startswith('32') or t.startswith('33'), f'temps NESE 33 min (es veu {t})')
        await p5.click('[data-a11y]'); await p5.wait_for_selector('.modal')
        await p5.click('[data-fs="2"]'); await p5.check('[data-a=hc]'); await p5.check('[data-a=space]')
        await p5.screenshot(path=OUT + f'{tag}-10-a11y.png')
        await p5.click('[data-close]'); await p5.wait_for_timeout(200)
        await p5.screenshot(path=OUT + f'{tag}-11-gran.png', full_page=True)
        # desbordament horitzontal
        ov = await p5.evaluate('() => document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check(ov <= 2, f'sense desbordament amb lletra molt gran ({ov}px)')

        await b.close()
    print('ERRORS:', errs if errs else 'cap')

asyncio.run(main())
