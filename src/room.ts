import './style.css';
import './room.css';
import type { createRoomPreview } from './room-3d';
import { footprint, initialRoom, isRoomFinish, isRoomKind, makeItem, openingError, parseRoom, roomFinishes, roomFloors, roomIssues, roomKind, snapOffset, type Room, type RoomItem, type RoomKind } from './room-model';

import { doorConflicts, measuredGaps } from './room-clearance';
import { drawRoomGaps, drawRoomShell } from './room-structure-2d';
import { bindRoomStructure, structureMarkup } from './room-structure-ui';

document.title = 'Room Planner | Scene Bench';
const root = document.createElement('main');
root.className = 'bench room';
const finishes = '<option value="">Original finish</option>' + Object.keys(roomFinishes).map(name=>'<option value="'+name+'">'+name[0]!.toUpperCase()+name.slice(1)+'</option>').join('');
root.innerHTML = `
  <header class="mast room-mast">
    <div class="room-brand">
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 11h22v18H9z M20 11v11h11 M9 24h11 M25 22v7"/></svg>
      <h1>Room planner<span aria-hidden="true">.</span></h1>
    </div>
    <div class="mast-actions">
      <button type="button" id="room-theme" class="room-theme" aria-label="Switch to dark theme"><span aria-hidden="true">☾</span> <span>Dark</span></button>
      <a class="workspace-link" href="?view=scene" aria-label="Open 3D modeller">Modeller <span aria-hidden="true">↗</span></a>
    </div>
  </header>
  <section class="room-layout" aria-label="Room planning workspace">
    <aside class="room-catalog" aria-labelledby="catalog-heading">
      <h2 id="catalog-heading">Furniture catalogue</h2>
      <p class="catalog-hint">Drag to the floor plan or tap to add.</p>
      <button id="open-custom" class="catalog-custom" type="button"><span aria-hidden="true">＋</span> Custom piece</button>
      <div id="add-furniture" class="catalog-items">
        <button data-kind="bed" type="button" aria-label="Add bed"><svg class="catalog-art" viewBox="0 0 120 76" aria-hidden="true"><path d="m25 32 39-17 39 19v20L62 70 25 52z" fill="#94604b"/><path d="m25 32 39-16 39 19-42 17z" fill="#efdbc2"/><path d="M25 52V25l15-9v21z" fill="#814b35"/><path d="m38 27 8-4 12 5-9 5zm16-7 8-4 12 6-9 5z" fill="#fff5df"/><path d="m49 41 41-17 13 11-42 17z" fill="#a96652"/></svg><span>Bed</span><small>140 × 200 cm</small></button>
<button data-kind="desk" type="button" aria-label="Add desk"><svg class="catalog-art" viewBox="0 0 120 76" aria-hidden="true"><path d="M22 29v31m34-27v35m39-48v32m-20-13v25" stroke="#694833" stroke-width="5" stroke-linecap="round"/><path d="m18 26 48-15 37 11-48 17z" fill="#c78359"/><path d="m18 26 37 13v5L18 31zm37 13 48-17v5L55 44z" fill="#905a42"/></svg><span>Desk</span><small>120 × 60 cm</small></button>
<button data-kind="chair" type="button" aria-label="Add chair"><svg class="catalog-art" viewBox="0 0 120 76" aria-hidden="true"><path d="m43 42-4 23m24-17 6 24m12-39 5 24m-25-18-2 24" stroke="#694833" stroke-width="4" stroke-linecap="round"/><path d="m49 17 28-9a4 4 0 0 1 5 4l1 23-31 10z" fill="#66734f"/><path d="m38 41 28-11 19 9-28 12z" fill="#a5a67b"/><path d="m38 41 19 10 28-12v6L57 56l-19-9z" fill="#78855e"/></svg><span>Chair</span><small>50 × 50 cm</small></button>
      </div>
    </aside>
    <section class="room-surface" aria-labelledby="plan-heading">
      <header class="room-bar">
        <h2 id="plan-heading">Room view</h2>
        <div class="room-modes" role="group" aria-label="Viewing mode">
          <button type="button" id="show-plan" aria-pressed="true">Floor plan</button>
          <button type="button" id="show-perspective" aria-pressed="false">3D perspective</button>
          <button type="button" id="place" aria-pressed="false">Place selected</button>
          <div class="rotation-control"><button id="rotate-piece" type="button" aria-label="Rotate 90°" title="Rotate the selected piece clockwise"><span class="rotate-label">Rotate</span><span class="rotate-icon" aria-hidden="true">↻</span> 90°</button><output id="piece-angle" aria-label="Current rotation"></output></div>
        </div>
      </header>
      <div id="room-plan" class="room-plan"></div>
      <div id="room-perspective" class="room-perspective" hidden></div>
      <div id="camera-views" class="camera-views" role="group" aria-label="3D camera views" hidden>
        <button type="button" data-camera="isometric">Isometric</button>
        <button type="button" data-camera="top">Overhead</button>
        <button type="button" data-camera="front">Front</button>
        <button type="button" data-camera="focus">Focus selected</button>
      </div>
      <p class="room-caption" id="view-caption">Drag furniture on the plan or drag a new piece from the catalogue. Placement snaps to 5 cm.</p>
      <div class="fit-panel">
        <div class="fit-head"><p id="fit-status" role="status"></p>
          <button type="button" id="show-gaps" aria-pressed="false">Check gaps</button>
        </div>
        <ul id="fit-details"></ul>
        <div id="gap-controls" class="gap-controls" hidden>
          <label for="gap-target">Target gap (cm)</label>
          <input id="gap-target" type="number" min="40" max="150" step="1" value="75">
          <p id="gap-summary" class="fine" role="status"></p>
        </div>
        <p class="fine">Planning estimates only. These checks do not certify accessibility or clear routes.</p>
      </div>
    </section>
    <section class="room-panel" aria-label="Room and furniture inspector">
      <form id="dimensions">
        <h2>Room measurements</h2>
        <output id="floor-area" class="floor-area" aria-label="Interior floor area"></output>
        <div class="room-fields">
          <label>Room width (cm)<input id="room-width" type="number" min="100" max="1200" step="1" required></label>
          <label>Room depth (cm)<input id="room-depth" type="number" min="100" max="1200" step="1" required></label>
        </div>
        <div class="room-actions"><button type="submit">Update room</button>
          <button type="button" id="open-structure">Walls &amp; openings</button></div>
        <p id="dimensions-status" class="fine" role="status"></p>
      </form>
      <section class="furniture-panel" aria-labelledby="furniture-heading">
        <h2 id="furniture-heading">In this room</h2>
        <ul id="furniture-list" class="furniture-list"></ul>
        <form id="item-detail" class="item-detail" hidden>
          <h3>Edit selected piece</h3>
          <label>Name<input id="piece-name" maxlength="40" required></label>
          <label>Finish<select id="piece-finish">${finishes}</select></label>
          <div class="room-fields">
            <label>Piece width (cm)<input id="piece-width" type="number" min="10" max="500" step="1" required></label>
            <label>Piece depth (cm)<input id="piece-depth" type="number" min="10" max="500" step="1" required></label>
            <label>Height (cm)<input id="piece-height" type="number" min="10" max="500" step="1" required></label>
            <label>Left offset (cm)<input id="piece-x" type="number" min="-2000" max="2000" step="1" required></label>
            <label>Top offset (cm)<input id="piece-z" type="number" min="-2000" max="2000" step="1" required></label>
          </div>
          <p class="fine">Offsets are measured from the top-left of the room. Rotation keeps that corner of the footprint fixed.</p>
          <div class="room-actions">
            <button class="emphasis" type="submit">Apply placement</button>
            <button id="remove-piece" type="button">Remove piece</button>
          </div>
        </form>
        <p id="room-storage" class="fine" role="status">Layout saved in this browser after each change.</p>
      </section>
    </section>
  </section>
  <dialog id="custom-dialog" class="custom-dialog" aria-labelledby="custom-heading">
    <form id="custom-form">
      <h2 id="custom-heading">Make a custom piece</h2>
      <p class="fine">Use your actual measurements. The same piece appears in the floor plan and 3D.</p>
      <label>Furniture name<input id="custom-name" maxlength="40" required autofocus placeholder="e.g. Reading sofa"></label>
      <div class="room-fields">
        <label>Shape<select id="custom-kind">
          <option value="sofa">Sofa</option><option value="cabinet">Cabinet</option>
          <option value="desk">Desk / table</option><option value="chair">Chair</option>
          <option value="bed">Bed</option><option value="block">Simple block</option>
        </select></label>
        <label>Finish<select id="custom-finish">${finishes}</select></label>
        <label>Width (cm)<input id="custom-width" type="number" min="10" max="500" step="1" value="150" required></label>
        <label>Depth (cm)<input id="custom-depth" type="number" min="10" max="500" step="1" value="80" required></label>
        <label>Height (cm)<input id="custom-height" type="number" min="10" max="500" step="1" value="80" required></label>
      </div>
      <p id="custom-feedback" class="fine" role="status"></p>
      <div class="room-actions custom-actions">
        <button type="button" id="cancel-custom">Cancel</button>
        <button class="emphasis" type="submit">Add to room</button>
      </div>
    </form>
  </dialog>
  ${structureMarkup}
`;
document.body.append(root);

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing room control ' + id);
  return node as T;
}
const placeButton = element<HTMLButtonElement>('place');
const drawing = element<HTMLDivElement>('room-plan');
const details = element<HTMLUListElement>('fit-details');
const fitStatus = element<HTMLParagraphElement>('fit-status');
const furnitureList = element<HTMLUListElement>('furniture-list');
const itemForm = element<HTMLFormElement>('item-detail');
const storage = element<HTMLParagraphElement>('room-storage');
const planButton = element<HTMLButtonElement>('show-plan');
const perspectiveButton = element<HTMLButtonElement>('show-perspective');
const perspectiveHost = element<HTMLDivElement>('room-perspective');
const cameraViews = element<HTMLDivElement>('camera-views');
const caption = element<HTMLParagraphElement>('view-caption');
const defaultCaption = caption.textContent;
type Preview = ReturnType<typeof createRoomPreview>;
let preview: Preview | null = null;
let showing3d = false;
let viewRequest = 0;
const themeKey='scene-bench-room-theme';
const themeButton=element<HTMLButtonElement>('room-theme');
let darkTheme=false;
function setTheme(dark:boolean) {
  darkTheme=dark;
  root.dataset.theme=dark?'dark':'light';
  themeButton.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');
  themeButton.children[0]!.textContent=dark?'☀':'☾';
  themeButton.children[1]!.textContent=dark?'Light':'Dark';
  preview?.setTheme(dark);
}
try { setTheme(localStorage.getItem(themeKey)==='dark'); }
catch { setTheme(false); }
themeButton.addEventListener('click',()=>{
  setTheme(!darkTheme);
  try {localStorage.setItem(themeKey,darkTheme?'dark':'light');}
  catch { /* The theme remains usable without storage. */ }
});
const input = (id: string) => element<HTMLInputElement>(id);
const choice = (id:string) => element<HTMLSelectElement>(id);
const customDialog = element<HTMLDialogElement>('custom-dialog');
const KEY = 'scene-bench-room-v1';
let savedRoomText:string|null=null;
let canWriteRoom=true;
const warnUnsavedRoom=(event:BeforeUnloadEvent)=>{event.preventDefault(); event.returnValue='';};
function readRoom(): Room {
  try {
    const raw = localStorage.getItem(KEY);
    savedRoomText=raw;
    if(raw!==null) {
      const restored=parseRoom(raw);
      if(restored)return restored;
      canWriteRoom=false;
      storage.textContent='Saved room could not be read. This sample is editable, but saving is disabled to protect the original.';
    }
  } catch {
    storage.textContent = 'Browser storage is unavailable. Edits will not survive a refresh.';
  }
  return structuredClone(initialRoom);
}
let room = readRoom();
let selected = room.items[0]?.id ?? null;
let placing = false;
let checkingGaps = false;
let gapTarget = 75;
const selectedItem = () => room.items.find(entry => entry.id === selected);

