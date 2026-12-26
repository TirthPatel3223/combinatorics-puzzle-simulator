"""Bodies and cuts of the Square-1 family, for trace.py. The mechanism's centre is the origin, +y up, +x right, +z front."""
import numpy as np
D = np.pi / 180

def box(xr, xl, yu, yd, zf, zb):
    return [('plane', (1, 0, 0), xr), ('plane', (-1, 0, 0), xl), ('plane', (0, 1, 0), yu), ('plane', (0, -1, 0), yd), ('plane', (0, 0, 1), zf), ('plane', (0, 0, -1), zb)]

def spoke(a):
    """The upright plane through the axis that runs at `a` degrees on the top view, counter-clockwise from the right."""
    return ('plane', (np.sin(a * D), 0, np.cos(a * D)), 0.0)

def layers(top, bottom, spokes, slice_at, spokes_down=None):
    """Two level cuts, the spokes in the outer layers and one of them, the slice, through the middle."""
    w = [('plane', (0, 1, 0), top), ('plane', (0, 1, 0), bottom)]
    w += [(spoke(a), [(0, 1)]) for a in spokes] + [(spoke(a), [(1, -1)]) for a in (spokes_down or spokes)]
    return w + [(spoke(slice_at), [(0, -1), (1, 1)])]
SQ1 = (15, 75, 105, 165); SQ2 = (15, 45, 75, 105, 135, 165)
SQ2_MID = (0, 30, 60, 120, 150)

def shifted(h):
    """A Square-2 sliced down its middle, the left half turned a quarter about the left-right axis: its layers stand up, square to z."""
    w = [('plane', (1, 0, 0), 0.0), (('plane', (0, 1, 0), h), [(0, 1)]), (('plane', (0, 1, 0), -h), [(0, 1)]), (('plane', (0, 0, 1), h), [(0, -1)]), (('plane', (0, 0, 1), -h), [(0, -1)])]
    fan = lambda a: ('plane', (np.sin(a * D), np.cos(a * D), 0), 0.0)
    for a in SQ2_MID:
        w += [(spoke(a), [(0, 1), (1, 1)]), (spoke(a), [(0, 1), (2, -1)]), (fan(a), [(0, -1), (3, 1)]), (fan(a), [(0, -1), (4, -1)])]
    return w
