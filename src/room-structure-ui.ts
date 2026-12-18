import { isRoomWall, openingError, roomFloors, roomPaints, roomWalls, wallLength,
  type FloorFinish, type Room, type RoomOpening, type WallFinish } from './room-model';

const title=(name:string)=>name[0]!.toUpperCase()+name.slice(1);
function options(entries:Record<string,{name:string}>) {
  return Object.entries(entries).map(([id,entry])=>`<option value="${id}">${entry.name}</option>`).join('');
}
export const structureMarkup=`
  <dialog id="structure-dialog" class="custom-dialog structure-dialog" aria-labelledby="structure-title">
    <h2 id="structure-title">Walls &amp; openings</h2>
    <p class="fine">Walls follow the measured room perimeter. Offsets start at the left end of horizontal walls or the top end of vertical walls.</p>
    <form id="surface-form">
      <div class="room-fields structure-fields">
        <label>Wall height (cm)<input id="wall-height" type="number" min="210" max="360" required></label>
        <label>Wall paint<select id="wall-finish">${options(roomPaints)}</select></label>
        <label>Floor finish<select id="floor-finish">${options(roomFloors)}</select></label>
      </div>
      <button type="submit">Apply finishes</button>
    </form>
    <section class="structure-openings" aria-labelledby="openings-title">
      <h3 id="openings-title">Doors and windows</h3>
      <ul id="opening-list" class="opening-list"></ul>
      <form id="opening-form">
        <div class="room-fields structure-fields">
          <label>Kind<select id="opening-kind" aria-label="Kind"><option value="door">Door</option><option value="window">Window</option></select></label>
          <label>Wall<select id="opening-wall" aria-label="Wall">${roomWalls.map(wall=>`<option value="${wall}">${title(wall)}</option>`).join('')}</select></label>
          <label>Offset (cm)<input id="opening-offset" type="number" min="0" max="1200" value="0" required></label>
          <label>Opening width (cm)<input id="opening-width" type="number" min="35" max="300" value="85" required></label>
          <label id="hinge-field">Door hinge<select id="opening-hinge"><option value="start">Near start</option><option value="end">Near end</option></select></label>
        </div>
        <p id="opening-wall-note" class="fine"></p>
        <div class="room-actions">
          <button type="submit" class="emphasis" id="save-opening">Add opening</button>
          <button type="button" id="cancel-opening" hidden>Cancel edit</button>
        </div>
      </form>
    </section>
    <p id="structure-status" role="status" class="fine"></p>
    <div class="room-actions custom-actions"><button type="button" id="close-structure">Done</button></div>
  </dialog>`;

export function bindRoomStructure(root:HTMLElement, room:Room, changed:()=>void) {
  const field=<T extends HTMLElement>(name:string)=>root.querySelector<T>('#'+name)!;
  const input=(name:string)=>field<HTMLInputElement>(name);
  const choice=(name:string)=>field<HTMLSelectElement>(name);
  const dialog=field<HTMLDialogElement>('structure-dialog');
  const form=field<HTMLFormElement>('opening-form');
  const status=field('structure-status');
  const list=field<HTMLUListElement>('opening-list');
  let editing:string|null=null;

  function describeWall() {
    const wall=choice('opening-wall').value;
    if(isRoomWall(wall))field('opening-wall-note').textContent=title(wall)+' wall: '+wallLength(room,wall)+' cm inside length.';
    field('hinge-field').hidden=choice('opening-kind').value!=='door';
  }
  function clearEdit() {
    editing=null;
    form.reset();
    field('save-opening').textContent='Add opening';
    field('cancel-opening').hidden=true;
    describeWall();
  }
  function edit(entry:RoomOpening) {
    editing=entry.id;
    choice('opening-kind').value=entry.kind;
    choice('opening-wall').value=entry.wall;
    choice('opening-hinge').value=entry.hinge;
    input('opening-offset').value=String(entry.offset);
    input('opening-width').value=String(entry.width);
    field('save-opening').textContent='Update opening';
    field('cancel-opening').hidden=false;
    status.textContent='';
    describeWall();
    choice('opening-kind').focus();
  }
  function render() {
    list.replaceChildren(...(room.openings??[]).map(entry=>{
      const li=document.createElement('li');
      const label=title(entry.kind)+' · '+title(entry.wall)+' · '+entry.offset+' cm';
      const name=document.createElement('span');
      const editButton=document.createElement('button');
      const removeButton=document.createElement('button');
      name.textContent=label;
      editButton.type=removeButton.type='button';
      editButton.textContent='Edit'; removeButton.textContent='Remove';
      editButton.setAttribute('aria-label','Edit '+label);
      removeButton.setAttribute('aria-label','Remove '+label);
      editButton.addEventListener('click',()=>edit(entry));
      removeButton.addEventListener('click',()=>{
        room.openings=room.openings!.filter(o=>o.id!==entry.id);
        if(editing===entry.id)clearEdit();
        changed(); render();
        status.textContent=title(entry.kind)+' removed.';
        field<HTMLButtonElement>('save-opening').focus();
      });
      li.append(name,editButton,removeButton);
      return li;
    }));
    if(!list.firstChild) {
      const li=document.createElement('li');
      li.textContent='No doors or windows placed yet.';
      li.className='fine';
      list.append(li);
    }
  }
  field('open-structure').addEventListener('click',()=>{
    clearEdit(); render();
    input('wall-height').value=String(room.wallHeight??250);
    choice('wall-finish').value=room.wallFinish??'plaster';
    choice('floor-finish').value=room.floorFinish??'oak';
    status.textContent='';
    dialog.showModal();
    input('wall-height').focus();
  });
  field('close-structure').addEventListener('click',()=>dialog.close());
  field('cancel-opening').addEventListener('click',clearEdit);
  choice('opening-kind').addEventListener('change',describeWall);
  choice('opening-wall').addEventListener('change',describeWall);
  field('surface-form').addEventListener('submit',event=>{
    event.preventDefault();
    room.wallHeight=input('wall-height').valueAsNumber;
    room.wallFinish=choice('wall-finish').value as WallFinish;
    room.floorFinish=choice('floor-finish').value as FloorFinish;
    changed();
    status.textContent='Room finishes updated.';
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const openings=room.openings??[];
    if(!editing && openings.length>=12) {
      status.textContent='Remove an opening before adding another. A room can have up to 12.';
      return;
    }
    const wall=choice('opening-wall').value;
    if(!isRoomWall(wall))return;
    let n=1;
    while(openings.some(entry=>entry.id==='opening-'+n))n++;
    const entry:RoomOpening={id:editing??('opening-'+n),kind:choice('opening-kind').value==='window'?'window':'door',
      wall,offset:input('opening-offset').valueAsNumber,width:input('opening-width').valueAsNumber,
      hinge:choice('opening-hinge').value==='end'?'end':'start'};
    const error=openingError(room,openings,entry);
    if(error) { status.textContent=error; return; }
    room.openings=[...openings.filter(o=>o.id!==entry.id),entry];
    const updated=!!editing;
    clearEdit(); changed(); render();
    status.textContent=title(entry.kind)+(updated?' updated.':' added.');
  });
}
