class_name VrakiWeather
extends RefCounted
## Vraki's weather, worked out from the date alone: the same steps, in the same order, as weather.py and src/atlas/weather.ts of vraki-atlas.
##
##   var w := VrakiWeather.new(data, ground)              # weather.json and ground.json, parsed; only wind() needs the ground
##   w.at(day, hunk, x, y, w.climate("coast"))            # {kind, temp, humidity, wet, fog}
##   w.wind(day, hunk, x, y)                              # {east, south, speed} in km/h
## day = year * 365 + (day of the year - 1); hunk 0 is Monnolow (midnight), 8 is noon.

const U := 0xffffffff
const ROOT3 := 1.7320508075688772
const PHI: Array[float] = [0.5, 0.549738, 0.598706, 0.646170, 0.691462, 0.734014, 0.773373, 0.809213, 0.841345, 0.869705, 0.894350, 0.915434, 0.933193,
	0.947919, 0.959941, 0.969604, 0.977250, 0.983207, 0.987776, 0.991226, 0.993790, 0.995638, 0.996975, 0.997931, 0.998650, 0.999116,
	0.999423, 0.999630, 0.999767, 0.999856, 0.999912, 0.999947, 1.0]
const DAY: Array[float] = [-0.65, -0.75, -0.85, -0.9, -0.7, -0.3, 0.15, 0.55, 0.85, 1.0, 0.95, 0.75, 0.4, 0.1, -0.2, -0.4]

var data: Dictionary
var ground: Dictionary
var seed_: int
var mids: Array[float] = []
var length := 0
var zone_climate := {}
var share: Array = []


func _init(from: Dictionary, land := {}) -> void:
	data = from
	ground = land
	seed_ = int(data.seed)
	for d in data.days:
		mids.append(length + float(d) / 2.0)
		length += int(d)
	for c in data.zones:
		for z in data.zones[c]:
			zone_climate[z] = c
	var d := 0
	for m in 4:
		share.append([0.0, 0.0, 0.0, 0.0])
		var n := int(data.days[m])
		for i in n:
			var s := season(d)
			share[m][s[0]] += (1.0 - s[2]) / n
			share[m][s[1]] += s[2] / n
			d += 1


static func bias(x: int) -> int:
	x &= U
	x ^= x >> 16
	x = (x * 0x7feb352d) & U
	x ^= x >> 15
	x = (x * 0x846ca68b) & U
	return x ^ (x >> 16)


static func smooth(f: float) -> float:
	return f * f * (3.0 - 2.0 * f)


static func below(z: float) -> float:
	var q := minf(absf(z), 4.0) * 8.0
	var i := mini(floori(q), 31)
	var v := PHI[i] + (PHI[i + 1] - PHI[i]) * (q - i)
	return 1.0 - v if z < 0.0 else v


static func height(row: Array, km: float) -> float:
	var i := maxi(0, mini(3, floori(km / 2.0)))
	return float(row[i]) + (float(row[i + 1]) - float(row[i])) * (km - 2.0 * i) / 2.0


static func mix(v: Array, s: Array) -> float:
	return v[s[0]] + (v[s[1]] - v[s[0]]) * s[2]


func season(doy: float) -> Array:
	for m in [3, 2, 1, 0]:
		if doy >= mids[m]:
			var after: float = mids[0] + length if m == 3 else mids[m + 1]
			return [m, (m + 1) % 4, smooth((doy - mids[m]) / (after - mids[m]))]
	return [3, 0, smooth((doy + length - mids[3]) / (mids[0] + length - mids[3]))]


func solve(v: Array) -> Array:
	var a := v.duplicate()
	for r in 40:
		for m in 4:
			var rest: float = v[m]
			for n in 4:
				if n != m:
					rest = rest - share[m][n] * a[n]
			a[m] = rest / share[m][m]
	return a


