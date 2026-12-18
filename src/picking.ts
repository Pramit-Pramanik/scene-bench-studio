import { Raycaster, Vector2, type Camera, type Mesh } from 'three';

export function pickMesh(ray: Raycaster, camera: Camera, meshes: Mesh[], x: number, y: number, bounds: DOMRect) {
  if (!bounds.width || !bounds.height) return null;
  const u = (x - bounds.left) / bounds.width;
  const v = (y - bounds.top) / bounds.height;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  ray.setFromCamera(new Vector2(2 * u - 1, 1 - 2 * v), camera);
  const hit = ray.intersectObjects(meshes, false)[0];
  return hit ? hit.object as Mesh : null;
}

export function bindPicking(canvas: HTMLCanvasElement, pick: (x: number, y: number) => void) {
  let down: { id: number; x: number; y: number; moved: boolean } | null = null;
  const active = new Set<number>();
  const clear = (event: PointerEvent) => {
    active.delete(event.pointerId);
    if (down?.id === event.pointerId) down = null;
  };
  const moved = (e: PointerEvent, p: {x: number; y: number}) =>
    Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) { down = null; return; }
    active.add(e.pointerId);
    down = e.isPrimary && active.size === 1 ? {id: e.pointerId, x: e.clientX, y: e.clientY, moved: false} : null;
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (down?.id === e.pointerId && moved(e, down)) down.moved = true;
  }, true);
  canvas.addEventListener('pointerup', e => {
    const press = down;
    clear(e);
    if (press?.id !== e.pointerId || press.moved || moved(e, press)) return;
    const b = canvas.getBoundingClientRect();
    if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) pick(e.clientX, e.clientY);
  }, true);
  canvas.addEventListener('pointercancel', clear);
  canvas.addEventListener('lostpointercapture', clear);
  canvas.addEventListener('pointerleave', e => {
    if (!canvas.hasPointerCapture(e.pointerId)) clear(e);
  });
  window.addEventListener('blur', () => { active.clear(); down = null; });
}
