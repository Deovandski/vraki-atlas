// The face of anybody grown in people/made/: which parts and colours they get, and the parts put together into a picture
// of 48 x 48. The parts are drawn in face-parts.ts, the weights and colours are people/faces.json, and tools/faces.ts puts
// both into one file, people/faces.vpfc.gz. No page in here: the website, the tests and the tools read it, and a game's own
// reader follows people/README.md and is checked with people/faces-check.json.
//
// Nothing is by chance: the same person has the same face in every game. Skin, hair, eyes, nose and build come from the
// parents where they are known, so a family looks like one.
import { alive, at, isGrown, type People } from './file.ts';
import { RACES } from './file.ts';

type Weights = [string, number][];
interface Folk {
  skins: number[];
  clothes: Weights;
  colours: [string, string][];
  hats: Weights;
  hat: number;
  hat_colours: [string, string][];
  paint?: number;
}
/** What somebody's trade changes. What it leaves out is as the people have it there. */
interface Job {
  clothes?: Weights;
  colours?: [string, string][];
  hat?: number;
  hats?: Weights;
  hat_colours?: [string, string][];
  work?: Weights;
  tool?: Weights;
  strap?: string[];
  steel?: string;
  extras?: Record<string, number>;
}
export interface FaceRules {
  format: number;
  skins: string[];
  hair: Record<string, string>;
  eyes: Record<string, string>;
  grey: string;
  /** From which age hair turns grey and lines show, and from which age somebody looks old. */
  ages: Record<string, [number, number]>;
  races: Record<
    string,
    { ears: string; veins: boolean; teeth: boolean; builds: Weights; hair: { m: Weights; f: Weights }; eyes: Weights }
  >;
  noses: Weights;
  cuts: Weights;
  styles: { m: Weights; f: Weights };
  beards: Weights;
  old_men: Weights;
  no_hat: string[];
  folks: Record<string, Folk>;
  homes: Record<string, string>;
  gear: Record<string, { strap: string; steel: string; gem: string; scar: number; patch: number; helmet: number }>;
  extras: Record<string, number>;
  moods: Record<string, string>;
  /** Which job a trade is; "guard-*" is the guard of where they live. */
  trades: Record<string, string>;
  jobs: Record<string, Job>;
  civil: {
    styles: { m: Weights; f: Weights };
    style: number;
    beards: Weights;
    beard: number;
    extras: Record<string, number>;
    grounds: string[];
    child: number;
  };
}
/** What somebody looks like. A line in people/adventurers.json can say any of it by hand. */
export interface Look {
  head: string;
  skin: string;
  hair: string;
  tips?: string;
  eye: string;
  style: string;
  cut: string;
  nose: string;
  beard?: string;
  ears: string;
  veins?: boolean;
  teeth?: boolean;
  clothes: string;
  main: string;
  trim: string;
  hat?: string;
  hat_colour?: string;
  band?: string;
  gear?: string;
  steel?: string;
  strap?: string;
  gem?: string;
  work?: string;
  tool?: string;
  extras: string[];
  stage: string;
  grey: number;
  mood: string;
  ground?: string;
}
export interface Parts {
  rules: FaceRules;
  size: number;
  inks: string[];
  order: string[];
  parts: Record<string, [number, number, number, number, number]>;
  gems: Record<string, string>;
  px: Uint8Array;
}

