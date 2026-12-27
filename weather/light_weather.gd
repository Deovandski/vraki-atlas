class_name VrakiLightWeather
extends RefCounted
## The light way to show Vraki's weather, for Godot: a sign over each city, and close by only a little rain or snow. The same steps as
## src/atlas/light-weather.ts of vraki-atlas. The numbers and the signs are light.json.
##
##   var sky := VrakiLightWeather.new(light, w)         # light.json, parsed, and weather.gd's VrakiWeather
##   sky.look(today, 1.0)                               # which day it is, and how many seconds a day takes. Call it as often as you like
##   sky.of("sanbi", "sanbi-bay", 1705.0, 1009.0)       # {kind, temp, humidity, wet, fog}: what the sign over a place says
##   sky.chip(canvas, kind, at)                         # draws the round sign, its middle at `at`
##   sky.ease_to("sanbi", now, delta)                   # `now` is what of() said: one weather turns into the next
##   sky.fall(canvas, "sanbi", picture, much, view, seconds)   # rain or snow over a town's picture on the screen
## day = year * 365 + (day of the year - 1). Nothing here is saved, and nothing in it changes which weather it is.

const FORMAT := 1
const NOON := 8
const MOST := 260

var rules: Dictionary
## The day whose noon the signs show.
var day := -1

var _weather: RefCounted
var _climates := {}   # place -> its climate
var _known := {}      # place -> its weather on `day`
var _parts := {}      # place -> {kind: how much of it there is}, easing from one weather to the next
var _soft: Texture2D


func _init(light: Dictionary, weather: RefCounted) -> void:
	assert(int(light.format) == FORMAT, "light.json has a format this script doesn't know")
	rules = light
	_weather = weather


## How many days a sign stays, when a day takes this many seconds.
func span(seconds: float) -> int:
	for s: float in rules.spans:
		if s * seconds >= float(rules.least):
			return int(s)
	return int(rules.spans[-1])


## The day whose noon the signs show on a day.
func shown(on_day: float, seconds: float) -> int:
	var n := span(seconds)
	return floori(on_day / n) * n + n / 2


## True when the signs change.
func look(on_day: float, seconds: float) -> bool:
	var now := shown(on_day, seconds)
	if now == day:
		return false
	day = now
	_known.clear()
	return true


func of(id: String, zone: String, x: float, y: float) -> Dictionary:
	if not _known.has(id):
		if not _climates.has(id):
			var there: bool = _weather.data.places.has(id) or _weather.zone_climate.has(zone)
			_climates[id] = _weather.place(id, zone) if there else _weather.climate("coast")
		_known[id] = _weather.at(day, NOON, x, y, _climates[id])
	return _known[id]


## How much rain a town has when its picture is this wide on the screen: none from afar.
func nearness(wide: float) -> float:
	return smoothstep(float(rules.near[0]), float(rules.near[1]), wide)


# ---------------------------------------------------------------- the signs

func chip(on: CanvasItem, kind: String, at: Vector2, alpha := 1.0) -> void:
	var r := float(rules.chip.size) / 2.0
	on.draw_circle(at, r, Color(Color(str(rules.chip.rim)), alpha), true, -1.0, true)
	on.draw_circle(at, r - 1.0, Color(Color(str(rules.chip.fill)), alpha), true, -1.0, true)
	sign_of(on, kind, at, r * 1.6, alpha)


## Only the sign, `size` wide.
func sign_of(on: CanvasItem, kind: String, at: Vector2, size: float, alpha := 1.0) -> void:
	var k := size / 16.0
	for s: Array in rules.signs.get(kind, []):
		var c := Color(Color(str(s[1])), alpha)
		if s[0] == "dot":
			on.draw_circle(at + Vector2(s[2], s[3]) * k, float(s[4]) * k, c, true, -1.0, true)
			continue
		var line := PackedVector2Array()
		for i in range(2 if s[0] == "fill" else 3, s.size(), 2):
			line.append(at + Vector2(s[i], s[i + 1]) * k)
		if s[0] == "fill":
			on.draw_colored_polygon(line, c)
			continue
		on.draw_polyline(line, c, float(s[2]) * k, true)
		for end: Vector2 in [line[0], line[-1]]:
			on.draw_circle(end, float(s[2]) * k / 2.0, c, true, -1.0, true)


