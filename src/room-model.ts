export interface RoomItem {id:string; name:string; width:number; depth:number; height:number; x:number; z:number; turns:number; kind?:RoomKind; finish?:RoomFinish}
export interface Room {
  width:number; depth:number; items:RoomItem[];
  openings?:RoomOpening[]; wallHeight?:number; floorFinish?:FloorFinish; wallFinish?:WallFinish;
}
export const roomWalls=['north','east','south','west'] as const;
export type RoomWall=typeof roomWalls[number];
export interface RoomOpening {
  id:string; kind:'door'|'window'; wall:RoomWall; offset:number; width:number; hinge:'start'|'end';
}
export const roomFloors={
  oak:{name:'Honey oak',light:0xb99d77,dark:0x756047,plan:'#f3d9b7',night:'#624b35'},
  tile:{name:'Warm limestone',light:0xd6c7ae,dark:0x8d7d67,plan:'#efe5d2',night:'#534b41'},
  slate:{name:'Slate',light:0x778084,dark:0x4b5158,plan:'#d5dcde',night:'#3e4851'},
} as const;
export type FloorFinish=keyof typeof roomFloors;
export const roomPaints={plaster:{name:'Ivory plaster',color:0xf0e1c8},clay:{name:'Clay',color:0xc78568},sage:{name:'Sage',color:0xa0a58a}} as const;
export type WallFinish=keyof typeof roomPaints;
export function isRoomWall(value:unknown):value is RoomWall {
  return typeof value==='string' && (roomWalls as readonly string[]).includes(value);
}
export function wallLength(room:Pick<Room,'width'|'depth'>,wall:RoomWall):number {
  return wall==='north'||wall==='south' ? room.width : room.depth;
}
export function wallPoint(room:Pick<Room,'width'|'depth'>,wall:RoomWall,along:number,inside=0):[number,number] {
  switch(wall) {
    case 'north': return [along,inside];
    case 'south': return [along,room.depth-inside];
    case 'west': return [inside,along];
    case 'east': return [room.width-inside,along];
  }
}
export function openingError(room:Pick<Room,'width'|'depth'>,openings:RoomOpening[],opening:RoomOpening):string|null {
  if(opening.offset<0 || opening.offset+opening.width>wallLength(room,opening.wall))
    return 'The opening extends beyond its wall. Reduce its offset or width.';
  if(openings.some(other=>other.id!==opening.id && other.wall===opening.wall &&
      other.offset<opening.offset+opening.width && opening.offset<other.offset+other.width))
    return 'This opening overlaps another door or window on that wall.';
  return null;
}
export const roomKinds = ['bed','desk','chair','sofa','cabinet','block'] as const;
export type RoomKind = typeof roomKinds[number];
export const roomFinishes = {linen:'#dbb995',clay:'#bd7155',olive:'#879468',walnut:'#87624c'} as const;
export type RoomFinish = keyof typeof roomFinishes;
export function isRoomKind(value:unknown):value is RoomKind {
  return typeof value==='string' && (roomKinds as readonly string[]).includes(value);
}
export function isRoomFinish(value:unknown):value is RoomFinish {
  return typeof value==='string' && Object.hasOwn(roomFinishes,value);
}
export function roomKind(item:RoomItem):RoomKind {
  const prefix=item.id.split('-')[0];
  return item.kind ?? (isRoomKind(prefix) ? prefix : 'block');
}

const presets = {
  bed: {name:'Bed', width:140, depth:200, height:60, x:15, z:25},
  desk: {name:'Desk', width:120, depth:60, height:75, x:200, z:20},
  chair: {name:'Chair', width:50, depth:50, height:90, x:228, z:105},
  sofa: {name:'Sofa', width:150, depth:80, height:80, x:0, z:0},
  cabinet: {name:'Cabinet', width:90, depth:45, height:110, x:0, z:0},
  block: {name:'Custom piece', width:80, depth:50, height:75, x:0, z:0},
};

