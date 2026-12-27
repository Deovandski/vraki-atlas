class_name VrakiSeasons
extends RefCounted
## Which season Vraki's world map shows on a day, and how far the turn to the next one is: the same steps as src/atlas/seasons.ts
## of vraki-atlas. season_map.gdshader draws it. README.md there explains both.
##
##   var s := VrakiSeasons.new(data)      # seasons.json, parsed
##   s.look(day)                          # {from = "fall", to = "winter", part = 0.4}; between two turns, from == to and part is 1
## day = year * 365 + (day of the year - 1), and what comes after the point is the time: 0.5 is noon.

const FORMAT := 1

var year := 0
var turns: Array[Dictionary] = []


func _init(data: Dictionary) -> void:
	assert(int(data.format) == FORMAT, "seasons.json has a format this script doesn't know")
	var starts := {}
	for m in data.months:
		starts[m[0]] = year
		year += int(m[1])
	for t in data.turns:
		# A turn lasts until the end of its last day.
		turns.append({"to": str(t.to), "from": starts[t.from[0]] + int(t.from[1]) - 1, "until": starts[t.until[0]] + int(t.until[1])})


func look(day: float) -> Dictionary:
	var now := fposmod(day, year)
	var i := turns.size() - 1
	while i >= 0 and turns[i].from > now:
		i -= 1
	var t := turns[i]   # before the first turn of the year (-1) it is still the last season of the old one
	if i < 0 or now >= t.until:
		return {"from": t.to, "to": t.to, "part": 1.0}
	return {"from": turns[i - 1].to, "to": t.to, "part": (now - t.from) / float(t.until - t.from)}