# ---------------------------------------------------------------- close by

## Eases a town from its last weather to `now` (what of() says), `by` 0 to 1 of the way. Call it once a frame for a town that can be
## seen. Where the fog never lifts, it is there on a rainy day too.
func ease_to(id: String, now: Dictionary, by: float) -> void:
	var kinds: Array = [now.kind, "fog"] if now.fog else [now.kind]
	if not _parts.has(id):
		_parts[id] = {}
		for k: String in kinds:
			_parts[id][k] = 1.0
		return
	var parts: Dictionary = _parts[id]
	for k: String in kinds:
		if not parts.has(k):
			parts[k] = 0.0
	for k: String in parts.keys():
		parts[k] = clampf(float(parts[k]) + (by if k in kinds else -by), 0.0, 1.0)
		if not k in kinds and parts[k] <= 0.0:
			parts.erase(k)


## Forgets a town that is out of sight, so that it doesn't begin with old rain.
func forget(id: String) -> void:
	_parts.erase(id)


## Rain, snow and haze over a town's picture. `picture` is where it lies on the screen, `much` 0 to 1 how much of it there is
## (nearness()), `view` the part of the screen worth drawing. Without `moving` nothing falls, and only the haze shows.
func fall(on: CanvasItem, id: String, picture: Rect2, much: float, view: Rect2, seconds: float, moving := true) -> void:
	for kind: String in _parts.get(id, {}):
		var solid := much * float(_parts[id][kind])
		if solid <= 0.0:
			continue
		if rules.haze.has(kind):
			on.draw_texture_rect(_softly(), picture, false, _color(rules.haze[kind], solid))
		if moving and rules.falls.has(kind):
			_drops(on, rules.falls[kind], picture, solid, view, seconds)


func _drops(on: CanvasItem, f: Dictionary, picture: Rect2, solid: float, view: Rect2, seconds: float) -> void:
	var all := mini(MOST, floori(picture.get_area() / float(f.every)))
	var wide := float(f.size[0])
	var long := float(f.size[1])
	var speed := float(f.speed)
	var drift := float(f.drift)
	var sway := float(f.sway)
	var lean := Vector2(drift / speed, 1.0).normalized() * long
	var lines := PackedVector2Array()
	var colors := PackedColorArray()
	for i in all:
		var own := 0.8 + 0.1 * (i % 5)
		var at := Vector2(fposmod(i * i * 0.618034 + seconds * drift * own + sin(seconds * 0.8 + i) * sway, 1.0), fposmod(i * 0.754878 + seconds * speed * own, 1.0))
		var foot := picture.position + at * picture.size
		if not view.has_point(foot):
			continue
		var here := _inside(at)
		if here <= 0.02:
			continue
		var c := _color(f.color, solid * here)
		if long > wide:
			lines.append(foot)
			lines.append(foot + lean)
			colors.append(c)
		else:
			on.draw_rect(Rect2(foot.round(), Vector2(wide, wide) * (0.6 if i % 3 == 0 else 1.0)), c)
	if not lines.is_empty():
		on.draw_multiline_colors(lines, colors, wide)


## How much there is at a spot of the picture, which fades out towards its border.
func _inside(at: Vector2) -> float:
	var d := (at * 2.0 - Vector2.ONE)
	d *= d
	return smoothstep(0.0, float(rules.edge), 1.0 - pow(d.x * d.x + d.y * d.y, 0.25))


static func _color(c: Array, solid: float) -> Color:
	return Color(float(c[0]) / 255.0, float(c[1]) / 255.0, float(c[2]) / 255.0, float(c[3]) * solid)


## A white picture that fades out like a town's.
func _softly() -> Texture2D:
	if _soft == null:
		var i := Image.create_empty(64, 40, false, Image.FORMAT_RGBA8)
		for y in 40:
			for x in 64:
				i.set_pixel(x, y, Color(1, 1, 1, _inside(Vector2((x + 0.5) / 64.0, (y + 0.5) / 40.0))))
		_soft = ImageTexture.create_from_image(i)
	return _soft
