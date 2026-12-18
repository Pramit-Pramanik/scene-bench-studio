import { decodeScene, type SceneDocument, type SceneNodeSpec } from './scene-format';
type Position = SceneNodeSpec['position'];
type Pose = { position: Position; scale: number };
const origin: Pose = { position: [0, 0, 0], scale: 1 };

export const initialScene: SceneDocument = {
  version: 1,
  nodes: [
    { id: 'cube-1', name: 'Cube', kind: 'cube', position: [-1.05, .65, 0], scale: 1 },
    { id: 'sphere-1', name: 'Sphere', kind: 'sphere', position: [1.05, .72, 0], scale: 1 },
  ],
};

const combine = (a: Pose, b: Pose): Pose => ({
  position: [
    a.position[0] + b.position[0] * a.scale,
    a.position[1] + b.position[1] * a.scale,
    a.position[2] + b.position[2] * a.scale,
  ],
  scale: a.scale * b.scale,
});

type Located = { node: SceneNodeSpec; siblings: SceneNodeSpec[]; parent: Pose };
export function locate(nodes: SceneNodeSpec[], id: string, parent: Pose = origin): Located | undefined {
  for (const node of nodes) {
    if (node.id === id) return { node, siblings: nodes, parent };
    if (node.children) {
      const result = locate(node.children, id, combine(parent, node));
      if (result) return result;
    }
  }
}

export function validateWorld(doc: SceneDocument) {
  const visit = (nodes: SceneNodeSpec[], parent: Pose) => {
    for (const n of nodes) {
      const p = combine(parent, n);
      if (p.scale < 1e-6 || p.scale > 1e4 || p.position.some(v => !Number.isFinite(v) || Math.abs(v) > 1e6)) {
        throw new Error('An object would be too small, too large, or too far from the scene origin.');
      }
      if (n.children) visit(n.children, p);
    }
  };
  visit(doc.nodes, origin);
  return doc;
}

export function checkedScene(doc: SceneDocument) {
  return validateWorld(decodeScene(JSON.stringify(doc)));
}

function nextIdentity(doc: SceneDocument, kind: SceneNodeSpec['kind']) {
  let n = 1;
  while (locate(doc.nodes, kind + '-' + n)) n++;
  return { id: kind + '-' + n, name: kind[0]!.toUpperCase() + kind.slice(1) + ' ' + n };
}
export function addShape(doc: SceneDocument, kind: 'cube' | 'sphere') {
  const item = nextIdentity(doc, kind);
  const x = doc.nodes.length ? (doc.nodes.length % 5) - 2 : 0;
  doc.nodes.push({ ...item, kind, position: [x, kind === 'cube' ? .65 : .72, -1.7], scale: 1 });
  return item.id;
}

export function groupSiblings(doc: SceneDocument, ids: Set<string>) {
  if (ids.size < 2) throw new Error('Check at least two nodes to group.');
  const first = locate(doc.nodes, ids.values().next().value!);
  if (!first) throw new Error('The checked nodes are no longer in the scene.');
  const siblings = first.siblings;
  const members = siblings.filter(n => ids.has(n.id));
  if (members.length !== ids.size) throw new Error('Group nodes that share the same parent.');
  const pivot: Position = [0, 0, 0];
  for (const n of members) for (const axis of [0, 1, 2] as const) pivot[axis] += n.position[axis] / members.length;
  const item = nextIdentity(doc, 'group');
  const group: SceneNodeSpec = {
    ...item, kind: 'group', position: pivot, scale: 1,
    children: members.map(n => ({ ...n, position: [n.position[0] - pivot[0], n.position[1] - pivot[1], n.position[2] - pivot[2]] })),
  };
  const replacement = siblings.flatMap(n => n === members[0] ? [group] : ids.has(n.id) ? [] : [n]);
  siblings.splice(0, siblings.length, ...replacement);
  return item.id;
}

export function ungroupNode(doc: SceneDocument, id: string) {
  const result = locate(doc.nodes, id);
  if (!result || result.node.kind !== 'group') throw new Error('Select a group to ungroup it.');
  const { node, siblings } = result;
  const children = (node.children ?? []).map(child => ({ ...child, ...combine(node, child) }));
  siblings.splice(siblings.indexOf(node), 1, ...children);
  return children[0]?.id ?? null;
}

function minY(node: SceneNodeSpec): number {
  if (node.kind !== 'group') return node.position[1] - node.scale * (node.kind === 'cube' ? .65 : .72);
  return node.position[1] + node.scale * Math.min(...(node.children ?? []).map(minY));
}
export function groundNode(node: SceneNodeSpec, parent: Pose) {
  const bottom = minY(node);
  if (!Number.isFinite(bottom)) throw new Error('An empty group cannot be placed on the grid.');
  node.position[1] = Math.round((node.position[1] - bottom - parent.position[1] / parent.scale) * 1e6) / 1e6;
}
