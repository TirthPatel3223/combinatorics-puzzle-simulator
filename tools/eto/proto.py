"""Cut model of the Edge Turning Octahedron for the fitters of tools/octahedra (they do `import proto`)."""
import importlib.util, os
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'octahedra', 'proto.py')
_s = importlib.util.spec_from_file_location('octa_proto', _p); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
globals().update({k: v for k, v in vars(_m).items() if not k.startswith('__')})
DEFAULT = dict(eto=.5)

def model(gem, **kw):
    """The octahedron |x|+|y|+|z| <= 1 cut by the twelve planes +-x+-y = a (and so on)."""
    return dict(solid=planes(CORNER, 1), turns=planes(EDGE, kw.get('a', DEFAULT['eto'])))
_m.model = model
if __name__ == '__main__':
    for a in (.47, .5, .53): summary('eto', a=a)
