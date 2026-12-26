"""Corners of the boxes in the shop photos, read off by eye in pixels: far top, left top, near top, right top, left, near and right bottom."""
import json, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'dev-assets/nxn46')
import ast, re
src = open(D + '/crops.py').read(); B = ast.literal_eval(re.search(r"B=(\{.*?\n?.*\})\nos", src, re.S).group(1))
def crop(name, cell, pts):
    """From a point in cell `cell` (760 wide) of a strip of the 900 px crops."""
    import glob
    W = Image.open(glob.glob(f'{D}/photos/{name}.*')[0]).width; W = 900 if W > 1200 else W; s = W / 480
    b = [max(0, round(v * s)) for v in B[name]]
    k = max(b[2] - b[0], b[3] - b[1]) / 760
    return [[b[0] + (x - 760 * cell) * k, b[1] + (y - 14) * k] for x, y in pts]
C = {
 'cubestyle-4x4-axis-cube-1': crop('cubestyle-4x4-axis-cube-1',0,[(330,28),(15,143),(465,245),(703,78),(80,548),(455,745),(668,487)]),
 'calvins-4x4-fisher-cube-1': crop('calvins-4x4-fisher-cube-1',1,[(1072,42),(792,150),(1187,262),(1445,140),(790,560),(1155,712),(1412,540)]),
 'lefun-4x4-windmill-cube-1': crop('lefun-4x4-windmill-cube-1',2,[(1832,54),(1556,183),(1912,365),(2172,205),(1545,525),(1865,728),(2090,545)]),
 'chester-4x4-windmill-ultimate-cube-1': crop('chester-4x4-windmill-ultimate-cube-1',0,[(285,72),(30,125),(478,183),(733,120),(25,603),(457,720),(697,597)]),
 'calvins-4x4-windmill-cube-extreme-1': crop('calvins-4x4-windmill-cube-extreme-1',1,[(1120,28),(822,130),(1182,240),(1477,125),(820,550),(1160,700),(1447,550)]),
 'lee-3x3x2-split-mirror-cube-1': crop('lee-3x3x2-split-mirror-cube-1',2,[(1810,28),(1553,68),(1978,125),(2217,78),(1562,560),(1957,695),(2188,590)]),
 'chester-4x4-halfish-cube-1': crop('chester-4x4-halfish-cube-1',0,[(345,66),(22,160),(397,285),(722,160),(28,595),(380,762),(678,605)]),
 'chester-4x4-halfish-cube-ii-1': crop('chester-4x4-halfish-cube-ii-1',1,[(1085,72),(800,125),(1240,185),(1498,115),(788,610),(1225,720),(1482,600)]),
 'bump-meson-cube-6x6-xu-mod-1': crop('bump-meson-cube-6x6-xu-mod-1',2,[(2060,57),(1552,65),(1722,88),(2230,75),(1565,555),(1722,668),(2220,610)]),
 'chester-4x4-megamorphix-in-cube-1': crop('chester-4x4-megamorphix-in-cube-1',0,[(270,27),(37,120),(500,215),(692,85),(30,578),(470,703),(660,520)]),
 'lee-ghost-cube-4x4-1': crop('lee-ghost-cube-4x4-1',0,[(310,65),(27,145),(440,235),(708,145),(22,575),(400,740),(650,570)]),
 'lee-ghost-cube-5x5-1': crop('lee-ghost-cube-5x5-1',1,[(1080,68),(803,170),(1200,318),(1447,180),(787,560),(1127,740),(1365,555)]),
 'lee-ghost-cube-6x6-1': crop('lee-ghost-cube-6x6-1',0,[(310,87),(35,138),(472,210),(712,145),(25,575),(402,728),(645,575)]),
 'lee-ghost-cube-7x7-1': crop('lee-ghost-cube-7x7-1',1,[(1060,66),(797,145),(1275,235),(1497,142),(787,600),(1215,768),(1425,590)]),
 'lee-ghost-cube-3x3x2-1': crop('lee-ghost-cube-3x3x2-1',1,[(1110,30),(805,118),(1175,185),(1492,105),(808,553),(1165,690),(1450,550)]),
 'lee-ghost-cube-3x3x2-3': [[(x-1520)*900/760,(y-14)*900/760] for x,y in [(1905,42),(1672,75),(1830,140),(2132,95),(1680,395),(1828,495),(2125,420)]],
 'lee-mirror-4x4x4-cube-1': crop('lee-mirror-4x4x4-cube-1',0,[(285,48),(22,138),(480,208),(692,100),(38,612),(470,720),(663,540)]),
 'lee-mirror-5x5x5-magnetic-cube-1': crop('lee-mirror-5x5x5-magnetic-cube-1',1,[(1045,56),(803,148),(1240,232),(1440,142),(785,568),(1185,715),(1380,545)]),
 'lee-mirror-7x7-cube-1': crop('lee-mirror-7x7-cube-1',2,[(float('nan'),float('nan')),(1545,102),(2032,128),(2260,82),(1568,618),(2015,710),(2240,572)]),
 'lee-5x5x5-fisher-cuboid-tiled-1': crop('lee-5x5x5-fisher-cuboid-tiled-1',0,[(278,192),(28,238),(308,322),(566,262),(20,570),(280,708),(520,592)]),
 'calvins-4x4x5-fisher-cuboid-center-shifted-1': crop('calvins-4x4x5-fisher-cuboid-center-shifted-1',1,[(1092,53),(792,150),(1095,268),(1388,150),(798,620),(1085,756),(1370,622)]),
 'lee-mirror-4x4x4-cube-3': crop('lee-mirror-4x4x4-cube-3',2,[(1802,68),(1542,145),(1950,215),(2167,125),(1555,575),(1940,687),(2133,525)]),
 'qiyi-sail-5x5-1': crop('qiyi-sail-5x5-1',0,[(343,84),(108,180),(474,240),(687,145),(118,580),(467,660),(682,533)]),
 'qiyi-sail-7x7-1': crop('qiyi-sail-7x7-1',1,[(1035,84),(857,205),(1225,250),(1385,135),(870,575),(1222,633),(1388,492)]),
 'qiyi-sail-4x4-2': crop('qiyi-sail-4x4-2',2,[(1880,105),(1597,245),(1897,385),(2188,255),(1598,608),(1890,758),(2165,608)]),
 'sidgman-2x4x6-fisher-cuboid-1': crop('sidgman-2x4x6-fisher-cuboid-1',0,[(248,55),(28,118),(362,190),(566,118),(22,630),(328,740),(518,605)]),
 'sidgman-2x4x6-fisher-brick-wall-cube-1': crop('sidgman-2x4x6-fisher-brick-wall-cube-1',1,[(1050,46),(803,105),(1108,182),(1347,115),(795,607),(1080,735),(1290,607)]),
 'sidgman-2x4x6-fisher-spiral-cube-1': crop('sidgman-2x4x6-fisher-spiral-cube-1',2,[(1822,15),(1565,70),(1867,155),(2125,85),(1558,590),(1840,722),(2080,610)]),
 'crazybad-4x4x6-fisher-cuboid-1': [(143,40),(15,92),(137,147),(268,90),(30,310),(146,374),(270,308)],
 'crazybad-4x4x6-fisher-cuboid-1w': [(450,40),(335,92),(470,148),(582,90),(340,312),(465,374),(575,308)],
}