// ---------------------------------------------------------------- which face
const seeds = new Map<string, number>();
/** A number from 0 up to 1 that is always the same for this person and this question. Whole numbers of 32 bits only. */
export function roll(region: string, who: number, about: string): number {
  const word = `${region}/${about}`;
  let s = seeds.get(word);
  if (s === undefined) {
    s = 2166136261;
    for (const c of word) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    seeds.set(word, s);
  }
  const a = (s + Math.imul(who + 1, 0x9e3779b1)) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function among(weights: [string, number][], x: number): string {
  let left = x * weights.reduce((n, w) => n + w[1], 0);
  for (const [what, n] of weights) {
    left -= n;
    if (left < 0) return what;
  }
  return weights[weights.length - 1][0];
}

/** Faces for one region's people. It remembers what it worked out about somebody's parents. */
export class Faces {
  readonly people: People;
  readonly rules: FaceRules;
  private readonly known = new Map<string, string | number>();
  constructor(people: People, rules: FaceRules) {
    this.people = people;
    this.rules = rules;
  }
  private roll(i: number, about: string): number {
    return roll(this.people.tables.region, i, about);
  }
  private race(i: number): string {
    return RACES[this.people.all[i].race];
  }
  private sex(i: number): 'm' | 'f' {
    return this.people.all[i].female ? 'f' : 'm';
  }
  /** How people dress and look where somebody grew up. */
  folk(i: number): Folk {
    return this.rules.folks[this.where(i, this.people.all[i].homes[0][1])];
  }
  private where(i: number, home: number): string {
    const t = this.people.tables,
      id = home < t.places.length ? t.places[home].id : t.elsewhere[home - t.places.length];
    return this.rules.homes[id] ?? t.region;
  }
  /** 0 is the lightest skin. That of a parent, or between both, or as people have it there when a parent isn't known. */
  private skin(i: number): number {
    const key = `skin/${i}`,
      had = this.known.get(key);
    if (had !== undefined) return had as number;
    const { mother: m, father: f } = this.people.all[i],
      own = Number(
        among(
          this.folk(i).skins.map((n, k): [string, number] => [String(k), n]),
          this.roll(i, 'skin'),
        ),
      );
    const a = m >= 0 ? this.skin(m) : own,
      b = f >= 0 ? this.skin(f) : own,
      x = this.roll(i, 'skin-from'),
      out = x < 0.38 ? a : x < 0.76 ? b : x < 0.94 ? Math.floor((a + b) / 2) : own;
    this.known.set(key, out);
    return out;
  }
  /** From a parent, `share` of the time from each, when people of this race and sex can have it. */
  private gene(i: number, about: string, share: number, list: (i: number) => Weights): string {
    const key = `${about}/${i}`,
      had = this.known.get(key);
    if (had !== undefined) return had as string;
    const p = this.people.all[i],
      x = this.roll(i, `${about}-from`),
      parent = x < share ? p.mother : x < share * 2 ? p.father : -1,
      here = list(i);
    let out = parent >= 0 ? this.gene(parent, about, share, list) : '';
    if (!here.some(([what]) => what === out)) out = among(here, this.roll(i, about));
    this.known.set(key, out);
    return out;
  }

  /** What their trade is that year, as one of the rules' jobs, or '' when it changes nothing about them. */
  jobId(i: number, year: number): string {
    const p = this.people.all[i],
      trade = at(p.trades, year),
      id = trade < 0 ? undefined : this.rules.trades[this.people.tables.trades[trade].name];
    return id === undefined ? '' : id.replace('*', this.where(i, at(p.homes, year)));
  }

  /** `rank` is their rank as an adventurer that year, or '' for anybody else. `by` is what somebody wrote by hand. */
  look(i: number, year: number, rank = '', by: Partial<Look> = {}): Look | null {
    const r = this.rules,
      p = this.people.all[i],
      race = this.race(i),
      sex = this.sex(i),
      kind = r.races[race];
    if (!kind || !alive(p, year)) return null;
    if (!rank) return { ...this.citizen(i, year), ...by };
    const folk = this.folk(i),
      age = year - p.born,
      [from, to] = r.ages[race],
      stage = age < from ? 'young' : age < to ? 'grown' : 'old',
      pick = (about: string, list: Weights) => among(list, this.roll(i, about));
    const skin = this.skin(i),
      build = this.gene(i, 'build', 0.35, (q) => r.races[this.race(q)]?.builds ?? []),
      gear = r.gear[rank];
    const colour = this.gene(i, 'hair', 0.42, (q) => r.races[this.race(q)]?.hair[this.sex(q)] ?? []),
      [main, trim] = folk.colours[Math.floor(this.roll(i, 'colours') * folk.colours.length)],
      [hat_colour, band] = folk.hat_colours[Math.floor(this.roll(i, 'hat-colour') * folk.hat_colours.length)];
    let style = pick('style', r.styles[sex]);
    if (sex === 'm' && this.roll(i, 'thinning') < (stage === 'old' ? 0.45 : stage === 'grown' ? 0.12 : 0))
      style = pick('old', r.old_men);
    const out: Look = {
      head: `${build}-${sex}`,
      skin: r.skins[skin],
      hair: r.hair[colour],
      eye: r.eyes[this.gene(i, 'eye', 0.42, (q) => r.races[this.race(q)]?.eyes ?? [])],
      style,
      cut: this.gene(i, 'cut', 0.4, () => r.cuts),
      nose: this.gene(i, 'nose', 0.4, () => r.noses),
      ears: kind.ears,
      veins: kind.veins,
      teeth: kind.teeth,
      clothes: pick('clothes', folk.clothes),
      main,
      trim,
      extras: [],
      stage,
      grey: Math.max(0, Math.min(0.75, ((age - from) / (to - from)) * (0.35 + 0.5 * this.roll(i, 'grey')))),
      mood: 'usual',
    };
    for (const t of p.traits) out.mood = r.moods[this.people.tables.traits[t]] ?? out.mood;
    if (sex === 'm') {
      const beard = pick('beard', r.beards);
      if (beard !== 'none') out.beard = beard;
    }
    if (!r.no_hat.includes(style)) {
      if (gear && this.roll(i, 'helmet') < gear.helmet) out.hat = 'helmet';
      else if (this.roll(i, 'hat') < folk.hat) {
        out.hat = pick('which-hat', folk.hats);
        out.hat_colour = hat_colour;
        out.band = band;
      }
    }
    const has = (what: string, chance: number) => {
      if (this.roll(i, what) < chance) out.extras.push(what);
    };
    if (skin < 3) has('freckles', r.extras.freckles);
    has('earrings', sex === 'f' ? r.extras.earrings_f : r.extras.earrings_m);
    has('paint', folk.paint ?? 0);
    if (gear) {
      has('scar', gear.scar);
      has('nose-scar', gear.scar / 2);
      has('patch', gear.patch);
      out.gear = rank;
    }
    if (!out.extras.includes('patch')) has('glasses', stage === 'old' ? r.extras.glasses_old : r.extras.glasses);
    return { ...out, ...by };
  }

  /** Everybody else: a child, or somebody dressed for their trade. The face itself is the one they'd have as an adventurer. */
  private citizen(i: number, year: number): Look {
    const r = this.rules,
      c = r.civil,
      p = this.people.all[i],
      race = this.race(i),
      sex = this.sex(i),
      kind = r.races[race],
      folk = this.folk(i),
      age = year - p.born,
      grown = isGrown(p, year),
      small = age < p.grown * c.child;
    const [from, to] = r.ages[race],
      stage = age < from ? 'young' : age < to ? 'grown' : 'old',
      job: Job = r.jobs[this.jobId(i, year)] ?? {};
    const pick = (about: string, list: Weights) => among(list, this.roll(i, about)),
      one = <T>(about: string, list: T[]): T => list[Math.floor(this.roll(i, about) * list.length)],
      has = (what: string, chance: number) => {
        if (this.roll(i, what) < chance && !out.extras.includes(what)) out.extras.push(what);
      };
    const skin = this.skin(i),
      build = this.gene(i, 'build', 0.35, (q) => r.races[this.race(q)]?.builds ?? []),
      colour = this.gene(i, 'hair', 0.42, (q) => r.races[this.race(q)]?.hair[this.sex(q)] ?? []),
      [main, trim] = job.colours ? one('colours', job.colours) : one('colours', folk.colours);
    let style = pick('style', r.styles[sex]);
    if (this.roll(i, 'civil-style') < c.style) style = pick('which-civil-style', c.styles[sex]);
    if (!grown && style === 'bald') style = 'short';
    if (sex === 'm' && this.roll(i, 'thinning') < (stage === 'old' ? 0.45 : stage === 'grown' ? 0.12 : 0))
      style = pick('old', r.old_men);
    const out: Look = {
      head: `${small ? 'child' : build}-${sex}`,
      skin: r.skins[skin],
      hair: r.hair[colour],
      eye: r.eyes[this.gene(i, 'eye', 0.42, (q) => r.races[this.race(q)]?.eyes ?? [])],
      style,
      cut: this.gene(i, 'cut', 0.4, () => r.cuts),
      nose: this.gene(i, 'nose', 0.4, () => r.noses),
      ears: kind.ears,
      veins: kind.veins,
      teeth: kind.teeth,
      clothes: pick('clothes', job.clothes ?? folk.clothes),
      main,
      trim,
      extras: [],
      stage,
      grey: Math.max(0, Math.min(0.75, ((age - from) / (to - from)) * (0.35 + 0.5 * this.roll(i, 'grey')))),
      mood: 'usual',
      ground: one('ground', c.grounds),
    };
    for (const t of p.traits) out.mood = r.moods[this.people.tables.traits[t]] ?? out.mood;
    if (sex === 'm' && grown) {
      const beard =
        this.roll(i, 'civil-beard') < c.beard ? pick('which-civil-beard', c.beards) : pick('beard', r.beards);
      if (beard !== 'none') out.beard = beard;
    }
    // Under its own helmet a guard's hair is flat.
    const uniform = job.hats?.[0][0].startsWith('guard-') ?? false,
      hat = this.roll(i, 'hat') < (job.hat ?? folk.hat * (grown ? 1 : 0.5));
    if (hat && uniform && r.no_hat.includes(style)) out.style = 'short';
    if (hat && !r.no_hat.includes(out.style)) {
      out.hat = pick('which-hat', job.hats ?? folk.hats);
      if (small && out.hat === 'feather') out.hat = 'cap';
      [out.hat_colour, out.band] = one('hat-colour', job.hat_colours ?? folk.hat_colours);
    }
    if (job.work) {
      const work = pick('work', job.work);
      if (work !== 'none') out.work = work;
    }
    if (job.tool) {
      const tool = pick('tool', job.tool);
      if (tool !== 'none') out.tool = tool;
    }
    if (job.strap) out.strap = one('strap', job.strap);
    if (job.steel) out.steel = job.steel;
    if (skin < 3) has('freckles', r.extras.freckles * (small ? 2 : 1));
    has('mole', c.extras.mole);
    if (sex === 'f') has('flower', out.hat ? 0 : c.extras.flower);
    if (grown) {
      has('earrings', sex === 'f' ? r.extras.earrings_f : r.extras.earrings_m);
      has('paint', folk.paint ?? 0);
      for (const [what, chance] of Object.entries(job.extras ?? {})) if (what !== 'pipe') has(what, chance);
      if (!out.extras.includes('monocle')) has('glasses', stage === 'old' ? r.extras.glasses_old : r.extras.glasses);
      if (!out.extras.includes('stalk'))
        has('pipe', (job.extras?.pipe ?? 0) + (sex === 'm' && stage === 'old' ? c.extras.pipe : 0));
    }
    return out;
  }
}

// ---------------------------------------------------------------- the picture
/** The parts of a look, from back to front. One that a head doesn't have is left out. */
export function layers(look: Look, parts: Parts): string[] {
  const pick: Record<string, string[]> = {
    backdrop: ['backdrop'],
    'hair-back': [`hair-back/${look.style}`],
    'hat-back': [`hat-back/${look.hat}`],
    body: [`body/${look.clothes}`],
    tool: [`tool/${look.tool}`],
    work: [`work/${look.work}`],
    veins: look.veins ? ['veins'] : [],
    gear: [`gear/${look.gear}`],
    ears: [`ears/${look.ears}`],
    head: ['head'],
    nose: [`nose/${look.nose}`],
    age: [`age/${look.stage}`],
    eyes: [`eyes/${look.cut}/${look.mood}`],
    beard: [`beard/${look.beard}`],
    mouth: [`mouth/${look.mood}`],
    teeth: look.teeth ? ['teeth'] : [],
    extra: look.extras.map((e) => `extra/${e}`),
    hair: [`hair/${look.style}`],
    'hair-over': [`hair-over/${look.style}`],
    hat: [`hat/${look.hat}`],
  };
  return parts.order
    .flatMap((o) => pick[o] ?? [])
    .map((n) => `${look.head}/${n}`)
    .filter((n) => n in parts.parts);
}
type Rgb = [number, number, number];
const rgb = (c: string): Rgb => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) as Rgb;
const mixed = (a: Rgb, b: Rgb, t: number): Rgb => a.map((x, i) => x + (b[i] - x) * t) as Rgb;
/** Every ink in the colours of a look, three bytes each. The first is empty: it stands for nothing there. */
export function paints(look: Look, parts: Parts): Uint8Array {
  const gear = parts.rules.gear[look.gear ?? ''],
    hair = mixed(rgb(look.hair), rgb(parts.rules.grey), look.grey),
    skin = look.stage === 'old' ? mixed(rgb(look.skin), rgb('cdb7a8'), 0.16) : rgb(look.skin);
  const roles: Record<string, Rgb> = {
    skin,
    hair,
    tips: look.tips ? rgb(look.tips) : hair,
    eye: rgb(look.eye),
    main: rgb(look.main),
    trim: rgb(look.trim),
    hat: rgb(look.hat_colour ?? look.main),
    band: rgb(look.band ?? look.trim),
    strap: rgb(look.strap ?? gear?.strap ?? '7a5a3c'),
    steel: rgb(look.steel ?? gear?.steel ?? '9a97a6'),
    gem: rgb(look.gem ?? gear?.gem ?? 'e8bd4e'),
    ground: rgb(look.ground ?? gear?.gem ?? look.main),
  };
  const out = new Uint8Array(parts.inks.length * 3);
  parts.inks.forEach((ink, n) => {
    if (!n) return;
    const [base, ...more] = ink.split('>');
    let c = roles[base] ?? rgb(base);
    for (const m of more) {
      const [to, t] = m.split('*');
      c = mixed(c, rgb(to), Number(t));
    }
    c.forEach((x, k) => {
      out[n * 3 + k] = Math.floor(x + 0.5);
    });
  });
  return out;
}
/** The face, three bytes a pixel. */
export function paint(look: Look, parts: Parts): Uint8Array {
  const { size, px } = parts,
    colours = paints(look, parts),
    out = new Uint8Array(size * size * 3);
  for (const name of layers(look, parts)) {
    const [x0, y0, w, h, from] = parts.parts[name];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ink = px[from + y * w + x];
        if (ink) {
          const o = ((y0 + y) * size + x0 + x) * 3;
          out[o] = colours[ink * 3];
          out[o + 1] = colours[ink * 3 + 1];
          out[o + 2] = colours[ink * 3 + 2];
        }
      }
  }
  return out;
}

