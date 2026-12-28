"""First cameras for the photos of src/gridmods/walls.ts.  python tools/gridmods/walls.py [key ...]
Writes photos.json (file and box) and, through pose.py, layover.json. TheCubicle's pictures show a black and a white cube in
their boxes: cut out round the cube's upper front corner, all twelve are seen from nearly the same two places, so one set of
marks serves for each side. The blue band of the box is left out of the comparison."""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = 'walls11/photos/'
NAMES = ('fisher-wall-cube-i', 'fisher-wall-cube-ii', 'fisher-wall-cube-iii', 'windmill-wall-cube-i', 'windmill-wall-cube-ii', 'windmill-wall-cube-iii')
FRONT = {'b': [(234, 280), (243, 277), (252, 274), (243, 277), (234, 277), (235, 274)], 'w': [(754, 283), (757, 277), (757, 274), (768, 274), (751, 277), (751, 270)]}
BAND = [(-228, 5), (-200, 24), (-123, 130), (-57, 189), (0, 205), (18, 174), (82, 148), (244, 74), (244, 260), (-228, 260)]
at = lambda a, b, x0: [(a - x0) / 1.36, b / 1.36]
SEEN = {'b': [at(0, 0, 0) + [[1, 1, 1]], at(-273, -148, 0) + [[-1, 1, 1]], at(314, -150, 0) + [[1, 1, -1]], at(47, -315, 0) + [[-1, 1, -1]], at(4, 117, 0) + [[1, 1 / 3, 1]], at(8, 227, 0) + [[1, -1 / 3, 1]]],
        'w': [at(0, 0, 0) + [[1, 1, 1]], at(-303, -153, 0) + [[-1, 1, 1]], at(285, -155, 0) + [[1, 1, -1]], at(-20, -313, 0) + [[-1, 1, -1]], at(2, 112, 0) + [[1, 1 / 3, 1]], at(2, 222, 0) + [[1, -1 / 3, 1]]]}
photos, marks = {}, {}
for side in 'bw':
    for name, (x, y) in zip(NAMES, FRONT[side]):
        k = ('wall-' + name.replace('-wall-cube', '')) + '-' + side; box = [max(0, x - 228), max(0, y - 262), x + 238, y + 255]; o = (x - box[0], y - box[1])
        photos[k] = [D + f'calvins-{name}/1.img', box]
        marks[k] = {'puzzle': 'calvins-' + name, 'marks': [[a + o[0], b + o[1], p] for a, b, p in SEEN[side]], 'blank': [[[int(a + o[0]), int(b + o[1])] for a, b in BAND]], **({'light': True} if side == 'w' else {})}
CUBE = [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, 1], [-1, -1, 1], [1, -1, -1]]   # front, left, right, back; below: front, left, right
C = .97 * 3 ** .5; TIP = lambda s: [s * C] * 3; BELT = lambda a, s: [s * C * (i == a) for i in range(3)]
def rim(k, s, up, d=2 ** .5, h=.94): v = [-s / 6 ** .5 * d * 2 / 3 ** .5 + h * up / 3 ** .5] * 3; v[k] = 2 * s / 6 ** .5 * d * 2 / 3 ** .5 + h * up / 3 ** .5; return v
MORE = {   # key: puzzle, file, box, what else, marks in pixels of the file
 'wall-fisher-i-m1': ('calvins-fisher-wall-cube-i', 'museum/03287-01.jpg', None, {}, [((277, 200), (15, 137), (335, 36), (126, 1), (258, 349), (60, 286)), CUBE[:6]]),
 'wall-fisher-i-m2': ('calvins-fisher-wall-cube-i', 'museum/03287-02.jpg', None, {'light': True}, [((158, 170), (12, 73), (339, 85), (180, 0), (160, 348), (41, 218), (303, 261)), CUBE]),
 'wall-fisher-ii-m1': ('calvins-fisher-wall-cube-ii', 'museum/02215-01.jpg', None, {}, [((154, 99), (3, 37), (348, 50), (192, 4), (156, 345), (7, 262), (340, 284)), CUBE]),
 'wall-fisher-ii-m2': ('calvins-fisher-wall-cube-ii', 'museum/02215-06.jpg', None, {}, [((146, 193), (13, 80), (336, 93), (181, 1), (154, 349), (49, 217), (311, 244)), CUBE]),
 'wall-fisher-ii-blog': ('calvins-fisher-wall-cube-ii', 'more/cfreunde/1.img', [130, 95, 690, 730], {}, [((410, 452), (144, 267), (677, 257), (399, 109), (410, 715), (169, 521), (646, 533)), CUBE]),
 'blade-kart': ('diansheng-blade-cube', 'more/cuberkart_diansheng-blade-cube-shape-mod-moren-3x3/2.img', None, {}, [((8, 342), (186, 215), (637, 220), (452, 342), (186, 626), (711, 626), (809, 482)), [TIP(1), BELT(2, 1), BELT(0, -1), BELT(1, 1), BELT(0, 1), BELT(2, -1), TIP(-1)]]),
 'blade-shop': ('diansheng-blade-cube', 'diansheng-blade-cube/1.img', [292, 366, 802, 604], {'blank': [[[0, 0], [180, 0], [180, 8], [15, 17], [115, 170], [115, 237], [0, 237]]]}, [((304, 388), (518, 401), (647, 586), (431, 564), (782, 537), (672, 381), (471, 399)), [TIP(-1), BELT(0, -1), BELT(2, 1), BELT(1, -1), TIP(1), BELT(1, 1), [-C, -1 / 3, -1 / 3]]]),
 'blade-old': ('diansheng-blade-cube', 'diansheng-blade-cube/4.img', [85, 22, 440, 704], {}, [((279, 37), (100, 169), (426, 169), (233, 330), (230, 690), (426, 523), (100, 509)), [TIP(1), BELT(1, 1), BELT(2, 1), BELT(0, -1), TIP(-1), BELT(1, -1), BELT(2, -1)]]),
 'shield-shop': ('diansheng-shield-cube', 'diansheng-shield-cube/1.img', [520, 14, 930, 470], {}, [((736, 277), (915, 208), (883, 91), (698, 29), (533, 85), (536, 215), (725, 464), (536, 402), (890, 405)), [rim(0, 1, 1), rim(2, -1, 1), rim(1, 1, 1), rim(0, -1, 1), rim(2, 1, 1), rim(1, -1, 1), rim(0, 1, -1), rim(1, -1, -1), rim(2, -1, -1)]]),
 'shield-lab': ('diansheng-shield-cube', 'more/labyrinth/1.img', [240, 290, 1430, 1330], {}, [((559, 667), (1111, 657), (1382, 522), (298, 491), (559, 1284), (1118, 1267), (1379, 1108), (298, 1080)), [rim(1, -1, 1), rim(0, 1, 1), rim(2, -1, 1), rim(2, 1, 1), rim(1, -1, -1), rim(0, 1, -1), rim(2, -1, -1), rim(2, 1, -1)]]),
}
for k, (puzzle, f, box, more, m) in MORE.items():
    o = box or (0, 0); photos[k] = [D + f, box]; marks[k] = {'puzzle': puzzle, 'marks': [[x - o[0], y - o[1], p] for (x, y), p in zip(*m)], **more}
if __name__ == '__main__':
    keys = sys.argv[1:] or list(photos); f = HERE + '/photos.json'; P = json.load(open(f)); P.update({k: photos[k] for k in keys}); json.dump(P, open(f, 'w'), indent=0)
    subprocess.run([sys.executable, HERE + '/pose.py'], input=json.dumps({k: marks[k] for k in keys}), text=True, check=True)
