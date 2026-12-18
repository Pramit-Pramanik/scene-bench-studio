import {
  BoxGeometry, GridHelper, Group, HemisphereLight, DirectionalLight,
  Mesh, MeshStandardMaterial, Scene, SphereGeometry, type Object3D
} from 'three';
import type { SceneDocument, SceneNodeSpec } from './scene-format';

export const shapeColors = { cube: 0x7aa8ed, sphere: 0xf1a666, group: 0xb69ed9 };
export function createScene() {
  const scene = new Scene();
  const root = new Group();
  const geometry = { cube: new BoxGeometry(1.3, 1.3, 1.3), sphere: new SphereGeometry(.72, 32, 24) };
  const material = {
    cube: new MeshStandardMaterial({ color: shapeColors.cube, roughness: .65 }),
    sphere: new MeshStandardMaterial({ color: shapeColors.sphere, roughness: .65 }),
  };
  scene.add(root, new GridHelper(14, 14, 0x4b5c70, 0x2d3d4f), new HemisphereLight(0xeef4ff, 0x8395a0, 2));
  const key = new DirectionalLight(0xffeee0, 2.3);
  key.position.set(-3, 7, 4);
  scene.add(key);
  const byId = new Map<string, Object3D>();
  const meshes: Mesh[] = [];

  function apply(doc: SceneDocument) {
    root.clear();
    byId.clear();
    meshes.length = 0;
    const make = (spec: SceneNodeSpec): Object3D => {
      const { kind } = spec;
      let obj: Object3D;
      if (kind === 'group') {
        obj = new Group();
        for (const child of spec.children ?? []) obj.add(make(child));
      } else {
        const mesh = new Mesh(geometry[kind], material[kind]);
        meshes.push(mesh);
        obj = mesh;
      }
      obj.name = spec.name;
      obj.userData.sceneId = spec.id;
      obj.position.set(...spec.position);
      obj.scale.setScalar(spec.scale);
      if (spec.rotation) obj.quaternion.set(...spec.rotation).normalize();
      byId.set(spec.id, obj);
      return obj;
    };
    for (const node of doc.nodes) root.add(make(node));
    scene.updateMatrixWorld(true);
  }
  return { scene, apply, byId, meshes };
}