const ns = 'http://www.w3.org/2000/svg';
function svg<T extends keyof SVGElementTagNameMap>(tag: T, attrs: Record<string, string | number>) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function draw(bad: ReadonlySet<string>, blockedDoors:ReadonlySet<string>, gaps:ReturnType<typeof measuredGaps>) {
  const minX = Math.min(0, ...room.items.map(it => it.x)) - 14;
  const minZ = Math.min(0, ...room.items.map(it => it.z)) - 14;
  const maxX = Math.max(room.width, ...room.items.map(it => it.x + footprint(it).width)) + 14;
  const maxZ = Math.max(room.depth, ...room.items.map(it => it.z + footprint(it).depth)) + 14;
  const plan = svg('svg', { viewBox: [minX,minZ,maxX-minX,maxZ-minZ].join(' '),
    role: 'img', 'aria-label': 'Room footprint diagram in centimetres; details are in the furniture list.' });
  const spacing=room.floorFinish==='tile'?40:25;
  const grid = svg('pattern', { id:'room-grid', width:spacing, height:spacing, patternUnits:'userSpaceOnUse' });
  grid.append(svg('path',{ d:`M${spacing} 0H0V${spacing}`,fill:'none',stroke:'var(--plan-grid, #9fbdc7)',opacity:.40,'stroke-width':.75 }));
  const defs = svg('defs',{}); defs.append(grid); plan.append(defs);
  plan.append(svg('rect',{ x:0,y:0,width:room.width,height:room.depth,fill:'var(--floor-plan)' }));
  plan.append(svg('rect',{ x:0,y:0,width:room.width,height:room.depth,fill:'url(#room-grid)' }));
  const labelStyle={'text-anchor':'middle','font-size':8,'font-weight':700,fill:'var(--plan-label)'};
  const horizontal=svg('text',{x:room.width/2,y:-4,...labelStyle});
  const vertical=svg('text',{transform:`translate(-4 ${room.depth/2}) rotate(-90)`,...labelStyle});
  horizontal.textContent=room.width+' cm'; vertical.textContent=room.depth+' cm';
  plan.append(horizontal,vertical);
  drawRoomShell(plan,room,blockedDoors);
  const shapes={bed:'#e7be93',desk:'#cea284',chair:'#bfbd9d',sofa:'#dd9f89',cabinet:'#d4b59c',block:'#e6ce9f'};
  room.items.forEach(item => {
    const {width, depth} = footprint(item);
    const group = svg('g', { 'data-piece':item.id, class:item.id === selected ? 'plan-piece is-selected' : 'plan-piece' });
    const warning = bad.has(item.id);
    const finish = item.finish ? 'color-mix(in srgb, '+roomFinishes[item.finish]+' 60%, #fff0d6)' : shapes[roomKind(item)];
    group.append(svg('rect',{ x:item.x,y:item.z,width,height:depth,rx:Math.min(6,width/8,depth/8),
      fill:warning ? '#f1ad9e' : finish,
      stroke:warning ? '#963d34' : item.id === selected ? '#883b2c' : '#634b3b','stroke-width':item.id===selected ? 2.5 : 1.5,'vector-effect':'non-scaling-stroke' }));
    const front = [
      [item.x + width*.33, item.z + depth*.87, item.x + width*.67, item.z + depth*.87],
      [item.x + width*.13, item.z + depth*.33, item.x + width*.13, item.z + depth*.67],
      [item.x + width*.33, item.z + depth*.13, item.x + width*.67, item.z + depth*.13],
      [item.x + width*.87, item.z + depth*.33, item.x + width*.87, item.z + depth*.67],
    ][item.turns]!;
    group.append(svg('line',{x1:front[0]!, y1:front[1]!, x2:front[2]!, y2:front[3]!,
      stroke:'#634b3b', 'stroke-width':2, 'stroke-linecap':'round', 'vector-effect':'non-scaling-stroke'}));
    const t = svg('text',{ x:item.x+width/2, y:item.z+depth/2, 'text-anchor':'middle','dominant-baseline':'central',
      'font-size':Math.min(17, Math.max(7, Math.min(width / (item.name.length * .65),depth*.40))), fill:'#39271f','font-weight':600 });
    t.textContent = item.name;
    group.append(t); plan.append(group);
  });
  if (checkingGaps)drawRoomGaps(plan,gaps,gapTarget);
  plan.addEventListener('click', event => {
    if (placing) {
      const item = selectedItem();
      const matrix = plan.getScreenCTM();
      if (!item || !matrix) return;
      const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      item.x = snapOffset(point.x); item.z = snapOffset(point.y);
      syncOffsets(item);
      placing = false;
      save(); refresh();
    } else {
      const id = event.target instanceof Element ? event.target.closest('g[data-piece]')?.getAttribute('data-piece') : null;
      if (id) select(id);
    }
  });
  drawing.classList.toggle('placing',placing);
  drawing.replaceChildren(plan);
}

