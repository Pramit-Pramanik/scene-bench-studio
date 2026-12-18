# Scene Bench

A small browser-based 3D modeller, built one concept at a time. The goal is to learn how a 2D screen shows and edits a 3D scene, not to recreate a full CAD package.

**Try it:** [Room Planner](https://pramit-pramanik.github.io/scene-bench-studio/?view=room) · [3D modeller](https://pramit-pramanik.github.io/scene-bench-studio/)

## Start here

Use Node.js 22.12 or newer (Node 24 recommended) and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the localhost address Vite prints. Drag across the view to orbit; scroll or pinch to zoom; **Reset camera** returns to the starting view. Click or tap a shape, or select it from the Scene list, to edit position, rotation, and uniform scale. Check sibling rows to group them; use **Save JSON** and **Open scene** to move a layout between tabs. Undo and Redo remember the last 64 committed scene edits. Read [01 · How the viewer works](docs/01-viewer.md) then [02 · Picking and editing](docs/02-editing.md), [03 · Scene hierarchy](docs/03-grouping.md), and [04 · Saving scenes](docs/04-scene-files.md).

To verify a change:

```sh
npm run build
npx playwright install chromium
npm test
```

The tests use the production build and check rendered camera changes, reset, viewport resize, the no-WebGL state, picking, and transform editing. Some Linux environments also need Chromium system dependencies; see [Playwright’s browser installation guide](https://playwright.dev/docs/browsers). An existing Chromium can be selected with `CHROMIUM_PATH`.

![Scene Bench viewer with the cube and sphere on a perspective grid](docs/viewer.png)

## Real-world mode: Room planner

Use **Room planner** from the modeller to lay out a small room before moving furniture. Drag furniture into the plan, place it in 5 cm steps, and rotate it 90° at a time. Adjust exact measurements in the inspector and check for overlapping or out-of-bounds furniture. A sample bedroom and study corner is included. Switch from the measured plan to an animated 3D view with procedural furniture. [Read the room planner guide](docs/07-room-planner.md).

## Milestones

| Step | What it teaches | Acceptance check |
| --- | --- | --- |
| 0. Scope | How the viewer, scene, and input fit together | A written roadmap and clear non-goals. |
| 1. Viewer | Scene, camera, lighting, viewport, and orbit controls | A cube and sphere render, the camera orbits and resets, and the viewport resizes. |
| 2. Pick and edit | Turning a pointer coordinate into a ray; local vs. world transforms | Select the nearest hit, then move or scale the selected object. |
| 3. Groups | Parent/child transforms and a scene tree | A parent moves its children without changing their local transforms. |
| 4. Save and restore | An original extension: versioned JSON scene documents | Export a scene, import it into a clean tab, and recover names, positions, and hierarchy. Reject invalid files. |

**Current milestone: 4, Save and restore.** The four original milestones are complete. [Rotation and oriented groups](docs/05-rotation.md) and [undo/redo](docs/06-history.md) extend the editor. No mesh sculpting, CAD constraints, or public deployment in the initial scope.

## Source of inspiration

[A 3D Modeller](https://aosabook.org/en/500L/a-3d-modeller.html), by Erick Dransch in *500 Lines or Less*. The chapter uses Python, GLUT and legacy OpenGL to teach viewer, scene, nodes, and picking. Scene Bench is an independent TypeScript implementation using Three.js and browser input. It does not copy the chapter's Python code.
