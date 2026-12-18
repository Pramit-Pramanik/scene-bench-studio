# Milestone 01: a scene you can look around

## The mental model

Think of the scene as a small tabletop. The grid marks the floor, the cube and sphere are objects, the lights make their shape visible, and the camera is your point of view. Moving the camera changes the picture without moving either object.

1. **Model space:** A cube's vertices are defined around its own origin. Its size is part of its geometry.
2. **World space:** A mesh has a position in the scene. For example, the cube is 1.3 units high and centered at y = 0.65, so its bottom lies on y = 0.
3. **View and projection:** The camera turns world positions into positions relative to itself. Perspective makes distant objects appear smaller; final projection maps them into the viewport. Three.js performs these steps for now rather than exposing shader or OpenGL setup.
4. **Input:** Dragging or zooming updates the camera via OrbitControls. The objects remain untouched. Reset restores the camera position and target saved at startup.
5. **Output:** Renderer, scene, and camera create a frame. There is no permanent animation loop; camera changes and viewport resizes request a new render. The pixel ratio is capped to limit high-DPI rendering cost.

## Read the files in this order

- **index.html:** Describes the page, camera control, 3D preview and scene list.
- **src/scene.ts:** Builds the floor grid, two lights, and primitive meshes.
- **src/main.ts:** Starts WebGL, sets the camera, listens to input and resize, and handles missing or interrupted WebGL.
- **src/style.css:** Makes the preview and scene list fit wide and narrow viewports.
- **tests/viewer.spec.ts:** Replays real interactions in Chromium, including a simulated unsupported browser.

## Exercises before the next milestone

1. Change the cube's x coordinate and predict its direction before refreshing. The camera's viewing angle affects what counts as screen-left.
2. Why does changing the canvas size require updating the camera's aspect ratio too? Try resizing the window and check that the sphere stays round.
3. Orbit in both directions. Which values change, the mesh positions or the camera's position around its target?
4. Notice the gap between viewing and editing: there is no way to know what a click hit yet. Next we'll convert a pointer coordinate into a camera ray and keep only the nearest visible primitive.

## Scope

This is a viewer. It has no selection, transform gizmos, object creation, mesh editing, or import/export. Those are separate milestones. The first planned extension beyond the chapter's basic modelling interaction is a versioned scene file with round-trip tests.