type PlanDrag = {
  pointer:number; startX:number; startY:number; plan:SVGSVGElement; inverse:DOMMatrix;
  item:RoomItem; addition:boolean; offsetX:number; offsetZ:number;
  visual:SVGElement; active:boolean;
};
let drag:PlanDrag | null = null;

function newFurniture(kind:RoomKind):RoomItem | null {
  if (room.items.length >= 24) {
    storage.textContent = 'The planner supports up to 24 pieces.';
    return null;
  }
  let n=1; while(room.items.some(item=>item.id===kind+'-'+n))n++;
  const item=makeItem(kind,kind+'-'+n);
  if(n>1)item.name+=' '+n;
  return item;
}

root.addEventListener('pointerdown', event=>{
  if (event.button!==0 || !event.isPrimary || drag || showing3d || !(event.target instanceof Element)) return;
  const group=event.target.closest<SVGGElement>('#room-plan [data-piece]');
  const kind=event.target.closest<HTMLButtonElement>('#add-furniture [data-kind]')?.dataset.kind;
  const plan=drawing.querySelector('svg');
  const matrix=plan?.getScreenCTM();
  if (!plan || !matrix || (group && placing)) return;
  const current=room.items.find(it=>it.id===group?.dataset.piece);
  const addition=kind==='bed'||kind==='desk'||kind==='chair' ? newFurniture(kind) : null;
  const item=current ?? addition;
  if (!item) return;
  const inverse=matrix.inverse();
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(inverse);
  const {width,depth}=footprint(item);
  drag={pointer:event.pointerId,startX:event.clientX,startY:event.clientY,plan,inverse,item,addition:!current,
    offsetX:current?point.x-item.x:width/2,offsetZ:current?point.y-item.z:depth/2,
    visual:group ?? svg('rect',{class:'plan-ghost',width,height:depth,rx:4,fill:'#d89b73',opacity:.8,
      stroke:'#883b2c','stroke-width':2,'vector-effect':'non-scaling-stroke','pointer-events':'none'}),active:false};
});
function dragPoint(event:PointerEvent, gesture:PlanDrag) {
  // Keep the same plan transform until release so an out-of-bounds piece cannot shift the canvas mid-drag.
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(gesture.inverse);
  const rect=gesture.plan.getBoundingClientRect();
  return { x:snapOffset(point.x-gesture.offsetX),z:snapOffset(point.y-gesture.offsetZ),
    inside:event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom &&
      (!gesture.addition || (point.x>=0&&point.y>=0&&point.x<=room.width&&point.y<=room.depth)) };
}
window.addEventListener('pointermove', event=>{
  const gesture=drag;
  if (!gesture || event.pointerId!==gesture.pointer) return;
  if (!gesture.active) {
    if (Math.hypot(event.clientX-gesture.startX,event.clientY-gesture.startY)<5) return;
    gesture.active=true;
    root.setPointerCapture(event.pointerId);
    root.classList.add('is-dragging');
    if (gesture.addition) gesture.plan.append(gesture.visual);
  }
  const {x,z,inside}=dragPoint(event,gesture);
  if (!inside && gesture.addition) gesture.visual.setAttribute('visibility','hidden');
  else gesture.visual.removeAttribute('visibility');
  gesture.visual.setAttribute('transform',gesture.addition ? `translate(${x} ${z})` : inside ? `translate(${x-gesture.item.x} ${z-gesture.item.z})` : '');
});
function clearDrag(gesture:PlanDrag) {
  drag=null;
  root.classList.remove('is-dragging');
  if (gesture.addition) gesture.visual.remove();
  else {
    gesture.visual.removeAttribute('visibility');
    gesture.visual.removeAttribute('transform');
  }
}
window.addEventListener('pointerup', event=>{
  if (!drag || drag.pointer!==event.pointerId) return;
  const gesture=drag;
  const {x,z,inside}=dragPoint(event,gesture);
  clearDrag(gesture);
  if (gesture.active && inside) {
    gesture.item.x=x; gesture.item.z=z;
    if(gesture.addition)room.items.push(gesture.item);
    save(); select(gesture.item.id); syncOffsets(gesture.item);
  }
});
window.addEventListener('resize',()=>{if(drag)clearDrag(drag);});
window.addEventListener('pointercancel',event=>{
  if(drag?.pointer===event.pointerId)clearDrag(drag);
});
root.addEventListener('lostpointercapture',event=>{
  if(event.target===root && drag?.pointer===event.pointerId)clearDrag(drag);
});
window.addEventListener('keydown',event=>{
  if(event.key==='Escape' && drag)clearDrag(drag);
});

