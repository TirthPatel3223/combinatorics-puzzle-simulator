"""Photos of the joined puzzles (docs/siamese.md): mesh, photo under dev-assets/siamese23, box or None, 0, 0, more.
more['at'] = (towards the viewer, up in the picture) in the model's own axes, by eye; the camera is fitted from there.
more['swap'] = colours of another specimen of the same puzzle (model's colour number -> number shown)."""
import numpy as np
from scipy.spatial.transform import Rotation as Rot
LOOKS = {}

def view_of(d, u):
    d = np.array(d, float); d /= np.linalg.norm(d); x = np.cross(u, d); x /= np.linalg.norm(x); return Rot.from_matrix(np.stack([x, np.cross(d, x), d]))
def along(right, up, front):
    r, u, f = (np.array(v, float) / np.linalg.norm(v) for v in (right, up, front)); return lambda a, b, c=1, roll=0: (tuple(a * r + b * u + c * f), tuple(u * np.cos(np.radians(roll)) + r * np.sin(np.radians(roll))))
DIAG = along((1, 1, 0), (-1, 1, 0), (0, 0, 1)); BACK = along((-1, -1, 0), (-1, 1, 0), (0, 0, -1)); BACK2 = along((1, 1, 0), (1, -1, 0), (0, 0, -1)); PLAIN = along((1, 0, 0), (0, 1, 0), (0, 0, 1)); X, Y, Z = np.eye(3)
# White stickers melt into white backgrounds and coloured shadows look like stickers, so these outlines were traced by hand,
# in pixels of the photo scaled to 1400 wide.
OUTLINE = {
    'double-megaminx-0.jpg': '190,300 280,262 390,190 435,150 505,110 575,155 645,172 700,122 785,120 940,112 1000,180 1060,200 1120,248 1140,325 1165,380 1190,440 1160,560 1125,690 1000,750 930,785 720,808 660,735 615,718 570,735 510,772 440,740 380,705 280,662 240,600 195,570',
    'kewbz_calvins-double-megaminx-3.jpg': '108,500 235,415 345,350 410,310 512,255 612,318 665,350 785,270 1065,268 1150,325 1210,378 1318,445 1340,560 1370,700 1325,870 1305,960 1200,1035 1045,1115 775,1140 690,1045 640,1015 610,1035 512,1092 415,1045 360,1015 255,965 195,900 103,800 103,690',
    'hk_475667.webp': '100,475 215,268 235,275 390,218 400,202 638,275 640,300 712,435 875,362 1025,300 1120,425 1222,575 1328,720 1210,935 1080,1005 935,1075 795,1143 775,1135 705,1000 632,850 470,940 260,870 205,720 165,640',
    'hk_475694.webp': '45,200 165,142 290,90 380,45 445,105 520,175 535,185 630,115 800,128 885,205 960,160 1045,102 1130,155 1235,220 1348,295 1230,480 1035,695 940,615 840,530 755,620 590,610 510,520 420,580 320,645 210,520 135,410 80,290',
    'hk_455633.webp': '200,395 260,315 370,262 525,188 675,220 680,235 747,325 755,340 780,330 835,300 890,258 1082,308 1090,328 1158,435 1168,440 1140,510 1100,600 1005,872 985,865 870,910 675,830 670,808 580,700 545,680 465,730 335,670 320,655 250,560 235,555 270,505',
    'benjy-siamese-octagon-i-0.jpg': '155,310 180,300 285,205 283,180 500,163 535,195 590,248 620,265 636,262 728,158 735,135 925,113 985,155 1060,208 1142,268 1180,310 1245,365 1225,575 1205,580 1200,590 1115,685 1100,705 900,740 790,635 765,640 745,650 650,757 650,775 435,818 410,800 300,715 285,718 235,640 157,510',
    'hk_455631.webp': '140,575 163,535 275,340 325,310 340,285 365,237 560,238 563,260 655,345 672,340 695,350 697,315 790,260 793,242 975,250 1005,285 1055,345 1112,425 1150,465 1212,538 1205,565 1160,715 1140,705 1020,805 1020,812 820,830 700,740 690,740 570,820 560,835 380,848 345,830 220,755 200,762',
    'siamese-octagon-cube-0.jpg': '268,282 360,262 520,245 665,235 668,250 685,265 783,135 970,115 1060,205 1180,312 1295,418 1180,545 1020,740 855,848 735,735 670,680 590,715 520,757 320,760 300,735 218,640 198,635 172,415 190,405 268,300',
    'hk_475665.webp': '62,580 85,550 120,485 200,370 250,290 335,180 570,183 572,205 690,300 700,310 810,205 910,110 932,92 950,100 1055,195 1180,305 1290,395 1298,480 1315,715 1170,820 1030,900 910,985 810,900 660,800 630,805 525,885 500,905 310,895 280,870 150,770 130,778',
    'hk_475669.webp': '80,760 82,570 88,487 100,480 160,398 165,378 358,338 368,352 470,403 480,430 500,410 505,400 580,315 655,223 675,232 765,290 870,350 880,345 950,258 955,240 1140,212 1165,240 1240,290 1280,355 1330,430 1382,515 1362,675 1340,690 1250,765 1230,778 1055,805 950,735 935,740 850,820 770,900 690,860 560,805 475,895 465,910 290,950 275,935 165,898 140,900',
    'hk_475672.webp': '110,350 195,290 280,235 350,190 415,147 570,202 575,218 632,310 600,345 650,330 700,300 840,240 860,255 912,355 968,465 1080,425 1095,410 1272,485 1275,500 1323,600 1335,615 1310,680 1240,830 1170,985 1150,975 1030,1020 1000,1005 850,925 845,905 790,800 600,855 580,850 510,740 440,640 355,685 340,682 200,620 195,605 125,508 110,502',
    'siamese-cube-octagon-cube-0.jpg': '38,415 100,345 175,255 240,175 325,160 455,140 520,215 552,268 600,245 640,225 835,235 830,250 900,325 920,315 925,300 1020,210 1110,178 1190,270 1280,370 1363,465 1335,530 1230,625 1120,715 1020,805 915,705 820,600 740,670 700,695 675,700 505,672 500,655 455,600 445,635 255,702 180,605 105,500',
    'hk_475692.webp': '80,565 115,500 175,390 210,265 245,195 300,115 405,165 505,222 545,180 570,140 735,118 740,135 820,185 835,190 905,110 985,15 1000,20 1085,70 1180,125 1260,180 1290,270 1337,450 1220,515 1055,615 890,540 860,548 795,620 640,635 625,625 530,580 525,560 405,672 310,640 195,600',
    'double-megaminx-1.jpg': '405,105 620,105 700,165 730,185 860,115 925,135 1030,195 1075,213 1180,275 1222,335 1225,500 1222,605 1195,660 1145,740 1000,812 990,812 900,857 815,812 700,742 660,725 620,755 415,797 345,750 300,705 225,640 197,573 190,565 180,530 145,440 185,345 200,300 235,212',
    'kewbz_calvins-double-megaminx-1.jpg': '165,510 190,490 245,445 330,400 420,335 500,285 535,272 625,315 700,350 830,342 1012,335 1085,415 1125,455 1205,535 1250,665 1283,760 1235,870 1205,930 1160,1030 1000,1080 825,1107 715,1120 695,1095 635,1015 600,1010 500,1050 400,1000 350,980 250,925 215,865 172,790 168,620',
    'kewbz_calvins-double-megaminx-2.jpg': '110,705 110,650 160,560 185,490 300,335 355,270 480,270 655,268 720,335 820,295 865,280 970,335 1050,370 1170,440 1295,575 1292,700 1288,790 1283,915 1210,985 1170,1015 1095,1080 985,1130 925,1155 825,1203 730,1160 645,1110 515,1060 365,1055 320,990 220,870 185,815',
    'triple-megaminx-0.jpg': '270,122 355,127 392,128 495,132 580,180 620,150 690,103 780,165 855,190 930,142 1020,138 1145,137 1215,195 1245,205 1330,292 1355,390 1365,460 1340,545 1320,600 1305,695 1200,725 910,797 840,725 800,705 700,752 620,715 565,715 500,793 370,775 200,740 105,690 78,600 65,545 35,460 52,390 62,350 85,270 170,210 200,180',
}
J = []
def add(mesh, photo, at, **more):
    o = OUTLINE.get(photo.split('/')[-1])
    if o: more['outline'] = [tuple(map(int, q.split(','))) for q in o.split()]; more.pop('box', None)
    J.append((mesh, photo, more.pop('box', None), 0, 0, {'at': at, 'hollow': 1, **more}))
