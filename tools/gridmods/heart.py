"""Calvin's Ghost Heart from marks on its one photo: python tools/gridmods/heart.py   Mirror-symmetric outline, thickness, cuts, camera.
Marks: pixels of the photo's part from (230, 80), four times enlarged. +y points to the cleft, the cuts cross at the origin."""
import numpy as np, json
from scipy.optimize import least_squares
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation as Rn
px = lambda s: np.array([[float(v) for v in p.split(',')] for p in s.split()]) / 4 + [230 - 450, 80 - 300]
FRONT = px('640,755 505,758 420,765 340,795 270,850 210,910 170,970 130,1050 112,1130 110,1200 118,1280 150,1360 200,1440 235,1478 310,1525 400,1570 510,1608 600,1630 700,1652 850,1662 980,1670 1100,1668 1300,1660 1500,1660 1597,1560 1600,1440 1610,1400 1630,1250 1645,1100 1650,950 1640,800 1620,640 1590,500 1545,380 1500,310 1440,245 1350,190 1250,165 1160,163 1060,175 960,205 880,260 820,320 780,390 755,450 740,530 735,610 740,700')
ENDS = px('755,775 1607,1672')
BACK = px('1140,97 1250,110 1350,150 1000,122 920,170 840,235 780,310 745,410 570,630 650,638 725,660 470,645 400,680 330,725 270,775 215,830')
SEAM = px('1160,122 1250,133 1060,135 520,690 600,685 680,695 440,710 360,745 290,795')
CUT = px('505,765 1060,1102 1595,1435'), px('1520,370 1060,1102 720,1640')
K = np.radians([0, 6, 14, 24, 36, 50, 65, 80, 95, 110, 125, 140, 152, 162, 170, 176, 180]); n = len(K)
def fit(f):
    def flat(x, q, z):
        R = Rn.from_rotvec(x[:3]).as_matrix(); d = np.c_[q[:, 0], -q[:, 1], np.full(len(q), -f)] @ R; eye = -np.array([x[3], x[4], -x[5]]) @ R; return eye[:2] + d[:, :2] * ((z - eye[2]) / d[:, 2])[:, None]
    def res(x):
        rho = CubicSpline(K, x[9:]); T = x[6]; out = []
        for q, z, w in ((FRONT, T, 1), (BACK, -T, .5), (SEAM, 0, .5)):
            p = flat(x, q, z); out.append(w * (np.hypot(*p.T) - rho(np.abs(np.arctan2(p[:, 0], p[:, 1])))))
        e = flat(x, ENDS, T); out += [e[:, 0], [e[0, 1] - x[9], -e[1, 1] - x[-1]]]
        for k, c in enumerate(CUT): p = flat(x, c, T); a = x[7] + k * np.pi / 2; out.append(p @ [np.cos(a), -np.sin(a)] if k == 0 else p @ [np.cos(a), -np.sin(a)])
        return np.concatenate([np.ravel(o) for o in out] + [.01 * np.diff(x[9:], 2)[1:-1], [.02 * x[8]], [rho(np.radians(75)) * np.sin(np.radians(75)) - 1]])
    best = None
    for a in (-.75, -.85):
        for pitch in (-.1, .1):
            x0 = np.r_[(Rn.from_euler('xy', [pitch, .05]) * Rn.from_euler('z', -a)).as_rotvec(), .2, -.25, f / 200, .4, .26, 0, np.full(n, 1.)]
            for s in (1, -1):
                x1 = x0.copy(); x1[7] *= s; r = least_squares(res, x1, loss='soft_l1', f_scale=.02, max_nfev=300)
                if best is None or r.cost < best[0]: best = (r.cost, r.x)
    c, x = best; return c, x, res(x)
if __name__ == '__main__':
  for f in (1200, 1480, 1800):
      c, x, r = fit(f); rho = CubicSpline(K, x[9:]); a = np.linspace(0, np.pi, 721); w = (rho(a) * np.sin(a)).max()
      print('f', f, 'cost', round(c, 5), 'worst', np.abs(r).max().round(3), 'half thickness', (x[6] / w).round(3), 'cut', np.degrees(x[7]).round(1), 'tilt', np.degrees(Rn.from_rotvec(x[:3]).as_euler('zyx')).round(1), 'dist', (x[5] / w).round(1), 'rho', (x[9:] / w).round(3).tolist())
      # Where the back half's side is seen, as angles from the cleft: none of its four cuts comes out there.
      if f == 1800:
          R = Rn.from_rotvec(x[:3]).as_matrix()
          def at(q, z): d = np.c_[q[:, 0], -q[:, 1], np.full(len(q), -f)] @ R; e = -np.array([x[3], x[4], -x[5]]) @ R; p = e[:2] + d[:, :2] * ((z - e[2]) / d[:, 2])[:, None]; return p
          for name, q in (('left lobe', BACK[8:]), ('right lobe', np.r_[BACK[:3], BACK[3:8]])): p = at(q, -x[6]); print(name, np.degrees(np.arctan2(p[:, 0], p[:, 1])).round(0))
          p = at(np.concatenate([CUT[0][[0, 2]], CUT[1][[0, 2]]]), x[6]); print('front cuts', np.degrees(np.arctan2(p[:, 0], p[:, 1])).round(1)); print('centre of the heart', [round(float(v), 3) for v in ((rho(0) - rho(np.pi)) / 2,)])