// ---------------------------------------------------------------- the file
/** Opens people/faces.vpfc.gz after it's unpacked: "VPFC", the length of a JSON text, that text, and one byte a pixel. */
export function openParts(file: Uint8Array): Parts {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (new TextDecoder().decode(file.subarray(0, 4)) !== 'VPFC') throw new Error('This is not a file of faces.');
  const length = view.getUint32(4, true),
    { version, ...head } = JSON.parse(new TextDecoder().decode(file.subarray(8, 8 + length))) as Omit<Parts, 'px'> & {
      version: number;
    };
  if (version !== 1) throw new Error(`This file of faces is version ${version}, and this reader knows version 1.`);
  return { ...head, px: file.subarray(8 + length) };
}

/** What is wrong with a look, in words: a part that isn't there would leave a hole in somebody's face. */
export function wrongWithLook(look: Look, parts: Parts): string[] {
  const has = (n: string) => `${look.head}/${n}` in parts.parts,
    out: string[] = [],
    hidden = look.hat === 'stinger';
  const needs = hidden
    ? [`body/${look.clothes}`, `hat/${look.hat}`]
    : [
        'head',
        `eyes/${look.cut}/${look.mood}`,
        `nose/${look.nose}`,
        `mouth/${look.mood}`,
        `hair/${look.style}`,
        `body/${look.clothes}`,
        `ears/${look.ears}`,
        ...(look.hat ? [`hat/${look.hat}`] : []),
        ...(look.beard ? [`beard/${look.beard}`] : []),
        ...(look.gear ? [`gear/${look.gear}`] : []),
        ...(look.work ? [`work/${look.work}`] : []),
        ...(look.tool ? [`tool/${look.tool}`] : []),
        ...look.extras.map((e) => `extra/${e}`),
      ];
  for (const n of needs) if (!has(n)) out.push(`${look.head} has no ${n}`);
  for (const [k, c] of Object.entries({
    skin: look.skin,
    hair: look.hair,
    eye: look.eye,
    main: look.main,
    trim: look.trim,
    tips: look.tips,
    hat_colour: look.hat_colour,
    band: look.band,
    ground: look.ground,
    steel: look.steel,
    strap: look.strap,
    gem: look.gem,
  }))
    if (c !== undefined && !/^[0-9a-f]{6}$/.test(c)) out.push(`${k} "${c}" is no colour`);
  return out;
}
