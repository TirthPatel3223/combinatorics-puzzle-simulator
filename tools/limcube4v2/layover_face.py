"""Face-on render-over-photo layover for the LimCube 4x4 Mixup II 3D model.

Rasterizes the final sticker meshes of one face (exported by export_mesh.gen.ts), fits only the
face->photo homography against the photo's sticker mask, and reports Dice and IoU overall and per
piece family (corners, centers, innerWings, innerEdges, outerEdges), plus connected components.
Saves a 4-panel sheet: [ rectified photo | 3D ortho render | 50/50 layover | photo + 3D outlines ].

Usage:
  python layover_face.py <mesh.json> <face U|D|F|B|R|L> <photo> <mode> x0,y0,... <out.png> [--ymax 1.0] [--rot90 0] [--perturb <T_LIM4|0.183|0.230|0.165>]
"""
import sys, json
import numpy as np, cv2
from scipy.optimize import minimize

R = 480
SC = R / 2.2

AX = {
    'U': (0, 2, 1),
    'D': (0, 2, -1),
    'F': (0, 1, 2),
    'B': (0, 1, -2),
    'R': (2, 1, 0),
    'L': (2, 1, 0),
}

FAMILIES = (
    ('corners', 1),
    ('centers', 2),
    ('innerWings', 3),
    ('innerEdges', 4),
    ('outerEdges', 5),
)

KIND_TO_FAM = {
    'corner': 1,
    'center': 2,
    'strip30-inner': 3,
    'strip30-med': 4,
    'strip30-outer': 5,
}


def render_face(mesh_path, face, rot90=0):
    data = json.load(open(mesh_path))
    img = np.zeros((R, R), np.float32)
    fam = np.zeros((R, R), np.uint8)
    ax_u, ax_v, _ = AX[face]
    for p in data['pieces']:
        f = KIND_TO_FAM.get(p['kind'], 0)
        for s in p['stickers']:
            if s['face'] != face:
                continue
            tris = np.array(s['tris'], float).reshape(-1, 3, 3)
            u = tris[..., ax_u]
            v = tris[..., ax_v]
            for t in range(len(tris)):
                pts = np.stack([(u[t] + 1.1) * SC, (v[t] + 1.1) * SC], 1).astype(np.int32)
                cv2.fillConvexPoly(img, pts, 1.0)
                cv2.fillConvexPoly(fam, pts, f)
    if rot90:
        img = np.rot90(img, rot90)
        fam = np.rot90(fam, rot90)
    return img, fam


def sticker_mask(im, mode):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    if mode == 'light':
        return (g > 85).astype(np.float32)
    if mode == 'bright':
        return (im.max(axis=2) > 95).astype(np.float32)
    if mode == 'sat':
        # Chromatic stickers (green/blue/red/pink/yellow) on black plastic
        return ((hsv[..., 1] > 45) & (hsv[..., 2] > 60)).astype(np.float32)
    if mode == 'pink':
        b, gr, r = cv2.split(im.astype(np.float32))
        return ((r > 165) & (b > 130) & (r - gr > 35) & (b - gr > 35)).astype(np.float32)
    if mode == 'red_pink':
        # Red corners/center + Pink cross on black plastic
        b, gr, r = cv2.split(im.astype(np.float32))
        return ((r > 95) & ((r - gr > 25) | (b > 90))).astype(np.float32)
    if mode == 'green_blue':
        # Green corners/center + Blue cross on black plastic
        b, gr, r = cv2.split(im.astype(np.float32))
        return (((gr - r > 22) & (gr > 70)) | ((b - r > 35) & (b > 80))).astype(np.float32)
    if mode == 'grooves':
        # Stickerless grooves via multi-scale morphological dark-line valley detector
        k = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
        bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, k)
        return (bh < 6.0).astype(np.float32)
    if mode == 'adaptive':
        th = cv2.adaptiveThreshold(g.astype(np.uint8), 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 21, 5)
        return (th > 127).astype(np.float32)
    return (g > 150).astype(np.float32)


