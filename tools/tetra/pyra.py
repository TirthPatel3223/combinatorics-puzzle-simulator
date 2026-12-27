"""Photos of the Pyraminx family (docs/pyraminxes.md), for layover.py and rectify.py.
file: under dev-assets/pyr29; at: x0,y0,x1,y1 of the puzzle in thousandths of the photo's longer side.
Bare plastic: hues = range of cv2 hues per face, faces = which face of the model each is (0-3 = D R L F).
Black plastic: `sat`, `val` = what counts as a sticker."""
P = lambda puzzle, file, at=None, **k: dict(puzzle=puzzle, file='../pyr29/' + file, **({'at': at} if at else {}), **k)
GREEN, CREAM, BLUE = [62, 100], [10, 40], [88, 112]
def two(puzzle, file, at, left, right, **k): return P(puzzle, file, at, faces=[2, 3], hues=[left, right], flat=1, **{**dict(sat=36, white=236, groove=9), **k})
M = 'photos/moyu-%s-pyraminx_0.jpg'
PHOTOS = {
 'twist1': two('moyu-corner-twist-pyraminx', M % 'corner-twist', [563, 140, 960, 620], CREAM, GREEN, model='twist'),
 'twist2': two('moyu-corner-twist-pyraminx', 'museum/08470-01.jpg', None, BLUE, [30, 84], model='twist'),
 'bead1': two('moyu-bead-pyraminx', M % 'bead', [560, 160, 940, 630], GREEN, CREAM, model='bead'),
 'boom1': two('moyu-boomerang-pyraminx', M % 'boomerang', [560, 160, 960, 630], CREAM, GREEN, model='boom'),
 'wind1': two('moyu-windmill-pyraminx', M % 'windmill', [573, 155, 950, 630], CREAM, GREEN, model='wind'),
 'wind2': two('moyu-windmill-pyraminx', 'museum/08476-01.jpg', None, BLUE, [30, 84], model='wind'),
 'tri1': two('moyu-triangle-pyraminx', M % 'triangle', [553, 155, 965, 630], GREEN, CREAM, model='tri'),
 'maple1': two('moyu-maple-leaf-pyraminx', M % 'maple-leaf', [568, 150, 950, 630], CREAM, GREEN, model='maple'),
 'maple2': two('moyu-maple-leaf-pyraminx', 'museum/08472-01.jpg', None, BLUE, [30, 84], model='maple'),
 'petal1': two('yj-petal-pyraminx', 'photos/yj-petal-pyraminx_0.jpg', [562, 170, 950, 655], [20, 35], [95, 120], sat=110, model='wheel'),
 'petal2': two('yj-petal-pyraminx', 'museum/03278-01.jpg', None, [98, 120], [40, 88], sat=60, model='wheel'),
 'wheel1': P('calvins-time-wheel-pyraminx', 'photos/calvins-time-wheel-pyraminx_0.jpg', [600, 60, 940, 620], model='wheel', faces=[2, 3], hues=[[168, 10], [45, 85]], glow=[0, 179], sat=110, gw=3, print=1),
 # Calvin's Crazy Pyraminx (docs/crazy-tetrahedra.md); these photos are under dev-assets/crazytetra
 'crazy1': {**P('calvins-crazy-pyraminx', '', [365, 80, 920, 585], model='wheel', faces=[3], hues=[[20, 38]], dark=90, sat=110, gw=4, keep=[[282, 3], [16, 394], [16, 407], [477, 447], [491, 435], [293, 5]]), 'file': '../crazytetra/photos/calvins-crazy-pyraminx-1.jpg'},
 'crazy2': {**P('calvins-crazy-pyraminx', '', [270, 20, 900, 990], model='wheel', faces=[2, 3], hues=[[55, 90], [20, 38]], dark=90, sat=90, gw=4, keep=[[134, 6], [152, 6], [366, 305], [361, 318], [60, 567], [45, 567], [0, 343], [0, 206]]), 'file': '../crazytetra/hknow/483172.png'},
 'crazy3': {**P('calvins-crazy-pyraminx', '', [245, 110, 715, 700], model='wheel', faces=[3, 1], hues=[[20, 38], [92, 115]], dark=90, sat=90, gw=4, keep=[[150, 6], [159, 6], [281, 134], [281, 147], [218, 350], [205, 350], [3, 194], [3, 186]]), 'file': '../crazytetra/hknow/483173.png'},
 'coin1c': P('qiyi-coin-pyraminx', 'photos/qiyi-coin-pyraminx_1.jpg', [528, 190, 965, 720], model='coin', faces=[3], hues=[[20, 38]], dark=100, sat=110),
 'clover1c': P('qiyi-clover-pyraminx', 'photos/qiyi-clover-pyraminx_1.jpg', [533, 205, 960, 705], model='clover', faces=[3], hues=[[20, 38]], gw=5, dark=100, sat=110, drop=[[[0, 0], [.05, 0], [.05, .6], [0, .65]]]),
 'pduo2': P('moyu-pyraminx-duo', 'photos2/Pyraminx_Duo.jpg', None, model='duo', faces=[2, 3], hues=[[100, 120], [28, 50]], dark=60, sat=90, keep=[[377, 95], [397, 86], [415, 92], [542, 280], [543, 295], [535, 315], [420, 540], [400, 545], [385, 540], [230, 320], [221, 297], [225, 280]]),
 'roy2': P('timur-royal-pyraminx', 'museum/01819-01.jpg', None, model='grid6', faces=[2, 3], hues=[[165, 12], [20, 38]], dark=90, sat=100, white=236, span=3.6),
 'pduo1c': P('moyu-pyraminx-duo', 'photos/moyu-pyraminx-duo_0.jpg', [548, 320, 900, 735], model='duo', faces=[3, 2], hues=[[20, 38], [160, 12]], dark=80, sat=90),
 'fjing1': P('mefferts-flat-jing-pyraminx', 'photos/mefferts-flat-jing-pyraminx_0.jpg', [270, 50, 730, 620], model='planes', faces=[3, 2], hues=[[20, 90], [165, 12]], dark=80, sat=90),
 'void1': P('shengshou-void-pyraminx', 'photos/shengshou-void-pyraminx_0.jpg', [545, 130, 885, 575], model='planes', faces=[2, 3], hues=[[45, 75], [165, 12]], dark=80, sat=90),
 'star1': P('lanlan-star-pyraminx', 'photos/lanlan-star-pyraminx_0.jpg', [520, 170, 930, 660], model='star', faces=[3], hues=[[18, 38]], gw=7, dark=90, sat=110, drop=[[[0, 0], [.05, 0], [.05, .6], [0, .65]]]),
 'coin1': P('qiyi-coin-pyraminx', 'photos/qiyi-coin-pyraminx_1.jpg', [528, 190, 965, 720], sat=110, val=110, hole=6e-3, faces=[0], seams=1),
 'clover1': P('qiyi-clover-pyraminx', 'photos/qiyi-clover-pyraminx_1.jpg', [533, 205, 960, 705], sat=110, val=110, hole=6e-3, faces=[0], seams=1),
 'pduo1': P('moyu-pyraminx-duo', 'photos/moyu-pyraminx-duo_0.jpg', [548, 320, 900, 735], sat=110, val=90, hole=6e-3, faces=[0], seams=1),
 # flat bodies with flat cuts (flatcuts.py)
 'tori1': P('qiyi-tori-pyraminx', 'photos/qiyi-tori-pyraminx_0.png', [540, 200, 950, 660], faces=[3, 1, 0, 2], hues=[[20, 36], [168, 8], [45, 85], [108, 125]], sat=110, drop=[[[0, 0], [.1, 0], [.1, .2], [0, .33]]]),
 'tori2': P('qiyi-tori-pyraminx', 'photos/qiyi-tori-pyraminx_4.jpg', [260, 420, 740, 890], faces=[3, 1, 0], hues=[[20, 36], [168, 8], [45, 85]], sat=110, keep=[[188, 26], [224, 28], [260, 49], [305, 111], [338, 186], [352, 246], [364, 288], [352, 319], [317, 343], [247, 356], [183, 359], [111, 352], [62, 330], [22, 288], [22, 230], [37, 171], [71, 98], [113, 47], [149, 30]]),
 'fot1': P('kanyon-fot-face-obstructed-tetrahedron', 'photos/kanyon-fot-face-obstructed-tetrahedron_0.png', [532, 210, 895, 700], model='fot3', faces=[3, 1], hues=[[20, 38], [165, 12]], sat=90, groove=14, drop=[[[0, 0], [.03, 0], [.02, .45], [0, .5]]]),
 'fot2': P('kanyon-fot-face-obstructed-tetrahedron', 'photos/kanyon-fot-face-obstructed-tetrahedron_1.png', None, model='fot3', faces=[3, 1], hues=[[20, 38], [165, 12]], sat=90, groove=14, drop=[[[0, .6], [.14, .6], [.6, .95], [.6, 1], [0, 1]]]),
 'muta1': P('lee-3-axis-mutabilis-pyraminx', 'photos/lee-3-axis-mutabilis-pyraminx_0.png', [15, 5, 385, 530], model='mutabilis', faces=[1, 2], hues=[[92, 115], [45, 85]], dark=95, sat=60, gw=4),
 'muta1b': P('lee-3-axis-mutabilis-pyraminx', 'photos/lee-3-axis-mutabilis-pyraminx_0.png', [15, 5, 385, 530], model='mutabilis2', faces=[1, 2], hues=[[92, 115], [45, 85]], dark=95, sat=60, gw=4),
 'gem1': P('lefun-gemini-pyraminx', 'photos/lefun-gemini-pyraminx_0.jpg', [545, 245, 910, 695], model='gemini', faces=[0], hues=[[0, 179]], glow=[88, 112], sat=0, gw=2, wild=1, one=1, drop=[[[0, 0], [.06, 0], [.06, .4], [0, .5]]]),
 'gem2': P('lefun-gemini-pyraminx', 'museum/08447-01.jpg', None, model='gemini', faces=[0], hues=[[0, 179]], glow=[88, 112], sat=0, gw=2, wild=1, one=1),
 'muta2': P('lee-3-axis-mutabilis-pyraminx', 'photos/lee-3-axis-mutabilis-pyraminx_1.png', [15, 5, 385, 530], model='mutabilis', faces=[1, 2], hues=[[165, 10], [20, 40]], glow=[100, 125], sat=60, gw=4),
 'mad2': P('mf8-oskar-more-madness-pyraminx', 'museum/02845-01.jpg', None, model='madness', faces=[0, 2, 1], hues=[[40, 75], [22, 36], [165, 12]], dark=165, sat=45, gw=4, span=4.4),
 'mad1': P('mf8-oskar-more-madness-pyraminx', 'photos/mf8-oskar-more-madness-pyraminx_0.jpg', [530, 215, 965, 635], model='madness', faces=[0, 2, 1], hues=[[-1, 0], [5, 20], [45, 75]], dark=90, sat=90, gw=4, span=4.4, drop=[[[0, 0], [.06, 0], [.06, .45], [0, .62]]]),
 'tetm1': P('mefferts-tetraminx-mod', 'photos/mefferts-tetraminx-mod_0.jpg', [412, 195, 795, 570], model='tetraminx', faces=[3, 1, 6, 4], hues=[[0, 12], [76, 90], [60, 75], [95, 115]], dark=80, sat=90, gw=4, drop=[[[0, 0], [.23, 0], [.23, .1], [.05, .42], [.035, .72], [0, .74]], [[.94, .95], [1, .9], [1, 1], [.94, 1]]]),
 'trick1': P('zepuzzles-tricky-pyraminx', 'photos/zepuzzles-tricky-pyraminx_0.png', [560, 235, 920, 710], model='pyra', faces=[3, 2], hues=[[20, 38], [95, 115]], dark=90, sat=90, gw=4),
 'coin2c': P('qiyi-coin-pyraminx', 'photos/qiyi-coin-pyraminx_0.jpg', [515, 190, 980, 720], model='coin', faces=[3], hues=[[20, 38]], sat=110, groove=3, logos=[[0, .3, 1, .4], [.27, .55, .36, .69], [.55, .63, .7, .77]]),
 'clover2c': P('qiyi-clover-pyraminx', 'photos/qiyi-clover-pyraminx_0.jpg', [533, 205, 975, 705], model='clover', faces=[3], hues=[[20, 38]], sat=110, groove=3, logos=[[0, .29, 1, .4], [.15, .57, .32, .68], [.61, .66, .75, .78]], drop=[[[0, 0], [.05, 0], [.05, .6], [0, .65]]]),
 'volc1': P('qiyi-volcano-pyraminx', 'photos/qiyi-volcano-pyraminx_0.jpg', [425, 90, 910, 585], model='pyra', faces=[3], hues=[[0, 180]], sat=90, groove=9, drop=[[[0, 0], [.45, 0], [.3, .33], [.15, .6], [0, .84]]]),
 'volc2': P('qiyi-volcano-pyraminx', 'photos/qiyi-volcano-pyraminx_1.jpg', [408, 140, 930, 630], model='pyra', faces=[3], hues=[[0, 180]], dark=90, sat=90, gw=4, drop=[[[0, 0], [.45, 0], [.3, .33], [.1, .6], [0, .74]]]),
 'dim1': P('qiyi-dimension-pyraminx', 'photos/qiyi-dimension-pyraminx_0.jpg', [548, 180, 880, 625], model='pyra', faces=[2, 3], hues=[[165, 12], [35, 70]], sat=110, drop=[[[0, 0], [.06, 0], [.06, .48], [0, .5]], [[0, .55], [.06, .58], [.06, 1], [0, 1]]], dark=125),
 'dna1': P('qiyi-dna-pyraminx', 'photos/qiyi-dna-pyraminx_0.jpg', [555, 210, 980, 745], model='twist', faces=[2, 3], hues=[[85, 105], [35, 65]], sat=110, pure=1, drop=[[[0, 0], [.04, 0], [.04, 1], [0, 1]]]),
 # puffed-up faces; `model`: fitted by curved.py too
 'prof1': P('mefferts-professor-pyraminx', 'museum/01605-01.jpg', model='grid5', faces=[2, 3], hues=[[85, 118], [165, 12]], dark=95, sat=90, span=3.6),
 'prof2': P('mefferts-professor-pyraminx', 'photos/mefferts-professor-pyraminx_0.jpg', [110, 15, 910, 800], model='grid5', faces=[2, 1], hues=[[20, 38], [105, 125]], dark=95, sat=60, white=128, span=3.6),
 'yu5': P('yuxin-5x5-pyraminx', 'photos/yuxin-5x5-pyraminx_0.jpg', [462, 165, 872, 620], model='grid5', faces=[3, 2], hues=[[22, 38], [170, 16]], dark=110, sat=150, white=170, span=3.6, drop=[[[0, 0], [.3, 0], [.3, .2], [.1, .45], [0, .65]], [[0, .79], [.3, .9], [.5, .945], [.8, .955], [1, .95], [1, 1], [0, 1]]]),
 'ss6': P('shengshou-6x6-pyraminx', 'photos/shengshou-6x6-pyraminx_0.png', [545, 155, 970, 590], model='grid6', faces=[2, 3, 0], hues=[[165, 12], [98, 122], [40, 75]], sat=100, groove=8, both=True, span=3.6),
 'roy1': P('timur-royal-pyraminx', 'photos/timur-royal-pyraminx_0.jpg', [675, 155, 965, 490], model='grid6', faces=[3, 2], hues=[[20, 38], [165, 12]], dark=110, sat=100, white=236, span=3.6, keep=[[113, 6], [159, 26], [197, 52], [232, 87], [256, 131], [258, 191], [254, 223], [238, 238], [191, 264], [131, 275], [79, 275], [32, 265], [14, 238], [2, 191], [1, 147], [10, 99], [34, 52], [70, 19]]),
 'jing1': P('qj-jing-pyraminx', 'photos/qj-jing-pyraminx_0.jpg', [522, 25, 875, 500], model='jing', faces=[3], hues=[[20, 38]], dark=100, sat=110, white=128, span=3.),
 'jing2': P('qj-jing-pyraminx', 'museum/01578-01.jpg', model='jing', faces=[2, 3], hues=[[92, 118], [155, 176]], dark=95, sat=100, span=3.),
}
for _k in ('prof1', 'prof2', 'yu5', 'ss6', 'roy1', 'roy2'): PHOTOS[_k + 'k'] = {**PHOTOS[_k], 'model': PHOTOS[_k]['model'].replace('grid', 'cone')}
def use(p):
    """What layover.py needs to know about a photo."""
    import flatcuts
    u = {'file': p['file'], 'own': 1, **{a: p[a] for a in ('puzzle', 'faces', 'flat', 'seams', 'ball', 'bare', 'one', 'print', 'pure') if a in p and not (a == 'faces' and 'hues' not in p)}}
    if 'dark' in p or 'glow' in p or 'light' in p or 'pure' in p: u['stick'] = 1
    body = {'madness': (flatcuts.MAD, [1] * 6), 'tetraminx': ([*-flatcuts.V, *flatcuts.V], [1] * 4 + [5 / 3] * 4)}.get(p.get('model'))
    if body: u['normals'], u['dists'] = [list(n) for n in body[0]], body[1]
    elif 'hues' in p and p.get('model', '')[:4] not in ('grid', 'jing'): u['flat'] = 1
    if p.get('model', '')[:4] in ('grid', 'jing'): u['ball'] = p.get('ball', 3.4)
    return u
USE = {k: use(p) for k, p in PHOTOS.items()}
