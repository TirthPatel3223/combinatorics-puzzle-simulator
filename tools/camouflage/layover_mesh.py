"""The meshes of mesh.gen.ts for the camera fit of tools/bandaged/layover.py."""
import sys, importlib.util
import numpy as np, cv2
sys.path.insert(0, 'tools/bandaged')
_s = importlib.util.spec_from_file_location('bandaged_layover', 'tools/bandaged/layover.py'); L = importlib.util.module_from_spec(_s); _s.loader.exec_module(L)
cv2.setNumThreads(2)
class Mesh(L.Mesh):
    def __init__(m, name, wrong=False, colors=None):
        real = open
        L.open = lambda f, *a: real(f"fit-out/camouflage/mesh/{name}.json")
        super().__init__(name, False); del L.open
        # The wrong model has every cut, the middle ones too, 7% of half its size to one side.
        if wrong: h = np.abs(m.p).max(0); m.p = m.p + .07 * h * np.cos(np.pi * m.p / h / 2)
        if colors: m.colors = colors
