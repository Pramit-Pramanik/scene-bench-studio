import './style.css';
import { Box3, BoxHelper, Color, PerspectiveCamera, Raycaster, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createScene, shapeColors } from './scene';
import { bindPicking, pickMesh } from './picking';
import { addShape, checkedScene, degreesFromRotation, groundNode, groupSiblings, initialScene, locate, rotationFromDegrees, ungroupNode, validateWorld } from './scene-model';
import { decodeScene, type SceneDocument, type SceneNodeSpec } from './scene-format';
import { createHistory } from './history';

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
const rotationInputs = (['rotation-x','rotation-y','rotation-z'] as const).map(id => byId<HTMLInputElement>(id));
const formatField = (n: number) => String(Number(n.toPrecision(12)));
const addCube = byId<HTMLButtonElement>('add-cube');
const addSphere = byId<HTMLButtonElement>('add-sphere');
const groupButton = byId<HTMLButtonElement>('group');
const ungroupButton = byId<HTMLButtonElement>('ungroup');
const openScene = byId<HTMLButtonElement>('open-scene');
const saveScene = byId<HTMLButtonElement>('save-scene');
const fileInput = byId<HTMLInputElement>('scene-file');
const fileFeedback = byId<HTMLParagraphElement>('file-feedback');
const undoButton = byId<HTMLButtonElement>('undo');
const redoButton = byId<HTMLButtonElement>('redo');
const historyFeedback = byId<HTMLParagraphElement>('history-feedback');

function showUnavailable(message: string) {
  viewport.dataset.state = 'unavailable';
  viewport.removeAttribute('role');
  viewport.removeAttribute('aria-label');
  fallback.textContent = message;
  fallback.hidden = false;
  fallback.setAttribute('role', 'status');
  form.hidden = true;
  selectionStatus.hidden = true;
  for (const b of [reset, addCube, addSphere, groupButton, ungroupButton, openScene, saveScene, undoButton, redoButton]) b.disabled = true;
  for (const input of objects.querySelectorAll('button, input')) input.setAttribute('disabled', '');
}