P, O = 'photos/', 'other/'
add('3x3-double-cube-1', P + 'cubetwist-conjoined-3x3-1.jpg', DIAG(0, .35))
add('3x3-double-cube-1', O + 'speedcubeshop_3x3-double-cube-v1-0.jpg', DIAG(.2, .35), box=(.07, .035, .92, .95), swap={0: 3, 1: 4, 3: 0, 4: 1})
add('3x3-double-cube-2', P + 'cubetwist-3x3-double-cube-ii-0.jpg', PLAIN(.1, .25, 1, -23))
add('3x3-double-cube-2', O + 'speedcubing_3x3-double-cube-v2-0.jpg', (tuple(-Z + .35 * Y - .2 * X), tuple(.94 * Y - .34 * X)), box=(.0, .0, 1., 1.), swap={0: 4, 4: 0, 5: 2, 1: 3, 3: 1, 2: 5})
add('3x3-double-cube-3', P + '3x3-double-cube-iii-fused-0.jpg', ((-.35, .3, 1), (0, 1, 0)))
add('3x3-double-cube-3', O + 'speedcubeshop_3x3-double-cube-v3-0.jpg', ((-.45, .6, .6), (.6, .7, -.2)), box=(.07, .045, .89, .94))
add('3x3-double-cube-3', O + 'thecubicle_3x3x3-jumbo-double-cube-iii-0.jpg', ((-.45, .6, .6), (.6, .7, -.2)), box=(.09, .11, .875, .98))
add('3x3-triple-cube-1', P + 'cubetwist-3x3-triple-cube-i-0.jpg', DIAG(0, .15))
add('3x3-triple-cube-1', O + 'speedcubing_3x3-triple-cube-v1-0.jpg', DIAG(0, 0), box=(.055, .21, .975, .795), swap={0: 3, 1: 4, 3: 0, 4: 1})
add('3x3-triple-cube-2', P + 'cubetwist-3x3-triple-cube-ii-0.jpg', PLAIN(.2, .1, 1, 25), box=(.083, .225, .908, .83))
add('3x3-triple-cube-2', O + 'speedcubing_daniels-3x3-triple-cube-v2-0.jpg', PLAIN(0, 0, 1, -37), swap={0: 1, 1: 2, 2: 0, 3: 4, 4: 5, 5: 3})
add('conjoined-triple-3x3', P + 'cubetwist-conjoined-triple-3x3-0.jpg', PLAIN(0, .1))
add('conjoined-triple-3x3@black', P + 'cubetwist-conjoined-triple-3x3-1.jpg', PLAIN(0, .15))
add('4x4-double-cube', P + '4x4-double-cube-0.jpg', DIAG(.35, .35), lime=30, box=(.08, .095, .94, .91))
add('4x4-double-cube', O + 'hk_460803.webp', DIAG(0, .7), swap={0: 1, 1: 0, 2: 5, 3: 4, 4: 3, 5: 2})
add('5x5-double-cube', P + '5x5-double-cube-0.jpg', DIAG(.2, .35), red=10, box=(.085, .125, .905, .885))
add('5x5-double-cube', O + 'hk_460809.webp', DIAG(0, .7))
add('5x5-double-cube', O + 'hk_460811.webp', DIAG(.4, .5))
add('glubicle-double-2x2', P + 'glubicle-double-2x2-1-0.jpg', PLAIN(.45, .5, 1, -20))
add('glubicle-double-3x3', P + 'glubicle-double-3x3-0.jpg', PLAIN(.45, .5, 1, -20))
add('hybrid-siamese-3x3-2x2', P + 'hybrid-siamese-3x3-2x2-0.jpg', PLAIN(.45, .25), box=(.185, .08, .815, .915))
add('hybrid-siamese-3x3-2x2', O + 'speedcubeshop_hybrid-siamese-3x3-2x2-0.jpg', (tuple(Z + .35 * X), tuple(-.9 * Y + .42 * X)))
add('hybrid-siamese-3x3-2x2', O + 'speedcubeshop_hybrid-siamese-3x3-2x2-2.jpg', (tuple(-Y - .35 * Z), tuple(-.9 * X - .42 * Z)))
add('hybrid-siamese-4x4-3x3', P + 'hybrid-siamese-4x4-3x3-0.jpg', PLAIN(.35, .15, 1, 22), box=(.375, .2, .905, .9))
add('hybrid-siamese-4x4-3x3', O + 'hk_469859.webp', (tuple(-.7 * Z + .5 * X - .5 * Y), tuple(-Y)), box=(.125, .15, .84, .97), lens=(.45, .25))
add('hybrid-siamese-4x4-3x3', O + 'hk_469855.webp', (tuple(-.75 * X + .4 * Z - .6 * Y), tuple(-Y)), box=(.08, .08, .9, .95), lens=(.45, .25))

