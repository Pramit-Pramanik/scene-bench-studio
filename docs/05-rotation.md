# Rotation and oriented groups

Select a shape or group, change **Rot X**, **Rot Y**, or **Rot Z** in degrees, then choose **Apply transform**. These are local rotations: a child inherits its parent's orientation, scale, and translation. The viewport still picks individual shapes; select a group in the Scene tree to rotate it as one assembly.

The inspector uses XYZ Euler angles because they are practical to enter. The scene stores a normalized quaternion, a four-number rotation representation. When ungrouping, Scene Bench composes the parent's and child's orientation before lifting the child. It also rotates the child's offset and applies inherited scale, so the pieces remain where they were in world space.

**Apply & ground** now measures the true lowest world point of a rotated cube or a group of primitives. It transforms the needed vertical movement back into the parent's coordinates, so even a child under a sideways parent goes straight toward the world floor.

New saves use version 2 to store rotations. Version 1 files still load with each shape initially unrotated. Use this version of the app to reopen files saved with rotations.
