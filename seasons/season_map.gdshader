shader_type canvas_item;
// Vraki's world map in its seasons, for Godot (vraki-atlas, seasons/README.md): the same picture as the Atlas's own map.
// Put it on whatever draws the map. TEXTURE is the season it is (summer is the official map itself), and the rest comes from
// VrakiSeasons.look(): `next` is the picture of the season that comes, and `part` how far the turn is. Between two turns,
// `part` is 0 and TEXTURE is that season.
// Snow is the game's own weather: `snow` is how white the whole map is, 0 to 1, and `lies` (optional, a small picture of the
// whole map, red) says how much of that each region gets.

uniform sampler2D next : filter_linear_mipmap, repeat_disable;
uniform sampler2D turn : filter_nearest, repeat_disable;
uniform sampler2D white : filter_linear_mipmap, repeat_disable;
uniform sampler2D lies : filter_linear, repeat_disable, hint_default_white;
uniform float part : hint_range(0.0, 1.0) = 0.0;
uniform float snow : hint_range(0.0, 1.0) = 0.0;

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec2 px = UV * vec2(4000.0, 2000.0);
	vec4 one = texture(TEXTURE, UV);
	if (part > 0.0) {
		// Each tree has a number, and turns when its time comes. The ground changes slowly, one patch a little before the next.
		vec3 who = texture(turn, UV).rgb;
		float tree = 0.08 + 0.84 * fract(who.r * 7.31);
		float ground = 0.3 + 0.4 * noise(px / 150.0);
		float much = mix(smoothstep(ground - 0.3, ground + 0.3, part), smoothstep(tree - 0.07, tree + 0.07, part), who.b);
		one.rgb = mix(one.rgb, texture(next, UV).rgb, much);
	}
	if (snow > 0.0) {
		// Thin snow lies in spots first, and thick snow everywhere.
		float cover = snow * texture(lies, UV).r;
		float spot = noise(px / 26.0) * 0.6 + noise(px / 9.0) * 0.4;
		one.rgb = mix(one.rgb, texture(white, UV).rgb, smoothstep(spot - 0.2, spot + 0.2, cover * 1.45 - 0.22));
	}
	COLOR = vec4(one.rgb, one.a * COLOR.a);
}
