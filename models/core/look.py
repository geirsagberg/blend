"""What a scene decides for every material in it: clay or finished, how wet it is, and the air."""

import math

clay = False
wet = 0.0
lamps = 1.0  # brightness of windows and lamps
stone = 1.0  # brightness of concrete and stone
# Air: the distance at which haze takes over, how fast it thins with height, and its colors away from and towards the light.
air = {"reach": 400.0, "floor": 0.0, "height": 60.0, "color": (0.5, 0.55, 0.6), "glow": (0.9, 0.7, 0.5), "sun": (0.0, 1.0, 0.1), "focus": 6.0, "most": 0.97}


def set_air(**kw):
    air.update(kw)


def direction(azimuth, elevation):
    """A unit vector. Azimuth is in degrees clockwise from +Y."""
    a, e = math.radians(azimuth), math.radians(elevation)
    return (math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))