SQ = np.array([[0.1 * SC, 0.1 * SC], [2.1 * SC, 0.1 * SC], [2.1 * SC, 2.1 * SC], [0.1 * SC, 2.1 * SC]], np.float32)


def to_hom(x):
    M = cv2.getPerspectiveTransform(SQ, np.asarray(x, np.float32).reshape(4, 2))
    return M / M[2, 2]


def main():
    args = sys.argv[1:]
    ymax = 1.0
    rot90 = 0
    pos_args = []
    i = 0
    while i < len(args):
        if args[i] == '--ymax':
            ymax = float(args[i + 1])
            i += 2
        elif args[i] == '--rot90':
            rot90 = int(args[i + 1])
            i += 2
        else:
            pos_args.append(args[i])
            i += 1
    mesh, face, photo_path, pol, pts, out = pos_args[:6]
    im = cv2.imread(photo_path)
    h, w = im.shape[:2]
    pm = sticker_mask(im, pol)
    pmb = cv2.GaussianBlur(pm, (0, 0), 1.0)
    rend, fam = render_face(mesh, face, rot90=rot90)
    quad = np.array(list(map(float, pts.split(','))), np.float32).reshape(4, 2)
    rb = cv2.GaussianBlur(rend, (0, 0), 1.0)
    area0 = cv2.contourArea(quad) * 1.06

    def warp_render(M):
        return cv2.warpPerspective(rb, M, (w, h), flags=cv2.INTER_LINEAR)

    def region(M):
        y_hi = 0.1 + 2.0 * ymax + 0.05
        poly = np.array([[0.05 * SC, 0.05 * SC], [2.15 * SC, 0.05 * SC], [2.15 * SC, y_hi * SC], [0.05 * SC, y_hi * SC]], np.float32)
        wp = cv2.perspectiveTransform(poly[None], M)[0]
        r = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(r, wp.astype(np.int32), 1)
        return r.astype(np.float32)

    def cost(x):
        M = to_hom(x)
        reg = region(M)
        if reg.sum() < 0.5 * area0 * ymax or reg.sum() > 1.7 * area0 * ymax:
            return 1e3
        d = (warp_render(M) - pmb) * reg
        return float((d ** 2).sum() / reg.sum())

    x = quad.flatten().astype(np.float64)
    for _ in range(5):
        x = minimize(cost, x, method='Powell', options={'xtol': 1e-3, 'ftol': 1e-10, 'maxiter': 8000}).x
    print('fitted corners', np.round(x, 2).tolist())
    M = to_hom(x)
    reg = region(M)
    wr = warp_render(M) > 0.5
    pb = pm > 0.5
    r = reg > 0.5

    def dice(a, b):
        return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))

    def iou(a, b):
        return np.count_nonzero(a & b) / max(1, np.count_nonzero(a | b))

    res = {'overall_dice': round(dice(wr & r, pb & r), 4), 'overall_iou': round(iou(wr & r, pb & r), 4)}
    wfam = cv2.warpPerspective(fam, M, (w, h), flags=cv2.INTER_NEAREST)
    for name, k in FAMILIES:
        fm = cv2.dilate((wfam == k).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        res[name + '_dice'] = round(dice(wr & fm & r, pb & fm & r), 4)
    n_cc, _ = cv2.connectedComponents((rend > 0.5).astype(np.uint8))
    res['render_components'] = int(n_cc - 1)
    print(json.dumps(res))

    rect = cv2.warpPerspective(im, M, (R, R), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC)
    rr = (rend * 255).astype(np.uint8)
    rr3 = cv2.cvtColor(rr, cv2.COLOR_GRAY2BGR)
    blend = cv2.addWeighted(rect, 0.5, rr3, 0.5, 0)
    cnts, _ = cv2.findContours((rend > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    outl = rect.copy()
    cv2.drawContours(outl, cnts, -1, (0, 0, 255), 1)
    sheet = np.hstack([rect, rr3, blend, outl])
    cv2.imwrite(out, sheet)


if __name__ == '__main__':
    main()
