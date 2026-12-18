# Milestone 03: a scene tree

Add a cube or sphere to build a layout. Check two or more rows at the same indentation under the same parent, then choose **Group checked**. The tree indents the children. Select the parent row and change its position or scale to move its whole assembly; individual children can still be selected and edited.

## Why nothing jumps when you group

Every stored position is relative to its parent. Since this editor uses translation and one scale factor, a child's world position is its parent's world position plus the child's local position multiplied by the parent's world scale. World scale is the product of both scales.

New groups begin at the average of the children’s previous positions and have scale 1. Subtracting the new pivot from each child’s position offsets the added parent, so their world poses are unchanged. On **Ungroup selected**, compose the group and child transforms before removing the wrapper. That preserves pose even inside an already-moved or scaled group.

## Boundaries

- Grouping only accepts direct siblings and maintains their order. A group can contain other groups. A scene supports at most 120 nodes and 12 levels.
- The viewport picks the nearest shape, not its enclosing group. Use the Scene list to select the whole group.
- Grounding a nested object uses the world floor, not the parent's local origin.
- The numerical editor rejects cumulative transforms that become too extreme. No rotations, non-uniform scale, or arbitrary reparenting yet.
