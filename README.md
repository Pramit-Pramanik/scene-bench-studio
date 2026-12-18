# Scene Bench

A small browser-based 3D modeller, built one concept at a time. The goal is to learn how a 2D screen shows and edits a 3D scene, not to recreate a full CAD package.

## Milestones

| Step | What it teaches | Acceptance check |
| --- | --- | --- |
| 0. Scope | How the viewer, scene, and input fit together | A written roadmap and clear non-goals. |
| 1. Viewer | Scene, camera, lighting, viewport, and orbit controls | A cube and sphere render, the camera orbits and resets, and the viewport resizes. |
| 2. Pick and edit | Turning a pointer coordinate into a ray; local vs. world transforms | Select the nearest hit, then move or scale the selected object. |
| 3. Groups | Parent/child transforms and a scene tree | A parent moves its children without changing their local transforms. |
| 4. Save and restore | An original extension: versioned JSON scene documents | Export a scene, import it into a clean tab, and recover names, positions, and hierarchy. Reject invalid files. |

Only the current milestone should be expected to work. Later rows are plans, not advertised features. No mesh sculpting, CAD constraints, or public deployment in the initial scope.

## Source of inspiration

[A 3D Modeller](https://aosabook.org/en/500L/a-3d-modeller.html), by Erick Dransch in *500 Lines or Less*. The chapter uses Python, GLUT and legacy OpenGL to teach viewer, scene, nodes, and picking. Scene Bench is an independent TypeScript implementation using Three.js and browser input. It does not copy the chapter's Python code.