function refresh(syncFields=false) {
  const item = selectedItem();
  const floor=roomFloors[room.floorFinish??'oak'];
  element('floor-area').textContent=(room.width*room.depth/10000).toFixed(2)+' m² interior floor area';
  root.style.setProperty('--floor-light',floor.plan);
  root.style.setProperty('--floor-dark',floor.night);
  const issues = roomIssues(room);
  const conflicts=doorConflicts(room);
  const blockedDoors=new Set(conflicts.map(conflict=>conflict.door.id));
  const bad = new Set([...issues.outside,...issues.overlaps.flat(),...conflicts.map(conflict=>conflict.item.id)]);
  const gaps=checkingGaps && item ? measuredGaps(room,item.id).sort((a,b)=>a.width-b.width) : [];
  const narrow=gaps.filter(gap=>gap.width<gapTarget);
  element('gap-summary').textContent = !item?'Select furniture to measure its nearest gaps.':
    !gaps.length?'No positive facing gap found for '+item.name+'.':
    narrow.length ? `${item.name}: ${narrow.map(gap=>gap.label+' '+gap.width+' cm').join(' · ')}. Below ${gapTarget} cm.` :
    `${item.name}: smallest measured gap ${gaps[0]!.width} cm.`;
  if(item && issues.overlaps.some(pair=>pair.includes(item.id)))
    element('gap-summary').textContent+=' Overlapping furniture may hide blocked sides.';
  element('gap-controls').hidden=!checkingGaps;
  element('show-gaps').setAttribute('aria-pressed',String(checkingGaps));
  const names = new Map(room.items.map(o=>[o.id,o.name]));
  const warnings = [...issues.outside.map(id=>names.get(id)+' extends outside the room.'),
    ...issues.overlaps.map(([a,b])=>names.get(a)+' overlaps '+names.get(b)+'.'),
    ...conflicts.map(({door,item})=>item.name+' blocks the '+door.wall+' door swing (at '+door.offset+' cm).')];
  fitStatus.textContent = warnings.length ? warnings.length + (warnings.length===1?' fit issue':' fit issues') :
    room.items.length ? 'All furniture footprints fit.' : 'Add furniture to check the layout.';
  fitStatus.classList.toggle('warning',warnings.length>0);
  details.replaceChildren(...warnings.slice(0,8).map(text=>{
    const row=document.createElement('li'); row.textContent=text; return row;
  }));
  if (warnings.length>8) {
    const extra=document.createElement('li'); extra.textContent='Plus '+(warnings.length-8)+' more issues.'; details.append(extra);
  }
  furnitureList.replaceChildren(...room.items.map(o=>{
    const li=document.createElement('li'), button=document.createElement('button');
    const dimensions=footprint(o);
    button.type='button'; button.textContent=o.name;
    button.setAttribute('aria-pressed',String(o.id===selected));
    button.addEventListener('click',()=>select(o.id,true));
    button.dataset.itemId=o.id;
    const size=document.createElement('small');
    size.textContent=dimensions.width+' × '+dimensions.depth+' cm';
    li.append(button,size); return li;
  }));
  itemForm.hidden=!item;
  element<HTMLButtonElement>('rotate-piece').disabled=!item;
  element('piece-angle').hidden=!item;
  if(item) {
    if(syncFields) {
      input('piece-name').value=item.name;
      choice('piece-finish').value=item.finish ?? '';
      for(const field of ['width','depth','height'] as const) input('piece-'+field).value=String(item[field]);
      syncOffsets(item);
    }
    element('piece-angle').textContent = (item.turns * 90) + '°';
  }
  placeButton.disabled=!item;
  placeButton.setAttribute('aria-pressed',String(placing));
  placeButton.textContent=placing?'Click floor to place':'Place selected';
  if(showing3d && preview) {
    preview.update(room,selected,bad);
    for(const button of cameraViews.querySelectorAll<HTMLButtonElement>('[data-camera="focus"]')) button.disabled=!item;
  } else draw(bad,blockedDoors,gaps);
}