# photo 0: front (white) with the left big side; 455631: seen from above
add('benjy-siamese-octagon', P + 'benjy-siamese-octagon-i-0.jpg', DIAG(-.3, .35))
add('benjy-siamese-octagon', O + 'hk_455631.webp', DIAG(0, .5))
add('benjy-siamese-octagon', O + 'hk_455633.webp', DIAG(.6, .5))
add('siamese-octagon-cube', P + 'siamese-octagon-cube-0.jpg', DIAG(.35, .15), box=(0.12, 0.12, 0.925, 0.905))
add('siamese-octagon-cube', O + 'hk_475665.webp', DIAG(.1, .6))
add('siamese-octagon-cube', O + 'hk_475667.webp', DIAG(0, -.5))
add('siamese-octagon-cube-octagon', P + 'siamese-octagon-cube-octagon-0.jpg', DIAG(.3, .1), box=(0.04, 0.14, 0.955, 0.82))
add('siamese-octagon-cube-octagon', O + 'hk_475669.webp', DIAG(0, .6, 1, 10))
add('siamese-octagon-cube-octagon', O + 'hk_475671.webp', DIAG(0, -.6, 1, -15))
add('siamese-octagon-cube-octagon', O + 'hk_475672.webp', DIAG(0, .5, 1, -25))
add('siamese-cube-octagon-cube', P + 'siamese-cube-octagon-cube-0.jpg', DIAG(.3, .15), box=(0.025, 0.15, 0.975, 0.865))
add('siamese-cube-octagon-cube', O + 'hk_475692.webp', DIAG(.2, .6, 1, 10))
add('siamese-cube-octagon-cube', O + 'hk_475694.webp', DIAG(0, -.6))
add('double-megaminx', P + 'double-megaminx-1.jpg', PLAIN(.3, .3, 1, -10), loose=('aG', 'bW'), box=(0.1, 0.11, 0.878, 0.92))
add('double-megaminx', O + 'kewbz_calvins-double-megaminx-1.jpg', PLAIN(.6, .1, .8, -10), box=(0.118, 0.19, 0.92, 0.8))
add('double-megaminx', O + 'kewbz_calvins-double-megaminx-2.jpg', PLAIN(.8, .3, .6, -10), box=(0.075, 0.19, 0.93, 0.86))
add('triple-megaminx', P + 'triple-megaminx-0.jpg', PLAIN(0, .1), box=(0.022, 0.107, 0.977, 0.856))

