"""Vraki's weather, worked out from the date alone: the same steps, in the same order, as weather.js and weather.gd.

    w = Weather(json.load(open('weather.json')), json.load(open('ground.json')))   # only wind() needs the ground
    w.at(day, hunk, x, y, w.climate('coast'))   # {'kind', 'temp', 'humidity', 'wet', 'fog'}
    w.wind(day, hunk, x, y)                     # {'east', 'south', 'speed'} in km/h
day = year * 365 + (day of the year - 1), as in HusbandOutWorld's tools/castle_mood.py; hunk 0 is Monnolow, 8 is noon."""
import math

U = 0xffffffff
ROOT3 = 1.7320508075688772
PHI = [0.5, 0.549738, 0.598706, 0.646170, 0.691462, 0.734014, 0.773373, 0.809213, 0.841345, 0.869705, 0.894350, 0.915434, 0.933193,
       0.947919, 0.959941, 0.969604, 0.977250, 0.983207, 0.987776, 0.991226, 0.993790, 0.995638, 0.996975, 0.997931, 0.998650, 0.999116,
       0.999423, 0.999630, 0.999767, 0.999856, 0.999912, 0.999947, 1]
DAY = [-0.65, -0.75, -0.85, -0.9, -0.7, -0.3, 0.15, 0.55, 0.85, 1, 0.95, 0.75, 0.4, 0.1, -0.2, -0.4]


def bias(x):
    x &= U
    x ^= x >> 16
    x = x * 0x7feb352d & U
    x ^= x >> 15
    x = x * 0x846ca68b & U
    return x ^ x >> 16


def smooth(f):
    return f * f * (3 - 2 * f)


def below(z):
    q = min(abs(z), 4) * 8
    i = min(math.floor(q), 31)
    v = PHI[i] + (PHI[i + 1] - PHI[i]) * (q - i)
    return 1 - v if z < 0 else v


def height(row, km):
    i = max(0, min(3, math.floor(km / 2)))
    return row[i] + (row[i + 1] - row[i]) * (km - 2 * i) / 2


def mix(v, s):
    return v[s[0]] + (v[s[1]] - v[s[0]]) * s[2]