export function makeItem(kind:RoomKind,id:string):RoomItem {
  return {...presets[kind], id, turns:0};
}
export const initialRoom:Room = {width:340, depth:290, items:[
  makeItem('bed','bed-1'), makeItem('desk','desk-1'), makeItem('chair','chair-1'),
]};
export function footprint(item:RoomItem):{width:number;depth:number} {
  return item.turns % 2 ? {width:item.depth,depth:item.width} : {width:item.width,depth:item.depth};
}
export function snapOffset(value:number):number {
  return Math.min(2000, Math.max(-2000, Math.round(value/5)*5));
}
export function roomIssues(room:Room):{outside:string[];overlaps:[string,string][]} {
  const outside:string[] = [];
  const overlaps:[string,string][] = [];
  const rectangles = room.items.map(item => {
    const {width, depth} = footprint(item);
    return {id:item.id, left:item.x, right:item.x+width, top:item.z, bottom:item.z+depth};
  });
  for (let i=0;i<rectangles.length;i++) {
    const a=rectangles[i]!;
    if (a.left<0 || a.top<0 || a.right>room.width || a.bottom>room.depth) outside.push(a.id);
    for (let j=i+1;j<rectangles.length;j++) {
      const b=rectangles[j]!;
      if (a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top) overlaps.push([a.id,b.id]);
    }
  }
  return {outside, overlaps};
}

function record(value:unknown):value is Record<string,unknown> {
  return typeof value==='object' && value!==null && !Array.isArray(value);
}
function whole(value:unknown,min:number,max:number):value is number {
  return typeof value==='number' && Number.isInteger(value) && value>=min && value<=max;
}
export function parseRoom(json:string):Room|null {
  if (json.length>65536) return null;
  let value:unknown;
  try { value=JSON.parse(json); } catch { return null; }
  if (!record(value)) return null;
  const {width,depth,items,openings,wallHeight,floorFinish,wallFinish}=value;
  if (!whole(width,100,1200) || !whole(depth,100,1200) || !Array.isArray(items) || items.length>24) return null;
  const clean:RoomItem[]=[];
  const ids=new Set<string>();
  for (const item of items as unknown[]) {
    if (!record(item)) return null;
    const {id,name,width,depth,height,x,z,rotated,turns,kind,finish}=item;
    const angle = turns === undefined && typeof rotated === 'boolean' ? Number(rotated) : turns;
    if (typeof id!=='string' || !/^[\w-]{1,64}$/.test(id) || ids.has(id) ||
        typeof name!=='string' || !name.trim() || name.length>40 ||
        !whole(width,10,500) || !whole(depth,10,500) || !whole(height,10,500) ||
        !whole(x,-2000,2000) || !whole(z,-2000,2000) || !whole(angle,0,3) ||
        (kind !== undefined && !isRoomKind(kind)) || (finish !== undefined && !isRoomFinish(finish))) return null;
    ids.add(id);
    clean.push({id,name,width,depth,height,x,z,turns:angle,
      ...(kind !== undefined ? {kind} : {}), ...(finish !== undefined ? {finish} : {})});
  }
  if(wallHeight!==undefined && !whole(wallHeight,210,360))return null;
  if(floorFinish!==undefined && (typeof floorFinish!=='string'||!Object.hasOwn(roomFloors,floorFinish)))return null;
  if(wallFinish!==undefined && (typeof wallFinish!=='string'||!Object.hasOwn(roomPaints,wallFinish)))return null;
  const structure:RoomOpening[]=[];
  if(openings!==undefined) {
    if(!Array.isArray(openings)||openings.length>12)return null;
    for(const opening of openings as unknown[]) {
      if(!record(opening))return null;
      const {id,kind,wall,offset,width:span,hinge}=opening;
      if(typeof id!=='string'||!/^opening-[1-9]\d{0,2}$/.test(id)||structure.some(entry=>entry.id===id) ||
        (kind!=='door'&&kind!=='window')||!isRoomWall(wall)||!whole(offset,0,1200)||!whole(span,35,300) ||
        (hinge!=='start'&&hinge!=='end'))return null;
      const entry:RoomOpening={id,kind,wall,offset,width:span,hinge};
      if(openingError({width,depth},structure,entry))return null;
      structure.push(entry);
    }
  }
  return {width,depth,items:clean,
    ...(openings!==undefined ? {openings:structure} : {}), ...(wallHeight!==undefined ? {wallHeight} : {}),
    ...(floorFinish!==undefined ? {floorFinish:floorFinish as FloorFinish} : {}),
    ...(wallFinish!==undefined ? {wallFinish:wallFinish as WallFinish} : {})};
}
