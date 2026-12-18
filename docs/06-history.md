# Undo and redo

Undo and Redo are next to the scene-file controls. You can also use **Ctrl/Cmd+Z** to undo, **Ctrl/Cmd+Shift+Z** to redo, and **Ctrl+Y** on Windows. In a number field, the browser handles editing shortcuts normally.

Scene Bench remembers the last 64 committed scene edits. Adding, grouping, ungrouping, applying a transform, and opening a different valid scene can all be undone. Picking and orbiting are not scene edits. A new edit after undo drops the old redo path; an invalid file or unchanged form does not. Reset camera changes only the viewpoint.

The history holds validated snapshots of the scene tree and the selected node. Undo restores the last snapshot rather than trying to reverse every operation separately. Saving a download or opening a file makes that snapshot the clean point for the Unsaved edits indicator. History and unsaved work do not survive a page refresh.
