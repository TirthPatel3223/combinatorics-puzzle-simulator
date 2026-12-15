"""Face-on render-over-photo layover for the Son-Mum 4x4 V3 3D model.

Rasterises the real final sticker meshes of one face (exported by export_mesh.gen.ts), re-fits only the
face->photo homography against the photo's sticker mask (so the model's cut constants are not biased by an
idealised pattern) and reports Dice overall and per piece family, plus a 4-panel sheet:
[ rectified photo | 3D ortho render | 50/50 layover | photo + crisp 3D sticker outlines ].

usage: python layover_face.py <mesh.json> <face U|F|...> <photo> <dark|blue|white> x0,y0,... (initial TL,TR,BR,BL corners) <out.png>
"""
import sys, json
import numpy as np, cv2
from scipy.optimize import minimize

R = 480
SC = R / 2.2
B = 2 / (1 + 2 * 2 ** 0.5)

AX = {'U': (0, 2, 1), 'D': (0, 2, -1), 'F': (0, 1, 2), 'B': (0, 1, -2), 'R': (2, 1, 0), 'L': (2, 1, 0)}


def render_face(mesh_path, face):
    data = json.load(open(mesh_path))
    img = np.zeros((R, R), np.float32)
    fam = np.zeros((R, R), np.uint8)  # 1 corner, 2 wing, 3 son
    outlines = []
    ax_u, ax_v, ax_n = {'U': (0, 2, 1), 'D': (0, 2, 1), 'F': (0, 1, 2), 'B': (0, 1, 2), 'R': (2, 1, 0), 'L': (2, 1, 0)}[face]
    for p in data['pieces']:
        kind = p['kind']
        for s in p['stickers']:
            if s['face'] != face:
                continue
            tris = np.array(s['tris'], float).reshape(-1, 3, 3)
            u = tris[..., ax_u]; v = tris[..., ax_v]
            cx = u.mean(); cy = v.mean()
            f = 3 if kind == 'son' else (1 if kind == 'corner' else 2)
            for t in range(len(tris)):
                pts = np.stack([(u[t] + 1.1) * SC, (v[t] + 1.1) * SC], 1).astype(np.int32)
                cv2.fillConvexPoly(img, pts, 1.0)
                cv2.fillConvexPoly(fam, pts, f)
    return img, fam


SQ = np.array([[0.1 * SC, 0.1 * SC], [2.1 * SC, 0.1 * SC], [2.1 * SC, 2.1 * SC], [0.1 * SC, 2.1 * SC]], np.float32)


def to_hom(x):
    """Homography from the 4 photo-space positions (px) of the face square corners TL,TR,BR,BL."""
    M = cv2.getPerspectiveTransform(SQ, np.asarray(x, np.float32).reshape(4, 2))
    return M / M[2, 2]


def main():
    mesh, face, photo_path, pol, pts, out = sys.argv[1:7]
    im = cv2.imread(photo_path)
    h, w = im.shape[:2]
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    if pol == 'light':  # any light sticker colour on a black body
        pm = (g > 85).astype(np.float32)
    elif pol == 'bright':  # saturated sticker colours (red is dark in grayscale) on a black body
        pm = (im.max(axis=2) > 120).astype(np.float32)
    elif pol == 'dark':
        pm = (g < 95).astype(np.float32)
    elif pol == 'blue':
        hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
        pm = ((hsv[..., 0] > 95) & (hsv[..., 0] < 130) & (hsv[..., 1] > 120) & (hsv[..., 2] > 80)).astype(np.float32)
    else:  # white stickers on dark body
        pm = (g > 150).astype(np.float32)
    pmb = cv2.GaussianBlur(pm, (0, 0), 1.0)
    rend, fam = render_face(mesh, face)
    quad = np.array(list(map(float, pts.split(','))), np.float32).reshape(4, 2)
    Rm = np.array([[SC, 0, 1.1 * SC], [0, SC, 1.1 * SC], [0, 0, 1]], np.float64)
    src = np.array([[0, 0], [R, 0], [R, R], [0, R]], np.float32)
    # initial: raster corners of the face square [-1,1]^2 -> photo quad (TL,TR,BR,BL)
    sq = np.array([[0.1 * SC, 0.1 * SC], [2.1 * SC, 0.1 * SC], [2.1 * SC, 2.1 * SC], [0.1 * SC, 2.1 * SC]], np.float32)
    M0 = cv2.getPerspectiveTransform(sq, quad)
    M0 = M0 / M0[2, 2]
    rb = cv2.GaussianBlur(rend, (0, 0), 1.0)
    area0 = cv2.contourArea(quad) * 1.06

    def warp_render(M):
        return cv2.warpPerspective(rb, M, (w, h), flags=cv2.INTER_LINEAR)

    def region(M):
        poly = np.array([[0.05 * SC, 0.05 * SC], [2.15 * SC, 0.05 * SC], [2.15 * SC, 2.15 * SC], [0.05 * SC, 2.15 * SC]], np.float32)
        wp = cv2.perspectiveTransform(poly[None], M)[0]
        r = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(r, wp.astype(np.int32), 1)
        return r.astype(np.float32)

    def cost(x):
        M = to_hom(x)
        reg = region(M)
        if reg.sum() < 0.6 * area0 or reg.sum() > 1.6 * area0:
            return 1e3
        d = (warp_render(M) - pmb) * reg
        return float((d ** 2).sum() / reg.sum())

    x = quad.flatten().astype(np.float64)
    for _ in range(5):
        x = minimize(cost, x, method='Powell', options={'xtol': 1e-3, 'ftol': 1e-10, 'maxiter': 8000}).x
    print('fitted corners', np.round(x, 1).tolist())
    M = to_hom(x)
    reg = region(M)
    # binary masks in photo space
    wr = warp_render(M) > 0.5
    pb = pm > 0.5
    r = reg > 0.5
    def dice(a, b):
        return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
    res = {'overall_dice': round(dice(wr & r, pb & r), 4)}
    wfam = cv2.warpPerspective(fam, M, (w, h), flags=cv2.INTER_NEAREST)
    for name, k in (('corners', 1), ('wings', 2), ('son', 3)):
        fm = cv2.dilate((wfam == k).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        res[name + '_dice'] = round(dice(wr & fm & r, pb & fm & r), 4)
    # connected components of the render face
    n_cc, _ = cv2.connectedComponents((rend > 0.5).astype(np.uint8))
    res['render_components'] = int(n_cc - 1)
    print(json.dumps(res))
    # rectified sheet
    rect = cv2.warpPerspective(im, M, (R, R), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC)
    rr = (rend * 255).astype(np.uint8)
    rr3 = cv2.cvtColor(rr, cv2.COLOR_GRAY2BGR)
    blend = cv2.addWeighted(rect, 0.5, rr3, 0.5, 0)
    cnts, _ = cv2.findContours((rend > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    outl = rect.copy()
    cv2.drawContours(outl, cnts, -1, (0, 0, 255), 1)
    sheet = np.hstack([rect, rr3, blend, outl])
    cv2.imwrite(out, sheet)


main()
