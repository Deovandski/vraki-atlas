# The groups of the Layers panel

- **The layers fold into groups** (Deovandski, 2026-12-27: "on the "Show" with all the cheboxes, it is busy, so we need to do something better to group layers, and ensure that we have all the features that the map engine offers available to be played with/tested etc."; Deovandski chose "Folding groups" over buttons on the map). The groups and the ready-made sets are `src/atlas/layer-groups.ts`, without a screen, the panel is `src/scripts/atlas/layer-groups.ts`, and what its choices do to the map is `src/scripts/atlas/try-out.ts`, which loads when one of them is first used.
  - **A new layer says its `group`** on its line in `src/atlas/layers.ts`, and `later: true`, so that a browser that kept its layers the old way sees it as its line says. If it only shows up close, it gets a line in `NEAR`.
  - **What a layer can do is right under it,** in `UNDERS`, and only while it is on. A new ability of the map engine gets its switch there in the same pull request, so that the Atlas stays the place where all of them can be tried.
  - **The pictures keep their two sliders** (Deovandski, 2026-12-27: "Under pictures instead of the button group "world map, tracking map" and "Pixel AI", None I want you reuse the existing horizontal sliders."). Never turn them into buttons.
  - **Another season, hour or weather is another day of the calendar,** never a look that the date doesn't have. Only the snow slider (`App.snow`) and the ring on circles are for show, and neither is saved.
  - **One colour at a time,** and the order and the sets, are proposed. "Banners and city names" stays off the Atlas until Deovandski says otherwise.
  - The Layers menu of the map on other websites has the same groups (`layersMenu()` in `src/shared-map/vraki-map.ts`).
