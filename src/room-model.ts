export interface RoomItem {id:string; name:string; width:number; depth:number; height:number; x:number; z:number; turns:number}
export interface Room {width:number; depth:number; items:RoomItem[]}
export type RoomKind = 'bed' | 'desk' | 'chair';

const presets = {
  bed: {name:'Bed', width:140, depth:200, height:60, x:15, z:25},
  desk: {name:'Desk', width:120, depth:60, height:75, x:200, z:20},
  chair: {name:'Chair', width:50, depth:50, height:90, x:228, z:105},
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
  const {width,depth,items}=value;
  if (!whole(width,100,1200) || !whole(depth,100,1200) || !Array.isArray(items) || items.length>24) return null;
  const clean:RoomItem[]=[];
  const ids=new Set<string>();
  for (const item of items as unknown[]) {
    if (!record(item)) return null;
    const {id,name,width,depth,height,x,z,rotated,turns}=item;
    const angle = turns === undefined && typeof rotated === 'boolean' ? Number(rotated) : turns;
    if (typeof id!=='string' || !/^[\w-]{1,64}$/.test(id) || ids.has(id) ||
        typeof name!=='string' || !name.trim() || name.length>40 ||
        !whole(width,10,500) || !whole(depth,10,500) || !whole(height,10,500) ||
        !whole(x,-2000,2000) || !whole(z,-2000,2000) || !whole(angle,0,3)) return null;
    ids.add(id);
    clean.push({id,name,width,depth,height,x,z,turns:angle});
  }
  return {width,depth,items:clean};
}
