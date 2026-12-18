import * as THREE from 'three';
import { Easing, Tween } from '@tweenjs/tween.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Room } from './room-model';
import { footprint, roomFloors, snapOffset } from './room-model';
import { makeFurniture } from './room-furniture';
import { makeRoomStructure } from './room-structure-3d';

type RoomView = 'isometric' | 'top' | 'front' | 'focus';

const metres = (centimetres: number) => centimetres / 100;

export function createRoomPreview(host: HTMLDivElement, actions:{select(id:string):void;move(id:string,x:number,z:number):void}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0xe8d8c4);
  let darkTheme=false;
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Perspective room preview. Furniture and dimensions can be edited in the room planner controls.');
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  host.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.03, 180);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.minDistance = 0.25;
  controls.maxDistance = 90;
  controls.maxPolarAngle = Math.PI / 2 - 0.015;
  controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;

  const light = new THREE.DirectionalLight(0xffedda, 2.5);
  light.position.set(-3, 7, 4);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = .1;
  light.shadow.camera.far = 65;
  light.shadow.normalBias = .018;
  scene.add(new THREE.HemisphereLight(0xe5efff, 0x8a7380, 1.55), light, light.target);

  const floor = new THREE.Group();
  const furniture = new THREE.Group();
  const walls = new THREE.Group();
  scene.add(floor, walls, furniture);
  let structure:ReturnType<typeof makeRoomStructure>|null=null;
  let architectureKey='';
  let floorKey='';
  let currentBounds: string | null = null;
  let currentRoom: Room | null = null;
  let currentSelection: string | null = null;
  let activeTween: Tween<{ progress: number }> | null = null;
  let frame: number | null = null;
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const pieces = new Map<string,{body:THREE.Group;appearance:string;outline?:THREE.BoxHelper;outlineColor?:number}>();
  const canvas = renderer.domElement;
  let moving: {pointer:number;id:string;x:number;y:number;anchor:THREE.Vector3;start:THREE.Vector3;active:boolean} | null = null;

  function render() {
    if (currentBounds) {
      structure?.showFrom(camera);
      renderer.render(scene, camera);
    }
  }

  function clear(group: THREE.Group) {
    const used = new Set<THREE.Material>();
    group.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => used.add(material));
      }
    });
    for (const material of used) material.dispose();
    group.clear();
  }

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep a usable horizontal field of view on narrow screens without resetting orbit.
    camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    render();
  }

  function cancelTransition() {
    activeTween?.stop();
    activeTween = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function cameraStart() {
    cancelTransition();
    host.dataset.cameraView = 'custom';
  }

  function placeCamera(view: RoomView, animate: boolean) {
    if (!currentRoom) return;
    const room = currentRoom;
    const item = view === 'focus' ? room.items.find(entry => entry.id === currentSelection) : undefined;
    const size = item ? footprint(item) : room;
    const width = metres(size.width);
    const depth = metres(size.depth);
    const height = item ? metres(item.height) : Math.max(view==='top'?0.9:metres(room.wallHeight??250), ...room.items.map(entry => metres(entry.height)));
    const centre = item
      ? new THREE.Vector3(metres(item.x) + width / 2, height / 2, metres(item.z) + depth / 2)
      : new THREE.Vector3(width / 2, view === 'isometric' ? height * 0.32 : height / 2, depth / 2);
    const directions = {
      isometric: new THREE.Vector3(0.83, 0.72, 1),
      top: new THREE.Vector3(0, 1, 0.025),
      front: new THREE.Vector3(0, 0.10, 1),
      focus: new THREE.Vector3(0.9, 0.65, 1),
    };
    const radius = Math.hypot(width, depth, height) / 2;
    const distance = Math.max(1.6, radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (item ? 1.24 : 1.12));
    const direction = directions[view].normalize();
    const position = centre.clone().addScaledVector(direction, distance);
    cancelTransition();
    host.dataset.cameraView = view;
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      camera.position.copy(position);
      controls.target.copy(centre);
      controls.update();
      render();
      return;
    }

    const fromTarget = controls.target.clone();
    const fromOffset = camera.position.clone().sub(fromTarget);
    const fromRotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), fromOffset.clone().normalize());
    const toRotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    const rotation = new THREE.Quaternion();
    const offset = new THREE.Vector3();
    const fromDistance = fromOffset.length();
    const state = { progress: 0 };
    const move = new Tween(state).to({ progress: 1 }, 550).easing(Easing.Quadratic.InOut)
      .onUpdate(({ progress }) => {
        controls.target.lerpVectors(fromTarget, centre, progress);
        rotation.slerpQuaternions(fromRotation, toRotation, progress);
        offset.set(0, 0, 1).applyQuaternion(rotation).multiplyScalar(THREE.MathUtils.lerp(fromDistance, distance, progress));
        camera.position.copy(controls.target).add(offset);
        controls.update();
        render();
      });
    activeTween = move;
    move.start(performance.now());
    function tick(now: number) {
      if (activeTween !== move) return;
      if (move.update(now)) frame = requestAnimationFrame(tick);
      else {
        activeTween = null;
        frame = null;
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function drawFloor(width: number, depth: number, finish: keyof typeof roomFloors) {
    clear(floor);
    const geometry = new THREE.BoxGeometry(width, 0.045, depth);
    const palette=roomFloors[finish];
    const base = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: darkTheme ? palette.dark : palette.light, roughness: 0.94 }));
    base.position.set(width / 2, -0.0225, depth / 2);
    base.receiveShadow = true;
    const extent = Math.hypot(width, depth);
    light.position.set(width/2 - extent*.85, extent*1.35, depth/2 + extent*.55);
    light.target.position.set(width/2,0,depth/2);
    const camera = light.shadow.camera;
    camera.left = camera.bottom = -extent;
    camera.right = camera.top = extent;
    camera.updateProjectionMatrix();
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0x997861 }));
    base.add(edge);
    floor.add(base);
    const seams:number[]=[];
    const step=finish==='tile'?.4:finish==='slate'?.6:.19;
    for(let x=step;x<width-.01;x+=step)seams.push(x,.001,0,x,.001,depth);
    if(finish!=='oak')for(let z=step;z<depth-.01;z+=step)seams.push(0,.001,z,width,.001,z);
    const guides=new THREE.BufferGeometry();
    guides.setAttribute('position',new THREE.Float32BufferAttribute(seams,3));
    floor.add(new THREE.LineSegments(guides,new THREE.LineBasicMaterial({color:0x543d2f,transparent:true,opacity:.17})));
  }

  function update(room: Room, selected: string | null, issueIds: ReadonlySet<string>) {
    if (moving) finish(undefined,false);
    currentRoom = room;
    currentSelection = selected;
    const bounds = room.width + 'x' + room.depth;
    const width = metres(room.width);
    const depth = metres(room.depth);
    const boundsChanged = bounds !== currentBounds;
    const surface=room.floorFinish??'oak';
    const newFloorKey=bounds+surface;
    if (floorKey!==newFloorKey) {
      floorKey=newFloorKey;
      drawFloor(width,depth,surface);
    }
    const newArchitecture=JSON.stringify([bounds,room.wallHeight,room.wallFinish,room.openings]);
    if(architectureKey!==newArchitecture) {
      architectureKey=newArchitecture;
      clear(walls);
      structure=makeRoomStructure(room);
      walls.add(structure.group);
    }

    const keep=new Set(room.items.map(item=>item.id));
    function removePiece(id:string) {
      const old=pieces.get(id);
      if(!old)return;
      clear(old.body);
      old.body.removeFromParent();
      old.outline?.dispose();
      old.outline?.removeFromParent();
      pieces.delete(id);
    }
    for(const id of pieces.keys())if(!keep.has(id))removePiece(id);
    for (const item of room.items) {
      const appearance=JSON.stringify([item.kind,item.finish,item.width,item.depth,item.height]);
      let piece=pieces.get(item.id);
      if(!piece||piece.appearance!==appearance) {
        removePiece(item.id);
        const body=makeFurniture(item);
        body.traverse(part=>{
          if(part instanceof THREE.Mesh){part.castShadow=true;part.receiveShadow=true;}
        });
        furniture.add(body);
        piece={body,appearance};
        pieces.set(item.id,piece);
      }
      const size=footprint(item);
      const x=metres(item.x+size.width/2), z=metres(item.z+size.depth/2);
      const rotation=-item.turns*Math.PI/2;
      const moved=piece.body.position.x!==x||piece.body.position.z!==z||piece.body.rotation.y!==rotation;
      piece.body.position.set(x,0,z);
      piece.body.rotation.y=rotation;
      const color=issueIds.has(item.id)?0xe44b46:selected===item.id?0xffce75:undefined;
      if(color!==piece.outlineColor) {
        piece.outline?.dispose();
        piece.outline?.removeFromParent();
        piece.outline=color===undefined?undefined:new THREE.BoxHelper(piece.body,color);
        piece.outlineColor=color;
        if(piece.outline)furniture.add(piece.outline);
      } else if(moved)piece.outline?.update();
    }

    currentBounds = bounds;
    if (boundsChanged) placeCamera('isometric', false);
    render();
  }

  function aim(event:PointerEvent) {
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(2*(event.clientX-box.left)/box.width-1,1-2*(event.clientY-box.top)/box.height),camera);
    return ray.ray.intersectPlane(ground,new THREE.Vector3());
  }
  function start(event:PointerEvent) {
    if (event.button!==0 || !event.isPrimary || moving) return;
    const anchor=aim(event);
    if (!anchor) return;
    const hit=ray.intersectObjects(Array.from(pieces.values(),part=>part.body),true)[0];
    if (!hit) return;
    let object=hit.object;
    while (object.parent && object.parent!==furniture) object=object.parent;
    const entry=Array.from(pieces.entries()).find(([,p])=>p.body===object);
    if (!entry) return;
    event.stopImmediatePropagation();
    cancelTransition();
    canvas.setPointerCapture(event.pointerId);
    moving={pointer:event.pointerId,id:entry[0],x:event.clientX,y:event.clientY,anchor,start:entry[1].body.position.clone(),active:false};
  }
  function move(event:PointerEvent) {
    const drag=moving, piece=drag&&pieces.get(drag.id), item=drag&&currentRoom?.items.find(it=>it.id===drag.id);
    if (!drag || event.pointerId!==drag.pointer || !piece || !item) return;
    if (!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5) return;
    const landing=aim(event);
    if (!landing) return;
    drag.active=true;
    const x=snapOffset(item.x+(landing.x-drag.anchor.x)*100);
    const z=snapOffset(item.z+(landing.z-drag.anchor.z)*100);
    piece.body.position.copy(drag.start).add(new THREE.Vector3(metres(x-item.x),0,metres(z-item.z)));
    piece.outline?.update();
    render();
  }
  function finish(event:PointerEvent|undefined,commit:boolean) {
    const drag=moving;
    if (!drag || (event && event.pointerId!==drag.pointer)) return;
    const piece=pieces.get(drag.id), item=currentRoom?.items.find(it=>it.id===drag.id);
    moving=null;
    if (canvas.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer);
    if (!piece || !item) return;
    if (commit && drag.active) {
      actions.move(item.id,Math.round(item.x+(piece.body.position.x-drag.start.x)*100),
        Math.round(item.z+(piece.body.position.z-drag.start.z)*100));
    } else if (commit) actions.select(item.id);
    else {
      piece.body.position.copy(drag.start);
      piece.outline?.update();
      render();
    }
  }
  const up=(event:PointerEvent)=>{
    const box=canvas.getBoundingClientRect();
    finish(event,event.clientX>=box.left && event.clientX<=box.right && event.clientY>=box.top && event.clientY<=box.bottom);
  };
  const cancel=(event:PointerEvent)=>finish(event,false);
  canvas.addEventListener('pointerdown',start,true);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('lostpointercapture',cancel);

  controls.addEventListener('change', render);
  controls.addEventListener('start', cameraStart);
  resize();

  return {
    update,
    resize,
    setTheme(dark:boolean) {
      darkTheme=dark;
      renderer.setClearColor(dark ? 0x332722 : 0xe8d8c4);
      const base=floor.children[0];
      if(base instanceof THREE.Mesh && base.material instanceof THREE.MeshStandardMaterial)
        base.material.color.set(roomFloors[currentRoom?.floorFinish??'oak'][dark?'dark':'light']);
      render();
    },
    setView(view: RoomView) { placeCamera(view, true); },
    dispose() {
      cancelTransition();
      controls.removeEventListener('start', cameraStart);
      controls.removeEventListener('change', render);
      finish(undefined,false);
      canvas.removeEventListener('pointerdown',start,true);
      canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',cancel);
      canvas.removeEventListener('lostpointercapture',cancel);
      controls.dispose();
      clear(floor);
      clear(walls);
      clear(furniture);
      pieces.clear();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
