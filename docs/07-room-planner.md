# Room planner: will the furniture fit?

Measure the room and furniture in whole centimetres. Open **Room planner** from the 3D modeller, enter the room measurements, then add a bed, desk or chair. Preset dimensions are starting points, not standard furniture sizes. Rename or resize each piece to match the one you're moving. The starter plan is a small bedroom plus study corner. Use **Custom piece** for a sofa, cabinet, bed, desk/table, chair or simple volume. Name it, enter actual width, depth and height, and pick a finish. Change the finish later in the inspector. The planner checks the same footprint for every shape.

**Drag an item from the catalogue** to place it, or drag an existing piece to try a different spot. Clicking a catalogue button still adds its preset, and **Place selected** lets you choose a spot without dragging. Drop positions snap to 5 cm. The **Left offset** and **Top offset** fields measure from the plan's upper-left corner and allow exact 1 cm edits.

**Rotate 90°** turns the selected piece clockwise every time you press it: 0°, 90°, 180°, 270°, then back to 0°. The short mark in the plan shows which way the piece faces. The top-left point of its footprint stays fixed. Your layout, including its rotation, is saved in this browser. If another tab saves a newer layout, this tab keeps your draft but blocks it from overwriting the newer copy.

The fit check uses rectangular furniture footprints. Touching an edge is allowed; overlapping or crossing the room boundary is flagged. Interior floor area is shown in square metres from the measured width and depth.

## Walls, doors and windows

Open **Walls & openings**. The four perimeter walls follow the inside dimensions of the room. Set wall height and paint, and try honey oak, limestone tile or slate flooring. To add an opening, select a wall, enter the distance from its start and the opening width, and choose the hinge end if it is a door. North and south offsets are measured left to right; east and west offsets run top to bottom. Openings can't overlap each other or extend beyond the wall.

Doors use a 90° inward swing. If a furniture footprint intrudes into the swing, the plan highlights it and the fit panel names the obstruction. This doesn't model outward, sliding or folding doors. Windows use a fixed visual sill and do not contribute to the furniture fit check.

Select a piece and choose **Check gaps** to compare its nearest facing spaces with a target you enter. Dashed marks show local distances, not a complete route through the room. A side blocked by overlapping furniture has no gap reading. Door and gap results are planning estimates, not a building-code or accessibility assessment. The room itself is still rectangular.

The header switch changes between the **light clay-and-cream** and **dark espresso** themes. That preference is saved separately from the layout and does not reset the camera or change furniture measurements.

## Inspect the same room in 3D

Choose **3D perspective**. Near walls cut away as you orbit so furniture remains visible. Orbit to the opposite side to see the full openings on those walls. Drag furniture to move it, or drag an empty part of the view to orbit. A successful drop updates the same measured layout as the floor plan. The bed has separate frame, headboard, mattress, pillows and bedding; the desk has drawer and legs; the chair has a seat and back. Scene Bench generates those models to your measurements with Three.js rounded geometry, materials and shadows. No furniture images or external model downloads are needed.

Use **Isometric**, **Overhead**, **Front**, or **Focus selected**. Three.js OrbitControls handles free camera movement; Tween.js animates the presets and stops when you take over. With reduced motion turned on, presets switch immediately. Browsers without WebGL can still use the floor plan and fit checks. The 3D view uses exactly the same occupied rectangles as the plan, not the contour of the individual decorative meshes.

![Scene Bench room planner showing a bed, desk and chair in 3D](room-preview.jpg)

The workspace takes its catalogue-and-canvas layout from [Sweet Home 3D's guide](https://www.sweethome3d.com/users-guide/) and its one-step quarter turn from the [Floorplanner editor manual](https://cdn.floorplanner.com/static/brochures/Floorplanner%20editor%20manual%20version%20180219.pdf). The page stays fixed; only the catalogue, inspector and long warning lists scroll.
