# Room planner: will the furniture fit?

Measure the room and furniture in whole centimetres. Open **Room planner** from the 3D modeller, enter the room measurements, then add a bed, desk or chair. Preset dimensions are starting points, not standard furniture sizes. Rename or resize each piece to match the one you're moving. The starter plan is a small bedroom plus study corner.

**Left offset** and **Top offset** measure from the plan's upper-left corner. Turning a piece by 90° swaps its occupied width and depth while keeping that corner fixed. To place a piece with the cursor, select it, choose **Place selected**, and click the plan. This snaps to 5 cm; the numeric fields allow 1 cm increments. Your layout is saved in the browser you used.

The fit check works with rectangular footprints. Touching an edge is allowed, but shared interior area is flagged as overlap. Pieces outside the room get a separate warning. It does not check door swing, route width, irregular walls, stairs or accessibility.

## Inspect the same room in 3D

Choose **3D perspective**. The bed has separate frame, headboard, mattress, pillows and bedding; the desk has drawer and legs; the chair has a seat and back. Scene Bench generates those models to your measurements with Three.js rounded geometry, materials and shadows. No furniture images or external model downloads are needed.

Use **Isometric**, **Overhead**, **Front**, or **Focus selected**. Three.js OrbitControls handles free camera movement; Tween.js animates the presets and stops when you take over. With reduced motion turned on, presets switch immediately. Browsers without WebGL can still use the floor plan and fit checks. The 3D view uses exactly the same occupied rectangles as the plan, not the contour of the individual decorative meshes.

![Scene Bench room planner showing a bed, desk and chair in 3D](room-preview.jpg)
