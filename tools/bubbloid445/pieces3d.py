"""Every piece of the 3D puzzle, from a volume sampling of the move behaviour."""
import numpy as np
from scipy import ndimage
from model import Model, S_CARL

def classify(ppu=16):
    m = Model(S_CARL, 0.0)
    n = np.round(2 * m.half * ppu).astype(int)
    axes = [(np.arange(k) + 0.5) / k * 2 * h - h for k, h in zip(n, m.half)]
    X = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3)
    sig, count, ng = m.signatures(X)
    return m, X, sig.reshape(n), count.reshape(n), ng

if __name__ == "__main__":
    m, X, sig, count, ng = classify()
    u, inv, size = np.unique(sig, return_inverse=True, return_counts=True)
    inv = inv.reshape(sig.shape)
    cell = np.prod(2 * m.half / np.array(sig.shape))
    surface = np.zeros(sig.shape, bool)
    for ax in range(3):
        idx = [slice(None)] * 3
        for end in (0, -1):
            idx[ax] = end
            surface[tuple(idx)] = True
    on_surface = np.unique(inv[surface])
    static = inv[sig == 0]
    print("classes", len(u), "on surface", len(on_surface), "group elements", ng, "max orbit", count.max())
    print("static (never moves) class volume", (sig == 0).sum() * cell, "of", np.prod(2 * m.half))
    hidden = [k for k in range(len(u)) if k not in set(on_surface)]
    print("hidden classes", len(hidden), "volumes", sorted(np.round(size[hidden] * cell, 2).tolist(), reverse=True)[:60])
    comps = [ndimage.label(inv == k)[1] for k in on_surface]
    print("surface classes by component count", np.bincount(comps).tolist())
    # sizes of surface classes
    print("surface volumes", sorted(np.unique(np.round(size[on_surface] * cell, 1)).tolist()))
