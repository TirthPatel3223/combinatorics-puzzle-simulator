"""The photos besides the ones marked in corners.py: file, box in pixels, and either the corners of the box-shaped body (far, left,
near, right top; left, near, right bottom) or nothing, when seed.py looks for the camera by the colours."""
import glob, os
from corners import B, D
from PIL import Image
def f(k): return os.path.basename(glob.glob(f'{D}/photos/{k}.*')[0])
def at(k, box, i, pts):
    """Points in cell i of a 4-column sheet of 500 px crops."""
    s = (box[2] - box[0]) / 500; q = [[box[0] + (x - i % 4 * 500) * s, box[1] + (y - i // 4 * 500) * s] for x, y in pts]; m = 14
    return {'file': f(k), 'corners': q, 'box': [min(x for x, _ in q) - m, min(y for _, y in q) - m, max(x for x, _ in q) + m, max(y for _, y in q) + m]}
def cell(k, x0, y0, x1, y1, w=520, crop=True):
    """A box read off a cell w wide, of the whole photo or of its crop in crops.py."""
    W, H = Image.open(f'{D}/photos/{f(k)}').size; s = W / 480; b = [max(0, round(v * s)) for v in B[k]] if crop else [0, 0, W, H]; q = max(b[2] - b[0], b[3] - b[1]) / w; m = .03 * (x1 - x0)
    return {'file': f(k), 'box': [max(0, b[0] + (x0 - m) * q), max(0, b[1] + (y0 - m) * q), min(W, b[0] + (x1 + m) * q), min(H, b[1] + (y1 + m) * q)]}
R = (440, 130, 890, 520); g = 1.0924
UFO = 'tony-ufo-cube-5x5'
MORE = {
 'lee-ghost-cube-3x3x2-2': {'puzzle': 'lee-ghost-cube-3x3x2', 'half': (1, 1.0486, .9576), 'spin': 1, **at('lee-ghost-cube-3x3x2-2', R, 0, [(203,30),(28,42),(250,72),(472,45),(38,328),(235,408),(452,345)])},
 'lee-ghost-cube-4x4-2': {'puzzle': 'lee-ghost-cube-4x4', 'spin': 1, **at('lee-ghost-cube-4x4-2', R, 1, [(700,25),(535,42),(777,75),(950,45),(532,310),(757,396),(920,315)])},
 'lee-ghost-cube-4x4-3': {'puzzle': 'lee-ghost-cube-4x4', 'spin': 1, **at('lee-ghost-cube-4x4-3', R, 2, [(1200,0),(1045,38),(1265,82),(1478,50),(1042,322),(1265,410),(1455,328)])},
 'lee-ghost-cube-4x4-4': {'puzzle': 'lee-ghost-cube-4x4', 'spin': 1, **at('lee-ghost-cube-4x4-4', (440, 100, 890, 520), 3, [(1710,18),(1550,92),(1868,165),(1978,70),(1552,350),(1810,462),(1920,310)])},
 'lee-mirror-4x4x4-cube-2': {'puzzle': 'lee-mirror-4x4x4-cube', **at('lee-mirror-4x4x4-cube-2', (200, 80, 650, 500), 4, [(255,532),(63,588),(345,642),(492,570),(72,880),(332,956),(470,845)])},
 'lee-mirror-4x4x4-cube-4': {'puzzle': 'lee-mirror-4x4x4-cube', **at('lee-mirror-4x4x4-cube-4', R, 5, [(735,505),(537,548),(768,618),(955,548),(531,810),(742,914),(918,828)])},
 'lee-mirror-4x4x4-cube-5': {'puzzle': 'lee-mirror-4x4x4-cube', **at('lee-mirror-4x4x4-cube-5', R, 6, [(1195,516),(1033,555),(1268,620),(1415,558),(1033,805),(1243,893),(1387,805)])},
 'lee-mirror-4x4x4-cube-6': {'puzzle': 'lee-mirror-4x4x4-cube', **at('lee-mirror-4x4x4-cube-6', R, 7, [(1725,500),(1535,545),(1800,612),(1955,542),(1533,820),(1770,917),(1927,815)])},
 'lee-mirror-5x5x5-magnetic-cube-2': {'puzzle': 'lee-mirror-5x5x5-magnetic-cube', **at('lee-mirror-5x5x5-magnetic-cube-2', R, 8, [(235,1016),(57,1073),(290,1142),(433,1077),(48,1312),(258,1408),(395,1310)])},
 'lee-mirror-5x5x5-magnetic-cube-3': {'puzzle': 'lee-mirror-5x5x5-magnetic-cube', **at('lee-mirror-5x5x5-magnetic-cube-3', R, 9, [(725,1016),(548,1066),(778,1142),(943,1075),(544,1305),(745,1413),(910,1318)])},
 'lee-mirror-5x5x5-magnetic-cube-4': {'puzzle': 'lee-mirror-5x5x5-magnetic-cube', **at('lee-mirror-5x5x5-magnetic-cube-4', R, 10, [(1218,1016),(1050,1082),(1298,1147),(1450,1078),(1043,1312),(1263,1423),(1418,1310)])},
 'cubestyle-4x4-axis-cube-2': {'puzzle': 'cubestyle-4x4-axis-cube', 'spin': 1, **at('cubestyle-4x4-axis-cube-2', (150, 20, 700, 560), 11, [(1735,1022),(1545,1098),(1755,1195),(1942,1090),(1580,1310),(1752,1448),(1908,1300)])},
 'lefun-3x3x2-pie-1': {'puzzle': 'lefun-3x3x2-pie', 'mesh': 'pattern', **cell('lefun-3x3x2-pie-1', 25, 18, 478, 458)},
 'octic-1': {'puzzle': 'zoneden-octic', **cell('zoneden-octic-1', 276, 21, 505, 270, crop=False)},
 'octic-2': {'puzzle': 'zoneden-octic', **cell('zoneden-octic-1', 17, 26, 255, 276, crop=False)},
 'octic-3': {'puzzle': 'zoneden-octic', **cell('zoneden-octic-2', 267, 18, 505, 276, crop=False)},
 'octic-4': {'puzzle': 'zoneden-octic', **cell('zoneden-octic-2', 10, 16, 262, 276, crop=False)},
 'dipyramid-1': {'puzzle': 'diansheng-4x4-hexagonal-dipyramid', **cell('diansheng-4x4-hexagonal-dipyramid-1', 262, 14, 500, 218, crop=False)},
 'dipyramid-w': {'puzzle': 'diansheng-4x4-hexagonal-dipyramid', 'light': True, **cell('diansheng-4x4-hexagonal-dipyramid-1', 18, 14, 250, 222, crop=False)},
 'dipyramid-2': {'puzzle': 'diansheng-4x4-hexagonal-dipyramid', **cell('diansheng-4x4-hexagonal-dipyramid-2', 25, 47, 266, 248, crop=False)},
 'mega4': {'puzzle': 'lefun-megamorphix', **cell('lefun-megamorphix-1', 13, 19, 400, 447)},
 'mega5': {'puzzle': 'shengshou-gigamorphix', 'plain': 1, 'vivid': 1, **cell('shengshou-gigamorphix-1', 37, 30, 483, 460)},
 'mega6': {'puzzle': 'shengshou-6x6-mastermorphix', 'plain': 1, **cell('shengshou-6x6-mastermorphix-1', 17, 0, 407, 452)},
 'mega7': {'puzzle': 'shengshou-7x7-mastermorphix', 'plain': 1, **cell('shengshou-7x7-mastermorphix-1', 20, 8, 425, 482)},
 'mega8': {'puzzle': 'shengshou-8x8-mastermorphix', **cell('shengshou-8x8-mastermorphix-1', 20*g, 6*g, 392*g, 434*g)},
 'mega9': {'puzzle': 'shengshou-9x9-mastermorphix', **cell('shengshou-9x9-mastermorphix-1', 15, 6, 423, 478)},
 'mega10': {'puzzle': 'shengshou-10x10-mastermorphix', **cell('shengshou-10x10-mastermorphix-1', 14*g, 23*g, 406*g, 455*g)},
 'glassy': {'puzzle': 'calvins-4x4-glassy-house-cube-i', **cell('calvins-4x4-glassy-house-cube-i-1', 17*g, 10*g, 470*g, 418*g)},
 'inverted': {'puzzle': 'calvins-4x4-inverted-glassy-house-cube-i', **cell('calvins-4x4-inverted-glassy-house-cube-i-1', 18*g, 10*g, 410*g, 430*g)},
 'opera': {'puzzle': 'calvins-sydney-opera-house-4x4-i', 'light': True, **cell('calvins-sydney-opera-house-4x4-i-1', 18*g, 15*g, 385*g, 428*g)},
 'ufo1': {'puzzle': UFO, **cell(UFO + '-1', 238, 92, 465, 281, 476, False)}, 'ufo2': {'puzzle': UFO, **cell(UFO + '-2', 111, 49, 368, 258, 476, False)}, 'ufo3': {'puzzle': UFO, **cell(UFO + '-3', 108, 60, 355, 265, 476, False)},
 'ufo4': {'puzzle': UFO, **cell(UFO + '-4', 100, 55, 352, 265, 476, False)}, 'ufo5': {'puzzle': UFO, **cell(UFO + '-5', 116, 55, 356, 247, 476, False)}, 'ufo6': {'puzzle': UFO, **cell(UFO + '-6', 109, 58, 330, 250, 476, False)}, 'ufo11': {'puzzle': UFO, **cell(UFO + '-11', 28, 29, 448, 377, 476, False)},
 'barrel': {'puzzle': 'calvins-3x3x5-fisher-barrel-cuboid', **cell('calvins-3x3x5-fisher-barrel-cuboid-1', 309, 52, 456, 309, crop=False)},
 'rocket': {'puzzle': 'calvins-3x3x5-fisher-rocket-v1', **cell('calvins-3x3x5-fisher-rocket-v1-1', 277, 56, 453, 316, crop=False)},
 'star': {'puzzle': 'calvins-3x3x5-fisher-star-cuboid', **cell('calvins-3x3x5-fisher-star-cuboid-1', 160, 38, 357, 325, crop=False)},
 'pillowed-1': {'puzzle': 'hunter-pillowed-2x4x6-cuboid', 'blank': [[[272, 221], [282, 178], [319, 136], [376, 115], [427, 122], [447, 150], [447, 207], [413, 254], [357, 286], [300, 289], [274, 263]], [[0, 451], [94, 512], [188, 554], [221, 563], [244, 528], [291, 526], [447, 474], [447, 601], [0, 601]], [[0, 0], [188, 0], [103, 42], [19, 113], [0, 150]]], **cell('hunter-pillowed-2x4x6-cuboid-1', 34, 34, 233, 306, crop=False)},
 'pillowed-1w': {'puzzle': 'hunter-pillowed-2x4x6-cuboid', 'blank': [[[316, 183], [330, 151], [367, 124], [426, 110], [426, 266], [385, 275], [330, 271], [314, 229]], [[0, 459], [92, 514], [183, 559], [225, 559], [248, 523], [284, 523], [426, 459], [426, 587], [0, 587]], [[0, 0], [229, 0], [138, 37], [55, 83], [18, 138], [0, 183]]], 'light': True, **cell('hunter-pillowed-2x4x6-cuboid-1', 294, 34, 484, 300, crop=False)},
 'pillowed-2': {'puzzle': 'hunter-pillowed-2x4x6-cuboid', 'blank': [[[392, 329], [414, 262], [488, 201], [573, 177], [626, 183], [626, 353], [573, 384], [488, 412], [420, 400]], [[0, 634], [73, 701], [219, 768], [292, 743], [341, 731], [626, 640], [626, 780], [0, 780]], [[0, 0], [305, 0], [146, 73], [49, 134], [0, 219]]], **cell('hunter-pillowed-2x4x6-cuboid-2', 76, 58, 370, 428, crop=False)},
 'squished-box': {'puzzle': 'diansheng-galaxy-squished-4x4', **cell('diansheng-galaxy-squished-4x4-1', 305, 154, 397, 270, crop=False)},
}
