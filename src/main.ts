import './style.css';
import { Box3, BoxHelper, Color, PerspectiveCamera, Raycaster, WebGLRenderer, type Mesh } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createScene, primitives } from './scene';
import { bindPicking, pickMesh } from './picking';

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing page element: ' + id);
  return node as T;
}

const viewport = byId<HTMLDivElement>('viewport');
const reset = byId<HTMLButtonElement>('reset');
const fallback = byId<HTMLParagraphElement>('fallback');
const objects = byId<HTMLUListElement>('objects');
const selectionStatus = byId<HTMLParagraphElement>('selection-message');
const form = byId<HTMLFormElement>('transform');
const formTitle = byId<HTMLHeadingElement>('transform-title');
const xInput = byId<HTMLInputElement>('position-x');
const yInput = byId<HTMLInputElement>('position-y');
const zInput = byId<HTMLInputElement>('position-z');
const scaleInput = byId<HTMLInputElement>('scale');
const buttons: HTMLButtonElement[] = [];

for (const primitive of primitives) {
  const row = document.createElement('li');
  const swatch = document.createElement('span');
  swatch.className = 'swatch ' + primitive.shape;
  swatch.style.background = '#' + primitive.color.toString(16).padStart(6, '0');
  swatch.setAttribute('aria-hidden', 'true');
  const button = document.createElement('button');
  button.type = 'button';
  button.disabled = true;
  button.setAttribute('aria-pressed', 'false');
  button.append(swatch, primitive.name);
  row.append(button);
  objects.append(row);
  buttons.push(button);
}

function showUnavailable(message: string) {
  viewport.dataset.state = 'unavailable';
  viewport.removeAttribute('role');
  viewport.removeAttribute('aria-label');
  fallback.textContent = message;
  fallback.hidden = false;
  fallback.setAttribute('role', 'status');
  reset.disabled = true;
  form.hidden = true;
  selectionStatus.hidden = true;
  for (const button of buttons) {
    button.disabled = true;
    button.setAttribute('aria-pressed', 'false');
  }
}

function start() {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch {
    showUnavailable('This browser could not start WebGL. Try enabling hardware acceleration or opening Scene Bench in another browser.');
    return;
  }

  const { scene, meshes } = createScene();
  scene.background = new Color(0x172538);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.prepend(renderer.domElement);

  const camera = new PerspectiveCamera(46, 1, 0.1, 60);
  camera.position.set(4.3, 3.2, 6.2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.45, 0);
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 14;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.update();
  controls.saveState();

  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (width < 1 || height < 1) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };

  let selected: Mesh | null = null;
  let outline: BoxHelper | null = null;
  const ray = new Raycaster();
  const select = (mesh: Mesh | null) => {
    if (outline) {
      scene.remove(outline);
      outline.dispose();
      outline = null;
    }
    selected = mesh;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(mesh !== null && meshes[i] === mesh)));
    form.hidden = !mesh;
    selectionStatus.textContent = mesh ? mesh.name + ' selected.' : 'Select a shape to edit it.';
    if (mesh) {
      outline = new BoxHelper(mesh, 0xf2d17a);
      scene.add(outline);
      formTitle.textContent = 'Edit ' + mesh.name.toLowerCase();
      xInput.value = String(mesh.position.x);
      yInput.value = String(mesh.position.y);
      zInput.value = String(mesh.position.z);
      scaleInput.value = String(mesh.scale.x);
    }
    render();
  };
  buttons.forEach((button, index) => {
    button.disabled = false;
    button.addEventListener('click', () => select(meshes[index] ?? null));
  });
  bindPicking(renderer.domElement, (x, y) => {
    if (viewport.dataset.state === 'ready') {
      scene.updateMatrixWorld(true);
      select(pickMesh(ray, camera, meshes, x, y, renderer.domElement.getBoundingClientRect()));
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!selected || viewport.dataset.state !== 'ready' || !form.reportValidity()) return;
    selected.position.set(xInput.valueAsNumber, yInput.valueAsNumber, zInput.valueAsNumber);
    selected.scale.setScalar(scaleInput.valueAsNumber);
    const ground = (event as SubmitEvent).submitter?.id === 'ground';
    if (ground) {
      // Meshes are direct scene children in this milestone: local Y is world Y.
      const minY = new Box3().setFromObject(selected).min.y;
      selected.position.y = Math.round((selected.position.y - minY) * 1e6) / 1e6;
      yInput.value = String(selected.position.y);
    }
    outline?.update();
    render();
    selectionStatus.textContent = ground ? selected.name + ' placed on the grid.' : selected.name + ' updated.';
  });
  controls.addEventListener('change', render);
  reset.addEventListener('click', () => {
    controls.reset();
    render();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();
  viewport.dataset.state = 'ready';
  reset.disabled = false;

  renderer.domElement.addEventListener('webglcontextlost', () => {
    controls.dispose();
    observer.disconnect();
    renderer.domElement.remove();
    showUnavailable('The 3D graphics connection was interrupted. Refresh the page to reopen the scene.');
  }, { once: true });
}

start();