func climate(id: String, over := {}) -> Dictionary:
	var c: Dictionary = data.climates[id].duplicate()
	c.merge(over, true)
	var km := float(c.km)
	var humid := km if c.water else maxf(km, 1.0)
	var t := []
	var h := []
	for m in 4:
		t.append(height(data.temperature[m], km) + (float(c.warm[m]) if c.has("warm") else 0.0))
		h.append(height(data.humidity[m], humid) + float(c.get("dry", 0)))
	c.t = solve(c.get("degrees", t))
	c.h = solve(c.get("percent", h))
	c.o = []
	for k in 5:
		c.o.append(c.odds.map(func(r: Array) -> float: return float(r[k]) / 100.0))
	return c


func place(id: String, zone := "") -> Dictionary:
	if data.places.has(id):
		return climate(data.places[id].climate, data.places[id])
	return climate(zone_climate[zone])


func die(salt: int, i: int, j: int, k: int) -> float:
	var h := bias(bias(bias(bias(seed_ + salt) + i) + j) + k)
	var g := bias(h + 0x9e3779b9)
	return (((h & 65535) + (h >> 16) + (g & 65535) + (g >> 16)) / 65536.0 - 2.0) * ROOT3


func noise(salt: int, x: float, y: float, t: float) -> float:
	var i := floori(x)
	var j := floori(y)
	var k := floori(t)
	var a := smooth(x - i)
	var b := smooth(y - j)
	var c := smooth(t - k)
	var total := 0.0
	var len := 0.0
	for p in 8:
		var w := (a if p & 1 else 1.0 - a) * (b if p & 2 else 1.0 - b) * (c if p & 4 else 1.0 - c)
		if w > 0.0:
			total = total + w * die(salt, i + (p & 1), j + (p >> 1 & 1), k + (p >> 2))
			len = len + w * w
	return total / sqrt(len)


func fronts(t: float, x: float, y: float) -> float:
	var s := float(data.spell)
	var u := x - float(data.drift[0]) * t
	var v := y - float(data.drift[1]) * t
	return 0.82 * noise(11, u / 1100.0, v / 1100.0, t / (2.0 * s)) + 0.5 * noise(23, u / 420.0, v / 420.0, t / s) + 0.2785677655436824 * noise(37, x / 3000.0, y / 3000.0, t / 120.0)


func usual_wind(doy: float, x: float, y: float) -> Array[float]:
	var s := season(doy)
	var reach := float(data.wind.reach)
	var east := 0.0
	var south := 0.0
	var total := 0.0
	for p in data.wind.usual:
		var a := (x - float(p.at[0])) / reach
		var b := (y - float(p.at[1])) / reach
		var far := a * a + b * b + 0.1
		var w := 1.0 / (far * far)
		var f: Array = p.flow[s[0]]
		var g: Array = p.flow[s[1]]
		east = east + w * (float(f[0]) + (float(g[0]) - float(f[0])) * s[2])
		south = south + w * (float(f[1]) + (float(g[1]) - float(f[1])) * s[2])
		total = total + w
	return [east / total, south / total]


func _big(t: float, x: float, y: float) -> float:
	return noise(11, (x - float(data.drift[0]) * t) / 1100.0, (y - float(data.drift[1]) * t) / 1100.0, t / (2.0 * float(data.spell)))


func wind(day: int, hunk: int, x: float, y: float) -> Dictionary:
	var t := day + hunk / 16.0
	var w: Dictionary = data.wind
	var usual := usual_wind(posmod(day, length) + hunk / 16.0, x, y)
	var calm := 1.0 + float(w.day) * DAY[hunk]
	var gust := 1.0 + float(w.wet) * maxf(0.0, fronts(t, x, y))
	var swirl := float(w.swirl)
	var east := (usual[0] * calm + swirl * (_big(t, x, y + 60.0) - _big(t, x, y - 60.0))) * gust
	var south := (usual[1] * calm - swirl * (_big(t, x + 60.0, y) - _big(t, x - 60.0, y))) * gust
	return shaped(x, y, east, south)


