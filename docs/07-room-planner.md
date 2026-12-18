# Room planner: will the furniture fit?

Measure the room and furniture in whole centimetres. Open **Room planner** from the 3D modeller, enter the room measurements, then add a bed, desk or chair. Preset dimensions are starting points, not standard furniture sizes. Rename or resize each piece to match the one you're moving. The starter plan is a small bedroom plus study corner. Use **Custom piece** for a sofa, cabinet, bed, desk/table, chair or simple volume. Name it, enter actual width, depth and height, and pick a finish. Change the finish later in the inspector. The planner checks the same footprint for every shape.

**Drag an item from the catalogue** to place it, or drag an existing piece to try a different spot. Clicking a catalogue button still adds its preset, and **Place selected** lets you choose a spot without dragging. Drop positions snap to 5 cm. The **Left offset** and **Top offset** fields measure from the plan's upper-left corner and allow exact 1 cm edits.

**Rotate 90°** turns the selected piece clockwise every time you press it: 0°, 90°, 180°, 270°, then back to 0°. The short mark in the plan shows which way the piece faces. The top-left point of its footprint stays fixed. Your layout, including its rotation, is saved in this browser.

The fit check works with rectangular footprints. Touching an edge is allowed, but shared interior area is flagged as overlap. Pieces outside the room get a separate warning. It does not check door swing, route width, irregular walls, stairs or accessibility.

The header switch changes between the **light clay-and-cream** and **dark espresso** themes. That preference is saved separately from the layout and does not reset the camera or change furniture measurements.

## Inspect the same room in 3D

Choose **3D perspective**. Drag furniture to move it, or drag an empty part of the view to orbit. A successful drop updates the same measured layout as the floor plan. The bed has separate frame, headboard, mattress, pillows and bedding; the desk has drawer and legs; the chair has a seat and back. Scene Bench generates those models to your measurements with Three.js rounded geometry, materials and shadows. No furniture images or external model downloads are needed.

Use **Isometric**, **Overhead**, **Front**, or **Focus selected**. Three.js OrbitControls handles free camera movement; Tween.js animates the presets and stops when you take over. With reduced motion turned on, presets switch immediately. Browsers without WebGL can still use the floor plan and fit checks. The 3D view uses exactly the same occupied rectangles as the plan, not the contour of the individual decorative meshes.

![Scene Bench room planner showing a bed, desk and chair in 3D](room-preview.jpg)

The workspace takes its catalogue-and-canvas layout from [Sweet Home 3D's guide](https://www.sweethome3d.com/users-guide/) and its one-step quarter turn from the [Floorplanner editor manual](https://cdn.floorplanner.com/static/brochures/Floorplanner%20editor%20manual%20version%20180219.pdf). The page stays fixed; only the catalogue, inspector and long warning lists scroll.