add('double-pyraminx-v1', P + 'double-pyraminx-v1-0.jpg', ((0, .1, 1), (-.2, 1, 0)))
TU, TL, TR, TB = np.array([(0, 1, 0), (-(8 ** .5) / 3 * 3 ** .5 / 2, -1 / 3, 8 ** .5 / 6), ((8 ** .5) / 3 * 3 ** .5 / 2, -1 / 3, 8 ** .5 / 6), (0, -1 / 3, -(8 ** .5) / 3)])
add('double-pyraminx-v2', P + 'double-pyraminx-v2-0.jpg', (tuple(-.8 * TB - .8 * TU), tuple(TR)))
add('double-pyraminx-v2', O + 'hk_481179.webp', (tuple(-.9 * TL - .5 * TR), tuple(TB - TU)))
add('double-pyraminx-v2', O + 'speedcubeshop_double-pyraminx-v2-mod-0.jpg', (tuple(-.9 * TL - .5 * TR), tuple(TB - TU)))
add('siamese-mirror-cube-1', P + 'cubetwist-siamese-mirror-cube-i-0.jpg', ((-1, .6, 1), (0, 1, 0)), hollow=0)
add('siamese-mirror-cube-1', O + 'speedcubeshop_3x3x5-siamese-mirror-cube-tall-0.jpg', ((.5, .35, 1), (0, 1, 0)), hollow=0, swap={1: 0})
add('siamese-mirror-cube-1', O + 'kewbz_calvins-3x3x5-siamese-mirror-cube-tall-0.jpg', ((1, -.6, -.35), (0, 0, -1)), hollow=0)
add('siamese-mirror-cube-2', P + 'cubetwist-siamese-mirror-cube-ii-0.jpg', ((-1, .6, 1), (0, 1, 0)), hollow=0)
add('siamese-mirror-cube-2', O + 'speedcubeshop_3x3x5-siamese-mirror-cube-short-0.jpg', ((-.5, .35, -1), (0, 1, 0)), hollow=0, swap={1: 0})
add('siamese-mirror-cube-2', O + 'kewbz_calvins-3x3x5-siamese-mirror-cube-short-0.jpg', ((1, .6, .35), (0, 0, 1)), hollow=0)
add('tony-overlapping-cube@chequer', P + 'tony-overlapping-cube-0.jpg', ((1, .7, 1), (0, 1, 0)), hollow=0, box=(.508, .23, .972, .983))
add('tony-overlapping-cube', P + 'tony-overlapping-cube-0.jpg', ((-1, .6, 1), (0, 1, 0)), hollow=0, box=(.03, .195, .503, .975))
add('double-pyraminx-v1', O + 'hk_138384.webp', (tuple(-.9 * TL - .7 * TR), tuple(TB - TU)))
add('siamese-octagon-cube', O + 'hk_475666.webp', BACK(-.1, .5))
add('siamese-octagon-cube', O + 'hk_475668.webp', BACK2(.1, .5))
add('siamese-cube-octagon-cube', O + 'hk_475693.webp', BACK(-.1, .5, 1, -15))
add('benjy-siamese-octagon', O + 'hk_455634.webp', BACK(0, .45))
add('double-megaminx@stickerless', P + 'double-megaminx-0.jpg', PLAIN(.15, -.3), loose=('bPu', 'bY'), swap={9: 2})  # its yellow and orange plastic can hardly be told apart
add('double-megaminx@stickerless', O + 'kewbz_calvins-double-megaminx-3.jpg', PLAIN(.15, -.25))
