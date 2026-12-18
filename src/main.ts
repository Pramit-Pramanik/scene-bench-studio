import './style.css';
import { Color, PerspectiveCamera, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createScene, primitives } from './scene';

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing page element: ' + id);
  return node as T;
}

const viewport = byId<HTMLDivElement>('viewport');
const reset = byId<HTMLButtonElement>('reset');
const fallback = byId<HTMLParagraphElement>('fallback');
const objects = byId<HTMLUListElement>('objects');

for (const primitive of primitives) {
  const row = document.createElement('li');
  const swatch = document.createElement('span');
  swatch.className = 'swatch ' + primitive.shape;
  swatch.style.background = '#' + primitive.color.toString(16).padStart(6, '0');
  swatch.setAttribute('aria-hidden', 'true');
  row.append(swatch, primitive.name);
  objects.append(row);
}

function showUnavailable(message: string) {
  viewport.dataset.state = 'unavailable';
  viewport.removeAttribute('role');
  viewport.removeAttribute('aria-label');
  fallback.textContent = message;
  fallback.hidden = false;
  fallback.setAttribute('role', 'status');
  reset.disabled = true;
}

function start() {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch {
    showUnavailable('This browser could not start WebGL. Try enabling hardware acceleration or opening Scene Bench in another browser.');
    return;
  }

  const scene = createScene();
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