## A number of the ground at (x, y), straight between the four spots around: `n` numbers a spot, the one at `k`.
func _read(rows: Array, n: int, k: int, x: float, y: float) -> float:
	var step := float(ground.step)
	var wide: int = ground.height[0].size()
	var a := clampf(x / step, 0.0, wide - 1.0)
	var b := clampf(y / step, 0.0, rows.size() - 1.0)
	var i := mini(wide - 2, floori(a))
	var j := mini(rows.size() - 2, floori(b))
	var r: Array = rows[j]
	var t: Array = rows[j + 1]
	var p := float(r[i * n + k]) + (float(r[(i + 1) * n + k]) - float(r[i * n + k])) * (a - i)
	var q := float(t[i * n + k]) + (float(t[(i + 1) * n + k]) - float(t[i * n + k])) * (a - i)
	return p + (q - p) * (b - j)


## What the mountains make of a wind.
func shaped(x: float, y: float, east: float, south: float) -> Dictionary:
	var free := sqrt(east * east + south * south)
	if free == 0.0:
		return {"east": east, "south": south, "speed": 0.0}
	var step := float(ground.step)
	var here := _read(ground.height, 1, 0, x, y) / 10.0
	var shade := 0.0
	for k in range(1, 7):
		var there := _read(ground.height, 1, 0, x - east / free * step * k, y - south / free * step * k) / 10.0
		shade = maxf(shade, (there - here) * (7.0 - k) / 7.0)
	var land: Dictionary = data.land
	var top := float(land.top)
	var up := minf(1.0, here / float(land.tall))
	var low := (1.0 - up) * (1.0 - float(land.lee) * minf(1.0, shade / 4.0))
	var bend: Array[float] = []
	for k in 4:
		bend.append(_read(ground.bend, 4, k, x, y) / 100.0)
	var e := low * (east + bend[0] * east + bend[2] * south) + up * top * east
	var s := low * (south + bend[1] * east + bend[3] * south) + up * top * south
	return {"east": e, "south": s, "speed": sqrt(e * e + s * s)}


func spell(t: float, x: float, y: float) -> float:
	var w: Dictionary = data.warm_spell
	var gap := maxf(float(w.still[0]) * length - t, t - (float(w.still[1]) + 1.0) * length) / (float(w.ease) * length)
	if gap <= 0.0:
		return 0.0
	return float(w.degrees) * smooth(minf(1.0, gap)) * noise(97, x / float(w.span), y / float(w.span), t / (float(w.years) * length))


func at(day: int, hunk: int, x: float, y: float, c: Dictionary) -> Dictionary:
	var t := day + hunk / 16.0
	var s := season(posmod(day, length) + hunk / 16.0)
	var wet := fronts(t, x, y)
	var u := below(wet)
	var clear := mix(c.o[0], s)
	var cloudy := mix(c.o[1], s)
	var rain := mix(c.o[2], s)
	var fog := mix(c.o[4], s)
	var dry := clear + cloudy + fog
	var kind := ""
	if u >= dry + rain:
		kind = "storm"
	elif u >= dry:
		kind = "rain"
	elif c.get("always_fog", false) or below(noise(53, x / 700.0, y / 700.0, t / 2.0)) < fog / dry:
		kind = "fog"
	else:
		kind = "clear" if u < dry * clear / (clear + cloudy) else "cloudy"
	if c.has("every_day") and kind != "storm":
		for h in c.every_day.hunks:   # numbers read from JSON are floats here
			if int(h) == hunk:
				kind = c.every_day.weather
	var mood := -0.4 * wet + 0.9165151389911680 * noise(71, x / 1600.0, y / 1600.0, t / 5.0)
	var snap: Dictionary = data.cold_snap
	var cold := smooth(clampf((-0.5 - mood) * 2.0, 0.0, 1.0))
	var steady := float(c.get("steady", 1.0))
	var temp := mix(c.t, s) + steady * 2.6 * mood + float(c.swing) * DAY[(hunk + 16 - int(c.get("lag", 0))) % 16] + steady * mix(snap.months, s) * (float(snap.lift) - float(snap.drop) * cold) + spell(t, x, y)
	if temp <= float(data.snow_at) and kind in ["rain", "storm"]:
		kind = "snow"
	return {"kind": kind, "temp": temp, "humidity": clampf(mix(c.h, s) + 6.0 * wet, 5.0, 100.0), "wet": wet, "fog": kind == "fog" or bool(c.get("always_fog", false))}
