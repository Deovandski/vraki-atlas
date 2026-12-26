// The one content collection: the Tech Specs, one Markdown file each in src/content/specs/. The file's name is its
// address (/tech-specs/<name>/). The rules for writing one are in .claude/rules/tech-specs.md.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** One box of a flowchart (src/components/reusable/FlowChart.astro). A choice has branches, each with its own boxes. */
const box = z.strictObject({
  title: z.string(),
  text: z.string().optional(),
  icon: z.string().optional(),
  code: z.string().optional(),
  kind: z.enum(['step', 'start', 'end', 'decision', 'store', 'warn']).optional(),
});
const step = box.extend({
  branches: z.array(z.strictObject({ label: z.string(), steps: z.array(box) })).optional(),
});

const specs = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/specs' }),
  schema: z.strictObject({
    title: z.string(),
    /** Where it stands, in tens, so that a new one fits between two others. */
    order: z.number().int(),
    /** A heading of the list on /tech-specs/ (GROUPS in src/lib/specs.ts). */
    group: z.enum(['map', 'towns', 'world', 'out']),
    /** One sentence: what the part does. */
    summary: z.string(),
    chart: z.strictObject({ title: z.string(), across: z.boolean().optional(), steps: z.array(step) }),
    /** The spec sheet. `code` lists files and folders of this repository; the build stops when one isn't there. */
    sheet: z.strictObject({
      reads: z.string().optional(),
      writes: z.string().optional(),
      keeps: z.string().optional(),
      checked: z.string().optional(),
      code: z.array(z.string()).min(1),
    }),
    /** Why it is like this. `guess` marks a reason nobody wrote down at the time. */
    why: z.array(z.strictObject({ what: z.string(), because: z.string(), guess: z.boolean().optional() })).min(1),
    /** Chapters of docs/white-paper/ about it, by file name without the number and .md. */
    papers: z.array(z.string()).default([]),
    /** A page of this website where it can be seen: its address and its name. */
    see: z.strictObject({ page: z.string(), name: z.string() }).optional(),
  }),
});

export const collections = { specs };