function start() {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch {
    showUnavailable('This browser could not start WebGL. Try enabling hardware acceleration or opening Scene Bench in another browser.');
    return;
  }

  const view = createScene();
  const { scene } = view;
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

  let documentState = structuredClone(initialScene);
  let savedDocument = documentState;
  const history = createHistory<{ doc: SceneDocument; id: string | null }>();
  let importSequence = 0;
  let selected: string | null = null;
  let outline: BoxHelper | null = null;
  const checked = new Set<string>();
  const treeButtons = new Map<string, HTMLButtonElement>();
  const ray = new Raycaster();
  const snapshot = () => ({ doc: documentState, id: selected });
  const sameScene = (a: SceneDocument, b: SceneDocument) => JSON.stringify(a) === JSON.stringify(b);
  const warnBeforeUnload = (event:BeforeUnloadEvent) => {event.preventDefault(); event.returnValue='';};
  const syncHistory = () => {
    undoButton.disabled = !history.canUndo;
    redoButton.disabled = !history.canRedo;
    const dirty=savedDocument !== documentState;
    historyFeedback.textContent = dirty ? 'Unsaved edits' : 'No unsaved edits';
    if(dirty)window.addEventListener('beforeunload',warnBeforeUnload);
    else window.removeEventListener('beforeunload',warnBeforeUnload);
  };

  const removeOutline = () => {
    if (outline) { scene.remove(outline); outline.dispose(); outline = null; }
  };
  const syncActions = () => {
    groupButton.disabled = checked.size < 2;
    ungroupButton.disabled = !selected || locate(documentState.nodes, selected)?.node.kind !== 'group';
  };
  const select = (id: string | null, note?: string) => {
    removeOutline();
    const node = id ? locate(documentState.nodes, id)?.node : undefined;
    selected = node?.id ?? null;
    for (const [key, button] of treeButtons) button.setAttribute('aria-pressed', String(key === selected));
    form.hidden = !node;
    selectionStatus.textContent = note ?? (node ? node.name + ' selected.' : 'Select a shape to edit it.');
    if (node) {
      const obj = view.byId.get(node.id);
      if (obj && !new Box3().setFromObject(obj).isEmpty()) {
        outline = new BoxHelper(obj, 0xf2d17a);
        scene.add(outline);
      }
      formTitle.textContent = 'Edit ' + node.name.toLowerCase();
      xInput.value = formatField(node.position[0]);
      yInput.value = formatField(node.position[1]);
      zInput.value = formatField(node.position[2]);
      scaleInput.value = formatField(node.scale);
      const degrees = degreesFromRotation(node);
      rotationInputs.forEach((input, i) => { input.value = formatField(degrees[i]!); });
    }
    syncActions();
    render();
  };

  const fillTree = (nodes: SceneNodeSpec[], list: HTMLUListElement) => {
    for (const node of nodes) {
      const li = document.createElement('li');
      const row = document.createElement('div');
      row.className = 'tree-row';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = checked.has(node.id);
      check.setAttribute('aria-label', 'Include ' + node.name + ' in group');
      check.addEventListener('change', () => {
        if (check.checked) checked.add(node.id); else checked.delete(node.id);
        syncActions();
      });
      const button = document.createElement('button');
      button.type = 'button';
      const mark = document.createElement('span');
      mark.className = 'swatch ' + node.kind;
      mark.style.background = '#' + shapeColors[node.kind].toString(16).padStart(6, '0');
      mark.setAttribute('aria-hidden', 'true');
      button.append(mark, node.name);
      button.addEventListener('click', () => select(node.id));
      treeButtons.set(node.id, button);
      row.append(check, button);
      li.append(row);
      if (node.children?.length) {
        const nested = document.createElement('ul');
        fillTree(node.children, nested);
        li.append(nested);
      }
      list.append(li);
    }
  };

  const replace = (doc: SceneDocument, id: string | null, note: string, topology: boolean) => {
    removeOutline();
    documentState = doc;
    view.apply(doc);
    if (topology) {
      checked.clear();
      treeButtons.clear();
      objects.replaceChildren();
      fillTree(doc.nodes, objects);
    }
    select(id, note);
    if (topology && id) treeButtons.get(id)?.focus();
  };
  const edit = (operation: (draft: SceneDocument) => { id: string | null; note: string }, topology = false) => {
    if (viewport.dataset.state !== 'ready') return;
    try {
      const draft = structuredClone(documentState);
      const outcome = operation(draft);
      const next = checkedScene(draft);
      if (!sameScene(next, documentState)) {
        history.record(snapshot());
        replace(next, outcome.id, outcome.note, topology);
        syncHistory();
      }
    } catch (error) {
      selectionStatus.textContent = error instanceof Error ? error.message : 'Could not edit the scene.';
    }
  };

  addCube.addEventListener('click', () => edit(d => ({ id: addShape(d, 'cube'), note: 'Cube added.' }), true));
  addSphere.addEventListener('click', () => edit(d => ({ id: addShape(d, 'sphere'), note: 'Sphere added.' }), true));
  groupButton.addEventListener('click', () => edit(d => ({ id: groupSiblings(d, checked), note: 'Nodes grouped without moving.' }), true));
  ungroupButton.addEventListener('click', () => {
    if (selected) edit(d => ({ id: ungroupNode(d, selected!), note: 'Group removed; children kept their world positions.' }), true);
  });
  bindPicking(renderer.domElement, (x, y) => {
    if (viewport.dataset.state !== 'ready') return;
    scene.updateMatrixWorld(true);
    const hit = pickMesh(ray, camera, view.meshes, x, y, renderer.domElement.getBoundingClientRect());
    select(hit?.userData.sceneId ?? null);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!selected || !form.reportValidity()) return;
    edit(draft => {
      const result = locate(draft.nodes, selected!);
      if (!result) throw new Error('Select a node first.');
      const { node, parent } = result;
      node.position = [xInput, yInput, zInput].map((input, i) =>
        input.value === formatField(node.position[i]!) ? node.position[i]! : input.valueAsNumber
      ) as SceneNodeSpec['position'];
      if (scaleInput.value !== formatField(node.scale)) node.scale = scaleInput.valueAsNumber;
      const previous = degreesFromRotation(node);
      if (rotationInputs.some((input, i) => input.value !== formatField(previous[i]!))) {
        node.rotation = rotationFromDegrees(rotationInputs.map(input => input.valueAsNumber) as SceneNodeSpec['position']);
      }
      const ground = event.submitter?.id === 'ground';
      if (ground) groundNode(node, parent);
      return { id: node.id, note: ground ? node.name + ' placed on the grid.' : node.name + ' updated.' };
    });
  });

  const reportFile = (message: string) => {
    fileFeedback.textContent = message;
    fileFeedback.hidden = false;
  };
  openScene.addEventListener('click', () => fileInput.click());
  saveScene.addEventListener('click', () => {
    if (viewport.dataset.state !== 'ready') return;
    const blob = new Blob([JSON.stringify(documentState, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'scene-bench.scene.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    savedDocument = documentState;
    syncHistory();
    reportFile('Scene download started.');
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.item(0);
    fileInput.value = '';
    if (!file || viewport.dataset.state !== 'ready') return;
    const ticket = ++importSequence;
    try {
      if (file.size > 262144) throw new Error('Scene JSON must be at most 256 KiB.');
      const candidate = validateWorld(decodeScene(await file.text()));
      if (ticket !== importSequence || viewport.dataset.state !== 'ready') return;
      if (savedDocument !== documentState && !window.confirm('Replace your unsaved scene changes?')) {
        reportFile('Open cancelled. Your current scene is unchanged.');
        return;
      }
      const same = sameScene(candidate, documentState);
      if (!same) history.record(snapshot());
      replace(same ? documentState : candidate, null, 'Select a shape to edit it.', true);
      controls.reset();
      render();
      savedDocument = documentState;
      syncHistory();
      reportFile('Scene opened: ' + file.name);
    } catch (error) {
      if (ticket === importSequence && viewport.dataset.state === 'ready') {
        reportFile(error instanceof Error ? error.message : 'Could not open this scene file.');
      }
    }
  });

  const navigateHistory = (direction: 'undo' | 'redo') => {
    if (viewport.dataset.state !== 'ready') return;
    const state = history[direction](snapshot());
    if (!state) return;
    replace(state.doc, state.id, direction === 'undo' ? 'Edit undone.' : 'Edit restored.', true);
    syncHistory();
  };
  undoButton.addEventListener('click', () => navigateHistory('undo'));
  redoButton.addEventListener('click', () => navigateHistory('redo'));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || (!event.ctrlKey && !event.metaKey) ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return;
    const key = event.key.toLowerCase();
    const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' && event.ctrlKey ? 'redo' : null;
    if (!direction || viewport.dataset.state !== 'ready' || (direction === 'undo' ? !history.canUndo : !history.canRedo)) return;
    event.preventDefault();
    navigateHistory(direction);
  });

  controls.addEventListener('change', render);
  reset.addEventListener('click', () => { controls.reset(); render(); });
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);

  viewport.dataset.state = 'ready';
  reset.disabled = addCube.disabled = addSphere.disabled = openScene.disabled = saveScene.disabled = false;
  replace(documentState, null, 'Select a shape to edit it.', true);
  syncHistory();
  resize();

  renderer.domElement.addEventListener('webglcontextlost', () => {
    controls.dispose();
    observer.disconnect();
    renderer.domElement.remove();
    showUnavailable('The 3D graphics connection was interrupted. Refresh the page to reopen the scene.');
  }, { once: true });
}

start();
