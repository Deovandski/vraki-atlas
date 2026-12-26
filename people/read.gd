## Reads the people of a region (people/README.md) in Godot 4.
##   var people := VrakiPeople.open("res://world/people/sanbi.vppl.gz")
##   for i in people.living(1015): print(people.badge(i, 1015))
class_name VrakiPeople
extends RefCounted

var tables: Dictionary
var count := 0
var _data: PackedByteArray
var _at := {}
var _start := {}

static func open(path: String) -> VrakiPeople:
	var p := VrakiPeople.new()
	p._data = FileAccess.get_file_as_bytes(path).decompress_dynamic(-1, FileAccess.COMPRESSION_GZIP)
	if p._data.size() < 8 or p._data.slice(0, 4).get_string_from_ascii() != "VPPL":
		push_error("Not a file of people: " + path)
		return null
	var length := p._data.decode_u32(4)
	p.tables = JSON.parse_string(p._data.slice(8, 8 + length).get_string_from_utf8())
	p.count = int(p.tables.people)
	var o := 8 + length
	for c: Dictionary in p.tables.columns:
		p._at[c.name] = o
		o += int(c.count) * {"u8": 1, "u16": 2, "i32": 4}[c.width]
	for s: String in ["names", "guilds", "homes", "trades", "partners"]:
		var from := PackedInt32Array()
		from.resize(p.count + 1)
		var base: int = p._at[s + ".count"]
		for i in p.count:
			from[i + 1] = from[i] + p._data[base + i]
		p._start[s] = from
	return p

func born(i: int) -> int:
	return _data.decode_u16(_at.born + i * 2) + int(tables.first)

func died(i: int) -> int:
	return born(i) + _data.decode_u16(_at.years + i * 2)

## The number of a mother, a father or an other. -1 when not known.
func relative(i: int, who: String) -> int:
	var back := _data.decode_s32(_at[who] + i * 4)
	return -1 if back == 0 else i - back

## What "names", "guilds", "homes" or "trades" was in a year, as a number in its list. -1 when nothing yet.
func at(i: int, what: String, year: int) -> int:
	var from: PackedInt32Array = _start[what]
	var value := -1
	for k in range(from[i], from[i + 1]):
		if _data.decode_u16(_at[what + ".year"] + k * 2) + int(tables.first) > year:
			break
		value = _data.decode_u16(_at[what + ".value"] + k * 2) - 1
	return value

## Everybody who lives in the region in a year.
func living(year: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	var y := year - int(tables.first)
	var places: int = tables.places.size()
	for i in count:
		var b := _data.decode_u16(_at.born + i * 2)
		if b > y:
			break # the list is in order of birth
		if y < b + _data.decode_u16(_at.years + i * 2):
			var home := at(i, "homes", year)
			if home >= 0 and home < places:
				out.append(i)
	return out

func badge(i: int, year: int) -> String:
	var words: Array[String] = [tables.names[at(i, "names", year)]]
	var home := at(i, "homes", year)
	if home < tables.places.size():
		words.append(tables.places[home].badge)
	var guild := at(i, "guilds", year)
	if guild >= 0:
		words.append(tables.guilds[guild])
	return " ".join(words)
