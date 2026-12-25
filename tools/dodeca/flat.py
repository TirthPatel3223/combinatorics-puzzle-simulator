"""python tools/dodeca/flat.py <fit json name> [size]  -> every face the photo shows, seen straight on, best first (fit-out/dodeca/flat-<name>.png)"""
import sys, json, os, numpy as np, cv2, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import load, rotm
from model import *
def project(cam, P):
    """Model points -> photo coordinates in [-1, 1] (inverse of fit.rays)."""
    cam = T(cam)[None]; R = rotm(cam[:, :4])[0]; Q = P @ R.T; s = torch.exp(cam[0, 6]); D = 1 / cam[0, 7].abs().clamp(.02, .45); eye = torch.stack([-cam[0, 8] * D, -cam[0, 9] * D, D]); k = D / (D - Q[:, 2]); xy = eye[:2] + (Q[:, :2] - eye[:2]) * k[:, None]
    return torch.stack([cam[0, 4] + xy[:, 0] * s, cam[0, 5] - xy[:, 1] * s], 1), eye @ R
def axes(n):
    """On face n: towards a corner, and across (right-handed seen from outside)."""
    v = V[(V @ n) > .7]; a = v[0] - (v[0] @ n) * n; a = a / a.norm(); return torch.linalg.cross(a, n), a
def faces(name, S=560, half=.86, k=3):
    r = json.load(open(f'fit-out/dodeca/{name}.json')); im = load(r['photo'], r['box']); g = (torch.arange(S, device=DEV) + .5) / S * 2 - 1; y, x = torch.meshgrid(-g * half, g * half, indexing='ij'); _, eye = project(r['cam'], F); order = torch.argsort(-(F @ eye)); out = []
    for f in order[:k].tolist():
        u, a = axes(F[f]); P = F[f] + x.reshape(-1, 1) * u + y.reshape(-1, 1) * a; q, _ = project(r['cam'], P); m = ((q + 1) / 2 * im.shape[0] - .5).reshape(S, S, 2).cpu().numpy().astype(np.float32); out.append(cv2.remap(im, m[..., 0], m[..., 1], cv2.INTER_CUBIC))
    return out
if __name__ == '__main__': cv2.imwrite(f'fit-out/dodeca/flat-{sys.argv[1]}.png', np.hstack(faces(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 560)))
