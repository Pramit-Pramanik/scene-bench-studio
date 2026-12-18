# Milestone 04: save and reopen a scene

Choose **Save JSON** to download a scene file. In a new tab, choose **Open scene**, then select that file. Names, shapes, positions, scale, groups, and child order return. The camera resets to its starting viewpoint and selection clears. No account or backend is involved, and the app does not store edits automatically.

## The file is data, not code

The root object has a version (currently 2; version 1 still imports) and a list of nodes. Each node has a stable ID, name, kind, position in its parent, orientation, and uniform scale. Groups also have children. The renderer reconstructs this tree when you open it. Camera, viewport size, and which row is selected are intentionally not part of the file.

The editor checks the whole file before replacing the current scene: correct version, bounded file size, node count, nesting, unique IDs, finite transforms, and acceptable cumulative world transforms. A broken file leaves the scene and current selection unchanged. A valid file asks before replacing unsaved changes.

## Try it

1. Add one or two primitives and group two sibling rows.
2. Move and scale the group, then save.
3. Open the downloaded file in another tab. Select the group and compare its position and scale.
4. Load a malformed test file: the error should appear without clearing the scene.

This format is for Scene Bench layouts, not a 3D printer or a general mesh exchange format.
