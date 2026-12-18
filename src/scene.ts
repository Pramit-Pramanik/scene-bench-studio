import {
  BoxGeometry, GridHelper, HemisphereLight, DirectionalLight,
  Mesh, MeshStandardMaterial, Scene, SphereGeometry, type BufferGeometry
} from 'three';

type Primitive = Readonly<{
  name: string;
  shape: 'cube' | 'sphere';
  color: number;
  location: readonly [number, number, number];
}>;

export const primitives = [
  { name: 'Cube', shape: 'cube', color: 0x7aa8ed, location: [-1.05, 0.65, 0] },
  { name: 'Sphere', shape: 'sphere', color: 0xf1a666, location: [1.05, 0.72, 0] },
] as const satisfies readonly Primitive[];

export function createScene() {
  const scene = new Scene();
  scene.add(new GridHelper(14, 14, 0x4b5c70, 0x2d3d4f));
  scene.add(new HemisphereLight(0xeef4ff, 0x8395a0, 2.0));
  const key = new DirectionalLight(0xffeee0, 2.3);
  key.position.set(-3, 7, 4);
  scene.add(key);

  const geometry: Record<Primitive['shape'], BufferGeometry> = {
    cube: new BoxGeometry(1.3, 1.3, 1.3),
    sphere: new SphereGeometry(0.72, 32, 24),
  };
  const meshes = primitives.map(item => {
    const material = new MeshStandardMaterial({ color: item.color, roughness: 0.65 });
    const mesh = new Mesh(geometry[item.shape], material);
    mesh.name = item.name;
    const [x, y, z] = item.location;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  });
  return { scene, meshes };
}
