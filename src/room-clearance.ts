import { footprint, type Room, type RoomItem, type RoomOpening } from './room-model';

type Point=[number,number];
export interface Gap {label:string; width:number; from:Point; to:Point}
function bounds(item:RoomItem) {
  const size=footprint(item);
  return {x0:item.x,x1:item.x+size.width,z0:item.z,z1:item.z+size.depth};
}

export function doorConflicts(room:Room):{door:RoomOpening;item:RoomItem}[] {
  const result:{door:RoomOpening;item:RoomItem}[]=[];
  for(const door of room.openings??[]) {
    if(door.kind!=='door')continue;
    const hinge=door.offset+(door.hinge==='end'?door.width:0);
    for(const item of room.items) {
      const {x0,x1,z0,z1}=bounds(item);
      let along0:number, along1:number, inward0:number, inward1:number;
      switch(door.wall) {
        case 'north': [along0,along1,inward0,inward1]=[x0,x1,z0,z1]; break;
        case 'south': [along0,along1,inward0,inward1]=[x0,x1,room.depth-z1,room.depth-z0]; break;
        case 'west': [along0,along1,inward0,inward1]=[z0,z1,x0,x1]; break;
        case 'east': [along0,along1,inward0,inward1]=[z0,z1,room.width-x1,room.width-x0]; break;
      }
      const [low,high]=door.hinge==='start'?[along0-hinge,along1-hinge]:[hinge-along1,hinge-along0];
      // Inside the sweep quadrant, the closest point of the rectangle decides whether the arc reaches it.
      if(high>0 && inward1>0 && Math.max(0,low)**2+Math.max(0,inward0)**2 < door.width**2)
        result.push({door,item});
    }
  }
  return result;
}

export function measuredGaps(room:Room,id:string):Gap[] {
  const item=room.items.find(entry=>entry.id===id);
  if(!item)return [];
  const a=bounds(item);
  if(a.x0<0||a.z0<0||a.x1>room.width||a.z1>room.depth)return [];
  const x=(a.x0+a.x1)/2, z=(a.z0+a.z1)/2;
  const nearest:Gap[]=[
    {label:'west wall',width:a.x0,from:[a.x0,z],to:[0,z]},
    {label:'east wall',width:room.width-a.x1,from:[a.x1,z],to:[room.width,z]},
    {label:'north wall',width:a.z0,from:[x,a.z0],to:[x,0]},
    {label:'south wall',width:room.depth-a.z1,from:[x,a.z1],to:[x,room.depth]},
  ];
  const blocked=[false,false,false,false];
  function prefer(side:number,label:string,width:number,from:Point,to:Point) {
    if(width>=0&&width<nearest[side]!.width)nearest[side]={label,width,from,to};
  }
  for(const other of room.items) {
    if(other.id===id)continue;
    const b=bounds(other);
    const lowerZ=Math.max(a.z0,b.z0), upperZ=Math.min(a.z1,b.z1);
    const lowerX=Math.max(a.x0,b.x0), upperX=Math.min(a.x1,b.x1);
    if(lowerZ<upperZ) {
      if(b.x0<a.x0&&b.x1>a.x0)blocked[0]=true;
      if(b.x0<a.x1&&b.x1>a.x1)blocked[1]=true;
      const centre=(lowerZ+upperZ)/2;
      prefer(0,other.name,a.x0-b.x1,[a.x0,centre],[b.x1,centre]);
      prefer(1,other.name,b.x0-a.x1,[a.x1,centre],[b.x0,centre]);
    }
    if(lowerX<upperX) {
      if(b.z0<a.z0&&b.z1>a.z0)blocked[2]=true;
      if(b.z0<a.z1&&b.z1>a.z1)blocked[3]=true;
      const centre=(lowerX+upperX)/2;
      prefer(2,other.name,a.z0-b.z1,[centre,a.z0],[centre,b.z1]);
      prefer(3,other.name,b.z0-a.z1,[centre,a.z1],[centre,b.z0]);
    }
  }
  return nearest.filter((gap,side)=>gap.width>0&&!blocked[side]);
}
