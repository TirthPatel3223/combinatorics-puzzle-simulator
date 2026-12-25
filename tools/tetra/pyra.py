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
 'wheel1': P('calvins-time-wheel-pyraminx', 'photos/calvins-time-wheel-pyraminx_0.jpg', [600, 60, 940, 620], seams=1, sat=110, val=60, min=1e-4),
 'coin1c': P('qiyi-coin-pyraminx', 'photos/qiyi-coin-pyraminx_1.jpg', [528, 190, 965, 720], model='coin', faces=[3], hues=[[20, 38]], dark=100, sat=110),
 'clover1c': P('qiyi-clover-pyraminx', 'photos/qiyi-clover-pyraminx_1.jpg', [533, 205, 960, 705], model='clover', faces=[3], hues=[[20, 38]], dark=100, sat=110),
 'pduo1c': P('moyu-pyraminx-duo', 'photos/moyu-pyraminx-duo_0.jpg', [548, 320, 900, 735], model='duo', faces=[3, 2], hues=[[20, 38], [160, 12]], dark=80, sat=90),
 'fjing1': P('mefferts-flat-jing-pyraminx', 'photos/mefferts-flat-jing-pyraminx_0.jpg', [270, 50, 730, 620], model='planes', faces=[3, 2], hues=[[20, 90], [165, 12]], dark=80, sat=90),
 'void1': P('shengshou-void-pyraminx', 'photos/shengshou-void-pyraminx_0.jpg', [545, 130, 885, 575], model='planes', faces=[2, 3], hues=[[45, 75], [165, 12]], dark=80, sat=90),
 'star1': P('lanlan-star-pyraminx', 'photos/lanlan-star-pyraminx_0.jpg', [520, 170, 930, 660], model='star', faces=[3], hues=[[18, 38]], dark=90, sat=110),
 'coin1': P('qiyi-coin-pyraminx', 'photos/qiyi-coin-pyraminx_1.jpg', [528, 190, 965, 720], sat=110, val=110, hole=6e-3, faces=[0], seams=1),
 'clover1': P('qiyi-clover-pyraminx', 'photos/qiyi-clover-pyraminx_1.jpg', [533, 205, 960, 705], sat=110, val=110, hole=6e-3, faces=[0], seams=1),
 'pduo1': P('moyu-pyraminx-duo', 'photos/moyu-pyraminx-duo_0.jpg', [548, 320, 900, 735], sat=110, val=90, hole=6e-3, faces=[0], seams=1),
 # puffed-up faces; `model`: fitted by curved.py too
 'prof1': P('mefferts-professor-pyraminx', 'museum/01605-01.jpg', model='grid5', faces=[2, 3], hues=[[85, 118], [165, 12]], dark=95, sat=90, span=3.6),
 'prof2': P('mefferts-professor-pyraminx', 'photos/mefferts-professor-pyraminx_0.jpg', [110, 15, 910, 800], model='grid5', faces=[2, 1], hues=[[20, 38], [105, 125]], dark=95, sat=60, white=128, span=3.6),
 'yu5': P('yuxin-5x5-pyraminx', 'photos/yuxin-5x5-pyraminx_0.jpg', [462, 165, 872, 620], model='grid5', faces=[3, 2], hues=[[22, 38], [170, 16]], dark=110, sat=150, white=170, span=3.6),
 'ss6': P('shengshou-6x6-pyraminx', 'photos/shengshou-6x6-pyraminx_0.png', [545, 155, 970, 590], model='grid6', faces=[2, 3, 0], hues=[[165, 12], [98, 122], [40, 75]], sat=100, groove=8, both=True, span=3.6),
 'roy1': P('timur-royal-pyraminx', 'photos/timur-royal-pyraminx_0.jpg', [675, 155, 965, 490], model='grid6', faces=[3, 2], hues=[[20, 38], [165, 12]], dark=110, sat=100, white=236, span=3.6),
 'jing1': P('qj-jing-pyraminx', 'photos/qj-jing-pyraminx_0.jpg', [522, 25, 875, 500], model='jing', faces=[3], hues=[[20, 38]], dark=100, sat=110, white=128, span=3.),
 'jing2': P('qj-jing-pyraminx', 'museum/01578-01.jpg', model='jing', faces=[2, 3], hues=[[92, 118], [155, 176]], dark=95, sat=100, span=3.),
}
USE = {k: {**{a: p[a] for a in ('puzzle', 'faces', 'flat', 'seams', 'ball', 'bare') if a in p and not (a == 'faces' and 'hues' not in p)}, 'file': p['file'], 'own': 1} for k, p in PHOTOS.items()}
