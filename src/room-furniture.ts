import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roomFinishes, roomKind, type RoomItem } from './room-model';

// Origin: centred footprint, floor at y=0. The caller handles placement and rotation.
export function makeFurniture(item: RoomItem): Group {
  const group = new Group();
  const w = item.width / 100;
  const d = item.depth / 100;
  const h = item.height / 100;
  const matte = (color: number | string) => new MeshStandardMaterial({ color, roughness: 0.8 });
  const color = item.finish ? roomFinishes[item.finish] : undefined;
  const material = {
    oak: matte(color ?? 0x9d6a43), walnut: matte(0x674632), edge: matte(0x805536),
    metal: new MeshStandardMaterial({ color: 0x423f3b, metalness: 0.38, roughness: 0.55 }),
    sheet: matte(0xf3ede2), pillow: matte(0xfff5e4), duvet: matte(color ?? 0x557b78), seam: matte(0x6f9690),
    chair: matte(color ?? 0x737d91), chairEdge: matte(0x555e72),
  };
  const used = new Set<MeshStandardMaterial>();
  function part(
    width: number, height: number, depth: number,
    x: number, y: number, z: number,
    finish: MeshStandardMaterial, round = 0,
  ) {
    const radius = Math.min(round, width * 0.3, height * 0.3, depth * 0.3);
    const geometry = radius > 0
      ? new RoundedBoxGeometry(width, height, depth, 2, radius)
      : new BoxGeometry(width, height, depth);
    const mesh = new Mesh(geometry, finish);
    mesh.position.set(x, y, z);
    group.add(mesh);
    used.add(finish);
  }

  const kind=roomKind(item);
  if (kind==='bed') {
    const board = d * 0.075;
    const usableDepth = d - board;
    const centre = board / 2;
    part(w, h, board, 0, h / 2, (board - d) / 2, material.walnut, 0.032);
    part(w * 0.84, h * 0.42, board * 0.16, 0, h * 0.64, -d / 2 + board * 0.94, material.oak, 0.014);
    part(w, h * 0.27, usableDepth, 0, h * 0.205, centre, material.walnut, 0.03);
    // Four feet sit inside the full frame silhouette.
    for (const x of [-w * 0.4, w * 0.4]) {
      for (const z of [-d * 0.33, d * 0.39]) {
        part(w * 0.08, h * 0.12, d * 0.045, x, h * 0.06, z, material.edge, 0.007);
      }
    }
    part(w * 0.96, h * 0.31, usableDepth * 0.96, 0, h * 0.495, centre, material.sheet, 0.042);
    // Pillow pair, with a folded top edge and stitched channels on the duvet.
    for (const x of [-w * 0.23, w * 0.23]) {
      part(w * 0.38, h * 0.16, usableDepth * 0.18, x, h * 0.72, centre - usableDepth * 0.34, material.pillow, 0.048);
    }
    const blanketCentre = centre + usableDepth * 0.126;
    part(w * 0.972, h * 0.105, usableDepth * 0.72, 0, h * 0.68, blanketCentre, material.duvet, 0.032);
    part(w * 0.966, h * 0.045, usableDepth * 0.075, 0, h * 0.737, blanketCentre - usableDepth * 0.29, material.seam, 0.012);
    for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) {
      part(w * 0.003, h * 0.002, usableDepth * 0.56, w * x, h * 0.733, blanketCentre + usableDepth * 0.017, material.seam);
    }
  } else if (kind==='desk') {
    const top = Math.min(h * 0.12, 0.055);
    const post = Math.min(w, d, h) * 0.085;
    part(w, top, d, 0, h - top / 2, 0, material.oak, 0.013);
    part(w * 0.94, top * 0.39, d * 0.94, 0, h - top * 1.18, 0, material.edge, 0.007);
    for (const x of [-w * 0.418, w * 0.418]) {
      for (const z of [-d * 0.36, d * 0.36]) {
        part(post, h - top, post, x, (h - top) / 2, z, material.metal, 0.007);
      }
    }
    part(w * 0.84, h * 0.085, post, 0, h * 0.81, -d * 0.36, material.metal, 0.005);
    part(w * 0.31, h * 0.185, d * 0.48, w * 0.213, h * 0.755, d * 0.16, material.walnut, 0.009);
    part(w * 0.305, h * 0.154, d * 0.032, w * 0.213, h * 0.757, d * 0.398, material.oak, 0.009);
    part(w * 0.11, h * 0.018, d * 0.044, w * 0.213, h * 0.773, d * 0.428, material.metal, 0.006);
    // Restrained edge bands read as wood without a texture or a noisy pattern.
    for (const line of [-0.22, -0.08, 0.19, 0.33]) {
      part(w * 0.89, Math.min(top * 0.04, 0.0008), d * 0.0025, 0, h - 0.0004, d * line, material.edge);
    }
  } else if (kind==='chair') {
    const post = Math.min(w, d, h) * 0.085;
    const seatY = h * 0.49;
    part(w, h * 0.065, d, 0, seatY, 0, material.chairEdge, 0.018);
    part(w * 0.9, h * 0.047, d * 0.91, 0, seatY + h * 0.033, d * 0.019, material.chair, 0.023);
    for (const x of [-w * 0.39, w * 0.39]) {
      for (const z of [-d * 0.39, d * 0.39]) {
        part(post, seatY, post, x, seatY / 2, z, material.metal, 0.005);
      }
      part(post, h * 0.46, post, x, h * 0.72, -d * 0.396, material.metal, 0.005);
    }
    part(w * 0.89, h * 0.29, d * 0.11, 0, h * 0.855, -d * 0.435, material.chairEdge, 0.024);
    part(w * 0.79, h * 0.23, d * 0.058, 0, h * 0.87, -d * 0.374, material.chair, 0.022);
  } else if (kind==='sofa') {
    const arm=w*.11, back=d*.21;
    part(w,h*.28,d,0,h*.25,0,material.chairEdge,.035);
    part(w,h*.67,back,0,h*.665,(back-d)/2,material.chair,.045);
    for (const side of [-1,1]) {
      part(arm,h*.46,d,side*(w-arm)/2,h*.53,0,material.chair,.038);
      part((w-2*arm)*.47,h*.17,d*.72,side*w*.197,h*.43,d*.11,material.chair,.045);
      for (const front of [-1,1]) part(w*.07,h*.13,d*.08,side*w*.39,h*.065,front*d*.36,material.walnut,.008);
    }
  } else if (kind==='cabinet') {
    const side=w*.064;
    for (const sign of [-1,1]) {
      part(side,h,d,sign*(w-side)/2,h/2,0,material.walnut,.01);
      part(w*.422,h*.87,d*.065,sign*w*.218,h*.50,d*.462,material.oak,.012);
      part(w*.022,h*.14,d*.035,sign*w*.057,h*.53,d*.4825,material.metal,.008);
    }
    part(w-2*side,h*.10,d,0,h*.05,0,material.walnut,.012);
    part(w-2*side,h*.085,d,0,h*.9575,0,material.oak,.013);
    part(w-2*side,h*.83,d*.09,0,h*.50,-d*.455,material.walnut,.006);
  } else {
    part(w, h, d, 0, h / 2, 0, material.oak, 0.027);
  }

  // Materials not retained by a mesh would otherwise escape the renderer's disposal pass.
  for (const finish of Object.values(material)) if (!used.has(finish)) finish.dispose();
  return group;
}
