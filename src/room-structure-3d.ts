import * as THREE from 'three';
import { roomPaints, roomWalls, wallLength, wallPoint, type Room, type RoomWall } from './room-model';

export function makeRoomStructure(room:Room) {
  const group=new THREE.Group();
  const height=room.wallHeight??250;
  const solid=new THREE.MeshStandardMaterial({color:roomPaints[room.wallFinish??'plaster'].color,roughness:.91});
  const trim=new THREE.MeshStandardMaterial({color:0x89694e,roughness:.80});
  const wood=new THREE.MeshStandardMaterial({color:0xa77954,roughness:.87});
  const glass=new THREE.MeshStandardMaterial({color:0x91c6cf,transparent:true,opacity:.58,roughness:.26,depthWrite:false,side:THREE.DoubleSide});
  const threshold=new THREE.MeshStandardMaterial({color:0xb08e65,roughness:.62});
  const horizontal=(wall:RoomWall)=>wall==='north'||wall==='south';
  const walls:{wall:RoomWall;panels:THREE.Group;cutaway:THREE.Group}[]=[];
  const scale=(value:number)=>value/100;
  function block(parent:THREE.Group,wall:RoomWall,from:number,to:number,bottom:number,top:number,
    material:THREE.Material,thickness=10,inside=-5) {
    if(to<=from||top<=bottom)return;
    const xz=wallPoint(room,wall,(from+to)/2,inside);
    const extent=scale(to-from), thick=scale(thickness);
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(horizontal(wall)?extent:thick,scale(top-bottom),
      horizontal(wall)?thick:extent),material);
    mesh.position.set(scale(xz[0]),scale((bottom+top)/2),scale(xz[1]));
    mesh.receiveShadow=true;
    parent.add(mesh);
  }

  for(const wall of roomWalls) {
    const panels=new THREE.Group(), cutaway=new THREE.Group();
    panels.name=wall+' wall'; cutaway.name=wall+' cutaway';
    const openings=(room.openings??[]).filter(entry=>entry.wall===wall).sort((a,b)=>a.offset-b.offset);
    const plain=(from:number,to:number)=>{
      block(panels,wall,from,to,0,height,solid);
      block(cutaway,wall,from,to,0,8,solid);
    };
    let cursor=0;
    for(const entry of openings) {
      const start=entry.offset,end=start+entry.width;
      plain(cursor,start);
      cursor=end;
      if(entry.kind==='window') {
        const sill=85, top=Math.min(210,height-10);
        block(panels,wall,start,end,0,sill,solid);
        block(panels,wall,start,end,top,height,solid);
        block(panels,wall,start,end,sill,top,glass,1);
        block(panels,wall,start,end,sill,sill+4,trim,12);
        block(panels,wall,start,end,top-4,top,trim,12);
        for(const x of [start,(start+end)/2,end-3])block(panels,wall,x,x+3,sill,top,trim,9);
        block(cutaway,wall,start,end,0,4,glass,10);
      } else {
        const head=Math.min(205,height-5);
        block(panels,wall,start,end,head,height,solid);
        block(panels,wall,start,start+3,0,head,trim,12);
        block(panels,wall,end-3,end,0,head,trim,12);
        block(cutaway,wall,start,end,-.1,1.5,threshold,8,-3);
        const hinge=entry.hinge==='start'?start+2:end-2;
        const at=wallPoint(room,wall,hinge,entry.width/2-1);
        const leaf=new THREE.Mesh(new THREE.BoxGeometry(scale(horizontal(wall)?3.5:entry.width-4),
          scale(head-4),scale(horizontal(wall)?entry.width-4:3.5)),wood);
        leaf.position.set(scale(at[0]),scale(head/2),scale(at[1]));
        panels.add(leaf);
      }
    }
    plain(cursor,wallLength(room,wall));
    group.add(panels,cutaway);
    walls.push({wall,panels,cutaway});
  }
  // Unused materials (e.g. glass in a room with no windows) do not enter scene disposal.
  const used=new Set<THREE.Material>();
  group.traverse(node=>{if(node instanceof THREE.Mesh && !Array.isArray(node.material))used.add(node.material);});
  for(const material of [solid,trim,wood,glass,threshold])if(!used.has(material))material.dispose();
  return {group,showFrom(camera:THREE.Camera) {
    const {x,z}=camera.position;
    for(const {wall,panels,cutaway} of walls) {
      const near=wall==='west'?x<scale(room.width/2):wall==='east'?x>=scale(room.width/2):
        wall==='north'?z<scale(room.depth/2):z>=scale(room.depth/2);
      panels.visible=!near; cutaway.visible=near;
    }
  }};
}