function syncOffsets(item:RoomItem) {
  input('piece-x').value=String(item.x);
  input('piece-z').value=String(item.z);
}
function select(id:string, focus=false) {
  const changed=selected!==id;
  selected=id; placing=false; refresh(changed);
  if(focus) furnitureList.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
}

function save() {
  window.addEventListener('beforeunload',warnUnsavedRoom);
  if(!canWriteRoom)return;
  const next=JSON.stringify(room);
  function write() {
    try {
      if(localStorage.getItem(KEY)!==savedRoomText) {
        storage.textContent='A newer layout is saved in another tab. Your edits here were not saved. Copy any measurements you need before reloading.';
        return;
      }
      localStorage.setItem(KEY,next);
      savedRoomText=next;
      if(next===JSON.stringify(room))window.removeEventListener('beforeunload',warnUnsavedRoom);
      storage.textContent='Saved in this browser.';
    } catch {
      storage.textContent='Could not save in this browser. Keep this tab open to retain your edits.';
    }
  }
  if(navigator.locks) {
    void navigator.locks.request(KEY,write).catch(()=>{
      storage.textContent='Could not save in this browser. Keep this tab open to retain your edits.';
    });
  } else write();
}

input('room-width').value=String(room.width);
input('room-depth').value=String(room.depth);
element<HTMLFormElement>('dimensions').addEventListener('submit', event=>{
  event.preventDefault();
  const dimensions={width:input('room-width').valueAsNumber,depth:input('room-depth').valueAsNumber};
  const openings=room.openings??[];
  if(openings.some(entry=>openingError(dimensions,openings,entry))) {
    element('dimensions-status').textContent='Move or resize the openings before shortening their walls.';
    return;
  }
  element('dimensions-status').textContent='';
  Object.assign(room,dimensions);
  save(); refresh();
});
bindRoomStructure(root,room,()=>{save(); refresh();});
const showGaps=element<HTMLButtonElement>('show-gaps');
showGaps.addEventListener('click',()=>{checkingGaps=!checkingGaps;refresh();});
input('gap-target').addEventListener('input',()=>{
  if(input('gap-target').validity.valid && Number.isFinite(input('gap-target').valueAsNumber)) {
    gapTarget=input('gap-target').valueAsNumber;
    refresh();
  }
});
element<HTMLDivElement>('add-furniture').addEventListener('click',event=>{
  const kind=event.target instanceof Element ? event.target.closest('button')?.getAttribute('data-kind') : null;
  if(kind!=='bed'&&kind!=='desk'&&kind!=='chair')return;
  const added=newFurniture(kind);
  if(!added)return;
  room.items.push(added);
  save(); select(added.id);
});
element<HTMLButtonElement>('open-custom').addEventListener('click',()=>{
  element('custom-feedback').textContent='';
  customDialog.showModal();
});
element<HTMLButtonElement>('cancel-custom').addEventListener('click',()=>customDialog.close());
input('custom-name').addEventListener('input',()=>input('custom-name').setCustomValidity(''));
element<HTMLFormElement>('custom-form').addEventListener('submit',event=>{
  event.preventDefault();
  const name=input('custom-name').value.trim(), kind=choice('custom-kind').value, finish=choice('custom-finish').value;
  if(!name) {
    input('custom-name').setCustomValidity('Enter a name for this piece.');
    input('custom-name').reportValidity();
    return;
  }
  if(room.items.length>=24) {
    element('custom-feedback').textContent='The room is full. Remove a piece before adding another.';
    return;
  }
  if(!isRoomKind(kind))return;
  let n=1;
  while(room.items.some(it=>it.id==='custom-'+n))n++;
  const item:RoomItem={...makeItem(kind,'custom-'+n),name,kind,
    width:input('custom-width').valueAsNumber,depth:input('custom-depth').valueAsNumber,height:input('custom-height').valueAsNumber,
    x:0,z:0,...(isRoomFinish(finish)?{finish}:{})};
  // Try open spots alongside existing pieces. If none fit, add visibly and let the fit check explain why.
  const right=(it:RoomItem)=>it.x+footprint(it).width;
  const bottom=(it:RoomItem)=>it.z+footprint(it).depth;
  const boxes=room.items;
  const xs=[0,...boxes.map(right),room.width-item.width].filter(x=>x>=0&&x+item.width<=room.width);
  const zs=[0,...boxes.map(bottom),room.depth-item.depth].filter(z=>z>=0&&z+item.depth<=room.depth);
  const free=zs.flatMap(z=>xs.map(x=>({x,z}))).find(({x,z})=>
    !boxes.some(it=>x<right(it)&&x+item.width>it.x&&z<bottom(it)&&z+item.depth>it.z));
  if(free)Object.assign(item,free);
  room.items.push(item);
  save(); select(item.id);
  customDialog.close();
  input('custom-name').value='';
});
itemForm.addEventListener('submit',event=>{
  event.preventDefault();
  const item=selectedItem(), name=input('piece-name').value.trim();
  if(!item)return;
  if(!name){storage.textContent='Enter a name for the piece.';return;}
  item.name=name;
  const finish=choice('piece-finish').value;
  if(isRoomFinish(finish))item.finish=finish;
  else delete item.finish;
  for(const field of ['width','depth','height','x','z'] as const) item[field]=input('piece-'+field).valueAsNumber;
  save(); refresh(true);
});
element<HTMLButtonElement>('rotate-piece').addEventListener('click',()=>{
  const item = selectedItem();
  if (!item) return;
  item.turns = (item.turns + 1) % 4;
  save(); refresh();
});
element<HTMLButtonElement>('remove-piece').addEventListener('click',()=>{
  room.items=room.items.filter(o=>o.id!==selected);
  save();
  if(room.items[0])select(room.items[0].id,true);
  else{ selected=null; placing=false; refresh(); }
});
placeButton.addEventListener('click',()=>{placing=!placing;refresh();});
function setMode(is3d:boolean) {
  if(drag)clearDrag(drag);
  showing3d=is3d; placing=false;
  drawing.hidden=is3d;
  perspectiveHost.hidden=!is3d;
  cameraViews.hidden=!is3d;
  placeButton.hidden=is3d;
  showGaps.hidden=is3d;
  if(is3d)checkingGaps=false;
  planButton.setAttribute('aria-pressed',String(!is3d));
  perspectiveButton.setAttribute('aria-pressed',String(is3d));
  caption.textContent=is3d?'Drag furniture to move it. Drag empty space to orbit, or scroll to zoom.':defaultCaption;
  if(is3d)preview?.resize();
  refresh();
}
planButton.addEventListener('click',()=>{viewRequest++; setMode(false);});
perspectiveButton.addEventListener('click',async()=>{
  const request=++viewRequest;
  try {
    if(!preview) {
      const module = await import('./room-3d');
      if(request!==viewRequest)return;
      preview=module.createRoomPreview(perspectiveHost,{
        select:id=>select(id),
        move:(id,x,z)=>{
          const item=room.items.find(piece=>piece.id===id);
          if(!item)return;
          item.x=x; item.z=z;
          save(); select(id); syncOffsets(item);
        },
      });
      preview.setTheme(darkTheme);
      const activePreview=preview;
      const resizeObserver=new ResizeObserver(()=>activePreview.resize());
      resizeObserver.observe(perspectiveHost);
      const syncPreset=()=> {
        for(const b of cameraViews.querySelectorAll<HTMLButtonElement>('[data-camera]'))
          b.setAttribute('aria-pressed', String(b.dataset.camera===perspectiveHost.dataset.cameraView));
      };
      const presetObserver=new MutationObserver(syncPreset);
      presetObserver.observe(perspectiveHost,{attributes:true,attributeFilter:['data-camera-view']});
      perspectiveHost.querySelector('canvas')?.addEventListener('webglcontextlost',()=>{
        if(preview!==activePreview)return;
        viewRequest++;
        resizeObserver.disconnect();
        presetObserver.disconnect();
        preview=null;
        activePreview.dispose();
        setMode(false);
        caption.textContent='3D graphics were interrupted. The floor plan is still usable. Select 3D perspective to retry.';
      },{once:true});
    }
    setMode(true);
  } catch {
    if(request===viewRequest) {
      setMode(false);
      caption.textContent='3D needs WebGL. The floor plan and fit checks still work.';
    }
  }
});
cameraViews.addEventListener('click',event=>{
  const view=event.target instanceof Element ? event.target.closest('button')?.getAttribute('data-camera') : null;
  if(view==='isometric'||view==='top'||view==='front'||view==='focus')preview?.setView(view);
});
refresh(true);
