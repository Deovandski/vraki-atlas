# The 53 zones

- **The 53 zones are approved** (Deovandski, 2026-12-24), and `world/zones.json` is their home: `tools/apply.ts` writes to it, and `npm run world` says where a border was moved in one zone and not in its neighbour. Their names are his to change in the editor, so build on a zone's id, never its name. The editor needs `zones[].id`, `name`, `kind`, `hash`, `nature`, `region`, `bandits`, `label` and `shapes`. A layout hangs from a place's id, never from a zone.
