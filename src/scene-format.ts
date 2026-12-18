export interface SceneNodeSpec {
  id: string;
  name: string;
  kind: 'cube' | 'sphere' | 'group';
  position: [number, number, number];
  scale: number;
  rotation?: [number, number, number, number];
  children?: SceneNodeSpec[];
}
export interface SceneDocument { version: 2; nodes: SceneNodeSpec[] }

const invalid = (message: string): never => { throw new Error(message); };
const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : invalid('Expected an object.');
const bounded = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

export function decodeScene(text: string): SceneDocument {
  if (text.length > 262144 || new TextEncoder().encode(text).length > 262144) {
    invalid('Scene JSON must be at most 256 KiB.');
  }
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { invalid('The scene file is not valid JSON.'); }
  const doc = record(raw);
  if (doc.version !== 1 && doc.version !== 2) invalid('Unsupported scene version; expected version 1 or 2.');
  const ids = new Set<string>();
  let count = 0;
  function nodes(input: unknown, depth: number, path: string): SceneNodeSpec[] {
    if (!Array.isArray(input)) return invalid(path + ' must be an array.');
    if (input.length && depth > 12) invalid('Scene nesting exceeds 12 levels.');
    if (input.length > 120 - count) invalid('Scene cannot contain more than 120 nodes.');
    return input.map((item: unknown, index): SceneNodeSpec => {
      if (++count > 120) invalid('Scene cannot contain more than 120 nodes.');
      const loc = path + '[' + index + ']';
      if (typeof item !== 'object' || item === null || Array.isArray(item)) {
        return invalid(loc + ' must be an object.');
      }
      const {id, name, kind, position, scale, children, rotation} = record(item);
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
        return invalid(loc + ': ID must use 1–64 letters, numbers, underscores or hyphens.');
      }
      if (ids.has(id)) invalid(loc + ': duplicate ID ' + id + '.');
      ids.add(id);
      if (typeof name !== 'string' || !name.trim() || name.length > 80) {
        return invalid(loc + ': name must contain 1–80 characters.');
      }
      if (kind !== 'cube' && kind !== 'sphere' && kind !== 'group') {
        return invalid(loc + ': kind must be cube, sphere or group.');
      }
      if (!Array.isArray(position) || position.length !== 3 || !bounded(position[0], 1e6) || !bounded(position[1], 1e6) || !bounded(position[2], 1e6)) {
        return invalid(loc + ': position must contain three numbers between -1000000 and 1000000.');
      }
      if (!bounded(scale, 1e4) || scale <= 0) {
        return invalid(loc + ': scale must be greater than zero and at most 10000.');
      }
      const result: SceneNodeSpec = {id, name, kind, position: [position[0], position[1], position[2]], scale};
      if (doc.version === 2 && rotation !== undefined) {
        if (!Array.isArray(rotation) || rotation.length !== 4 ||
            !bounded(rotation[0], 1) || !bounded(rotation[1], 1) ||
            !bounded(rotation[2], 1) || !bounded(rotation[3], 1)) {
          return invalid(loc + ': rotation must be a quaternion with four finite components.');
        }
        const length = Math.hypot(rotation[0], rotation[1], rotation[2], rotation[3]);
        if (Math.abs(length - 1) > 1e-6) {
          return invalid(loc + ': rotation quaternion must have unit length.');
        }
        // Keep the original values for stable save/load; normalize when rendering.
        result.rotation = [rotation[0], rotation[1], rotation[2], rotation[3]];
      }
      if (children !== undefined) {
        if (kind !== 'group') invalid(loc + ': only groups can have children.');
        result.children = nodes(children, depth + 1, loc + '.children');
      }
      return result;
    });
  }
  return {version: 2, nodes: nodes(doc.nodes, 1, 'nodes')};
}
