"""Snow and packed tracks. X east, Y along the lane, Z up; metres."""
import numpy as np


def _fade(a, b, x):
    t = np.clip((x - a) / (b - a), 0., 1.)
    return t * t * (3. - 2. * t)


def road(y):
    """Lane centre in world coordinates, also usable for building placement."""
    y = np.asarray(y)
    return (.12 * np.sin(.155 * y) + .075 * np.cos(.32 * y)
            + _fade(6., 53., y) * (6.8 * np.sin((y - 7.) * .064)
                                     + 1.65 * np.sin((y - 14.) * .115))
            - 4.3 * _fade(26., 61., -y))


def river(y):
    return 29 + 2.1*np.sin(y*.092) + .56*np.cos(y*.24) + 8*_fade(27.,60.,y)

def _snow(x, y):
    s, c, exp = np.sin, np.cos, np.exp
    u = x - road(y)
    a = abs(u)
    side = np.sign(u)
    far = _fade(57., 103., y) + _fade(36., 67., -y)
    wild = np.maximum(far, _fade(37., 94., abs(x)))
    # Open the valley in the middle. The ridge crests lie beyond the village.
    hills = (2.65 + 1.18 * s(.055*x + .061*y) + 1.4 * c(.08*x - .021*y)
             + .61 * s(.18*y + .11*x) + .3 * c(.31*x - .07*y))
    ripple = (.045*s(x*.51 + y*.28 + s(.49*y)) + .042*c(x*.8 - y*.33)
              + .021*s(1.58*x + .47*y) + .01*c(2.5*x - 1.24*y))
    natural = .074 + ripple + .07*s(.21*x + .165*y) * c(.33*y)
    # Wind-packed snow spills over the side of the ploughed lane in lobes.
    crest = 3.03 + .145*s(.53*y + side*1.8) + .08*c(1.27*y + side)
    width = .61 + .09*s(.76*y + side) + .08*c(.37*y - side)
    bank = exp(-((a - crest) / width)**2)
    shelf = exp(-((a - crest - .47) / 1.08)**2)
    scallop = .11*s(.68*y + side*1.4) + .074*c(1.67*y + side*2.6)
    drift = bank*(.35 + scallop + .026*s(4.8*x + 2.1*y)) + shelf*(.2 + .06*c(.78*y))
    edge = _fade(2.09, 2.68, a - .09*s(1.27*y + side) - .045*c(3.11*y - side))
    # A single gently wandering vehicle path, with narrow ribs inside each rut.
    steering = .058*s(.6*y + .41) + .032*c(1.03*y)
    wheel = abs(u - steering) - (.925 + .015*s(.87*y))
    track = exp(-(wheel/.153)**4)
    groove = exp(-(wheel/.058)**2)
    lip = exp(-((abs(wheel) - .207)/.064)**2)
    tread = c(22.*wheel + 1.2*s(6.22*y)) * s(8.47*y + side)
    compact = (-.029 - .011*a + .008*s(.98*y + 1.2*x) + .006*c(2.12*y - .4*x)
               + .004*c(15.*x + s(1.4*y)) + .003*s(6.*y - 6.12*x)
               - .044*track - .009*groove + .026*lip + .006*tread*track)
    lane = compact * (1. - edge) + natural * edge + drift
    z = lane*(1. - far) + natural*far + hills*wild
    channel = abs(x-river(y))+.21*s(1.35*y)+.09*c(2.3*x+y)
    z=z*_fade(4.8,12.5,channel)-1.48*(1-_fade(4.1,6.15,channel))
    # Blender's smooth normals carry most of the shading; tint only compression.
    packing = ((1. - edge) * (.54 + .045*s(4.07*x + .4*y) - .08*c(.31*y)
               + .31*track + .105*groove + .04*tread*track - .15*lip)
               + .065*bank) * (1. - far)
    return z, packing


def height(x, y):
    return float(_snow(x, y)[0])


def _axis(points, counts):
    return np.concatenate([np.linspace(a, b, n, endpoint=False)
                           for a, b, n in zip(points, points[1:], counts)]
                          + [np.array([points[-1]])])


def build(mesh):
    # Warp the near grid with the road to keep the tyre profiles continuous.
    half = _axis([0., .5, 1.35, 2.2, 4.6, 9., 18., 40., 80., 180.],
                 [5, 17, 7, 21, 11, 10, 49, 10, 11])
    rows = _axis([-70., -35., -22., -5., 14., 36., 65., 100., 180.],
                 [7, 10, 76, 50, 32, 20, 12, 15])
    d, y = np.meshgrid(np.r_[-half[:0:-1], half], rows)
    x = d + road(y)*(1. - _fade(8., 45., abs(d)))
    z, packing = _snow(x, y)
    vertices = np.stack((x, y, z), axis=-1).reshape(-1, 3)
    w = x.shape[1]
    i = np.arange(x.size).reshape(x.shape)[:-1, :-1].ravel()
    faces = np.stack((i, i+1, i+w+1, i+w), axis=-1)
    p = .25 * (packing[:-1, :-1] + packing[:-1, 1:]
               + packing[1:, :-1] + packing[1:, 1:]).ravel()
    rgb = (np.array([239., 246., 253.]) - p[:, None] * np.array([53., 46., 34.]))
    r, g, b = rgb.astype(np.int32).T
    colors = (r << 16) | (g << 8) | b
    return mesh('Valley_Snow', vertices.tolist(), faces.tolist(), colors.tolist(), smooth=True)
