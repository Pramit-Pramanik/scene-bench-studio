# Milestone 02: picking and editing

Pick the cube or sphere in the viewport or through its button in the Scene list. The gold box shows what is selected. Try changing X or Scale and press **Apply transform**. Select the other shape and back to check that edits are independent. Reset camera restores only your viewpoint.

## What happens when you tap the scene?

1. **Disambiguate the gesture.** Picking accepts a single primary pointer that did not travel more than six CSS pixels. A drag, a cancelled pointer, or a second touch cancels the pick. OrbitControls still owns moving the camera.
2. **Normalize the coordinates.** The pointer and canvas rectangle are measured in CSS pixels, so HiDPI drawing buffers do not shift the target. The rectangle maps to camera coordinates from −1 to +1, with positive Y upwards.
3. **Cast a ray.** Three.js projects a line from the camera through that cursor position. We intersect only the editable shapes, not the floor grid or selection outline, and choose the nearest hit. Empty space clears selection.
4. **Apply a transform.** The inspector assigns the mesh its new X/Y/Z position and uniform scale. Because neither mesh has a grouping parent yet, local and world position currently agree. The outline updates with the mesh. Native numeric constraints prevent incomplete or out-of-range drafts from being applied.

## Small extension: Apply & ground

The second apply button commits the draft but adjusts Y so that the object's lowest point sits on the grid. It reads the mesh's world-space bounding box *after* scaling it, subtracts the lower Y bound, and leaves X, Z and scale alone. For instance, the sphere has radius 0.72; at scale 1.5 its centre is approximately 1.08 above the floor when grounded.

## Boundaries

- X, Y and Z are in scene units, from −10 to 10. Uniform scale multiplies the shape's original size on all axes (0.25 to 4).
- Edits stay in the current page; refreshing resets the scene. Grouping and scene files are later milestones.
- For keyboard access, tab to Cube or Sphere and press Enter, then use the form. Applying a transform does not require the canvas pointer.
- The initial viewer orbit and zoom tests still run alongside new checks for empty-space clicks, overlap ordering, drag suppression, input validation and mobile tapping.

**Next concept:** Parent and child transforms. Moving a group should move both children without rewriting their local positions.