class Weather:
    def __init__(self, data, ground=None):
        self.ground = ground
        self.data, self.seed, self.mids, self.length = data, data['seed'], [], 0
        for d in data['days']:
            self.mids.append(self.length + d / 2)
            self.length += d
        self.zone_climate = {z: c for c, zones in data['zones'].items() for z in zones}
        self.share = [[0] * 4 for _ in range(4)]
        d = 0
        for m, n in enumerate(data['days']):
            for _ in range(n):
                s = self.season(d)
                self.share[m][s[0]] += (1 - s[2]) / n
                self.share[m][s[1]] += s[2] / n
                d += 1

    def season(self, doy):
        mids = self.mids
        for m in (3, 2, 1, 0):
            if doy >= mids[m]:
                after = mids[0] + self.length if m == 3 else mids[m + 1]
                return m, (m + 1) % 4, smooth((doy - mids[m]) / (after - mids[m]))
        return 3, 0, smooth((doy + self.length - mids[3]) / (mids[0] + self.length - mids[3]))

    def solve(self, v):
        a = list(v)
        for _ in range(40):
            for m in range(4):
                rest = v[m]
                for n in range(4):
                    if n != m:
                        rest = rest - self.share[m][n] * a[n]
                a[m] = rest / self.share[m][m]
        return a

    def climate(self, id, over=None):
        c = {**self.data['climates'][id], **(over or {})}
        warm, humid = c.get('warm'), c['km'] if c['water'] else max(c['km'], 1)
        c['t'] = self.solve(c.get('degrees') or [height(r, c['km']) + (warm[m] if warm else 0) for m, r in enumerate(self.data['temperature'])])
        c['h'] = self.solve(c.get('percent') or [height(r, humid) + c.get('dry', 0) for r in self.data['humidity']])
        c['o'] = [[r[k] / 100 for r in c['odds']] for k in range(5)]
        return c

    def place(self, id, zone=None):
        p = self.data['places'].get(id)
        return self.climate(p['climate'], p) if p else self.climate(self.zone_climate[zone])

    def die(self, salt, i, j, k):
        h = bias(bias(bias(bias(self.seed + salt) + i) + j) + k)
        g = bias(h + 0x9e3779b9)
        return ((h % 65536 + h // 65536 + g % 65536 + g // 65536) / 65536 - 2) * ROOT3

    def noise(self, salt, x, y, t):
        i, j, k = math.floor(x), math.floor(y), math.floor(t)
        a, b, c = smooth(x - i), smooth(y - j), smooth(t - k)
        total = length = 0
        for p in range(8):
            w = (a if p & 1 else 1 - a) * (b if p & 2 else 1 - b) * (c if p & 4 else 1 - c)
            if w > 0:
                total = total + w * self.die(salt, i + (p & 1), j + (p >> 1 & 1), k + (p >> 2))
                length = length + w * w
        return total / math.sqrt(length)

    def fronts(self, t, x, y):
        (dx, dy), s = self.data['drift'], self.data['spell']
        u, v = x - dx * t, y - dy * t
        return 0.82 * self.noise(11, u / 1100, v / 1100, t / (2 * s)) + 0.5 * self.noise(23, u / 420, v / 420, t / s) + 0.2785677655436824 * self.noise(37, x / 3000, y / 3000, t / 120)

    def usual_wind(self, doy, x, y):
        s, reach = self.season(doy), self.data['wind']['reach']
        east = south = total = 0
        for p in self.data['wind']['usual']:
            a, b, flow = (x - p['at'][0]) / reach, (y - p['at'][1]) / reach, p['flow']
            far = a * a + b * b + 0.1
            w = 1 / (far * far)
            east = east + w * (flow[s[0]][0] + (flow[s[1]][0] - flow[s[0]][0]) * s[2])
            south = south + w * (flow[s[0]][1] + (flow[s[1]][1] - flow[s[0]][1]) * s[2])
            total = total + w
        return east / total, south / total

    def wind(self, day, hunk, x, y):
        t, w, (dx, dy), spell = day + hunk / 16, self.data['wind'], self.data['drift'], self.data['spell']
        e, s = self.usual_wind(day % self.length + hunk / 16, x, y)

        def big(a, b):
            return self.noise(11, (a - dx * t) / 1100, (b - dy * t) / 1100, t / (2 * spell))
        calm, gust = 1 + w['day'] * DAY[hunk], 1 + w['wet'] * max(0, self.fronts(t, x, y))
        east = (e * calm + w['swirl'] * (big(x, y + 60) - big(x, y - 60))) * gust
        south = (s * calm - w['swirl'] * (big(x + 60, y) - big(x - 60, y))) * gust
        return self.shaped(x, y, east, south)

    def shaped(self, x, y, east, south):
        step, high, land = self.ground['step'], self.ground['height'], self.data['land']

        def read(rows, n, k, px, py):
            a, b = max(0, min(len(high[0]) - 1, px / step)), max(0, min(len(high) - 1, py / step))
            i, j = min(len(high[0]) - 2, math.floor(a)), min(len(high) - 2, math.floor(b))
            p, q = (r[i * n + k] + (r[(i + 1) * n + k] - r[i * n + k]) * (a - i) for r in (rows[j], rows[j + 1]))
            return p + (q - p) * (b - j)
        free = math.sqrt(east * east + south * south)
        if free == 0:
            return {'east': east, 'south': south, 'speed': 0}
        here, shade = read(high, 1, 0, x, y) / 10, 0
        for k in range(1, 7):
            there = read(high, 1, 0, x - east / free * step * k, y - south / free * step * k) / 10
            shade = max(shade, (there - here) * (7 - k) / 7)
        up = min(1, here / land['tall'])
        low = (1 - up) * (1 - land['lee'] * min(1, shade / 4))
        ee, es, se, ss = (read(self.ground['bend'], 4, k, x, y) / 100 for k in range(4))
        e = low * (east + ee * east + se * south) + up * land['top'] * east
        s = low * (south + es * east + ss * south) + up * land['top'] * south
        return {'east': e, 'south': s, 'speed': math.sqrt(e * e + s * s)}

    def spell(self, t, x, y):
        w = self.data['warm_spell']
        gap = max(w['still'][0] * self.length - t, t - (w['still'][1] + 1) * self.length) / (w['ease'] * self.length)
        return 0 if gap <= 0 else w['degrees'] * smooth(min(1, gap)) * self.noise(97, x / w['span'], y / w['span'], t / (w['years'] * self.length))

    def at(self, day, hunk, x, y, c):
        t = day + hunk / 16
        s = self.season(day % self.length + hunk / 16)
        wet = self.fronts(t, x, y)
        u = below(wet)
        clear, cloudy, rain, storm, fog = (mix(v, s) for v in c['o'])
        dry = clear + cloudy + fog
        if u >= dry + rain:
            kind = 'storm'
        elif u >= dry:
            kind = 'rain'
        elif c.get('always_fog') or below(self.noise(53, x / 700, y / 700, t / 2)) < fog / dry:
            kind = 'fog'
        else:
            kind = 'clear' if u < dry * clear / (clear + cloudy) else 'cloudy'
        every = c.get('every_day')
        if every and hunk in every['hunks'] and kind != 'storm':
            kind = every['weather']
        mood = -0.4 * wet + 0.9165151389911680 * self.noise(71, x / 1600, y / 1600, t / 5)
        snap, cold = self.data['cold_snap'], smooth(min(1, max(0, (-0.5 - mood) * 2)))
        steady = c.get('steady', 1)
        temp = mix(c['t'], s) + steady * 2.6 * mood + c['swing'] * DAY[(hunk + 16 - c.get('lag', 0)) % 16] + steady * mix(snap['months'], s) * (snap['lift'] - snap['drop'] * cold) + self.spell(t, x, y)
        if temp <= self.data['snow_at'] and kind in ('rain', 'storm'):
            kind = 'snow'
        return {'kind': kind, 'temp': temp, 'humidity': max(5, min(100, mix(c['h'], s) + 6 * wet)), 'wet': wet, 'fog': kind == 'fog' or bool(c.get('always_fog'))}
