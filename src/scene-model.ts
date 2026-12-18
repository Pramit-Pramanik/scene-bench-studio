import { Euler, Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { decodeScene, type SceneDocument, type SceneNodeSpec } from './scene-format';
type Position = SceneNodeSpec['position'];
type Pose = { position: Position; scale: number; rotation?: SceneNodeSpec['rotation'] };
const origin: Pose = { position: [0, 0, 0], scale: 1 };

export const initialScene: SceneDocument = {
  version: 2,
  nodes: [
    { id: 'cube-1', name: 'Cube', kind: 'cube', position: [-1.05, .65, 0], scale: 1 },
    { id: 'sphere-1', name: 'Sphere', kind: 'sphere', position: [1.05, .72, 0], scale: 1 },
  ],
};

const orientation = (p: Pose) => p.rotation ? new Quaternion(...p.rotation).normalize() : new Quaternion();

export function rotationFromDegrees(deg: Position): NonNullable<Pose['rotation']> {
  const [x, y, z] = deg.map(MathUtils.degToRad) as Position;
  return new Quaternion().setFromEuler(new Euler(x, y, z, 'XYZ')).normalize().toArray();
}

export function degreesFromRotation(p: Pose): Position {
  const { x, y, z } = new Euler().setFromQuaternion(orientation(p), 'XYZ');
  return [x, y, z].map(MathUtils.radToDeg) as Position;
}

export function composePose(a: Pose, b: Pose): Pose {
  const qa = orientation(a);
  return {
    position: new Vector3(...b.position).multiplyScalar(a.scale).applyQuaternion(qa)
      .add(new Vector3(...a.position)).toArray(),
    scale: a.scale * b.scale,
    rotation: qa.multiply(orientation(b)).normalize().toArray(),
  };
}

type Located = { node: SceneNodeSpec; siblings: SceneNodeSpec[]; parent: Pose };
export function locate(nodes: SceneNodeSpec[], id: string, parent: Pose = origin): Located | undefined {
  for (const node of nodes) {
    if (node.id === id) return { node, siblings: nodes, parent };
    if (node.children) {
      const result = locate(node.children, id, composePose(parent, node));
      if (result) return result;
    }
  }
}

export function validateWorld(doc: SceneDocument) {
  const visit = (nodes: SceneNodeSpec[], parent: Pose) => {
    for (const n of nodes) {
      const p = composePose(parent, n);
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
  const children = (node.children ?? []).map(child => ({ ...child, ...composePose(node, child) }));
  siblings.splice(siblings.indexOf(node), 1, ...children);
  return children[0]?.id ?? null;
}

export function lowestWorldY(node: SceneNodeSpec, parent: Pose): number {
  const world = composePose(parent, node);
  if (node.kind === 'group') return Math.min(...(node.children ?? []).map(child => lowestWorldY(child, world)));
  if (node.kind === 'sphere') return world.position[1] - world.scale * .72;
  const m = new Matrix4().makeRotationFromQuaternion(orientation(world)).elements;
  const extent = .65 * world.scale * (Math.abs(m[1]!) + Math.abs(m[5]!) + Math.abs(m[9]!));
  return world.position[1] - extent;
}

export function groundNode(node: SceneNodeSpec, parent: Pose) {
  const bottom = lowestWorldY(node, parent);
  if (!Number.isFinite(bottom)) throw new Error('An empty group cannot be placed on the grid.');
  const correction = new Vector3(0, -bottom, 0).applyQuaternion(orientation(parent).invert())
    .divideScalar(parent.scale);
  node.position = new Vector3(...node.position).add(correction).toArray();
}
