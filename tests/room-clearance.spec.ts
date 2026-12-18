import {expect,test} from '@playwright/test';
import {doorConflicts,measuredGaps} from '../src/room-clearance';
import {makeItem,type Room,type RoomOpening} from '../src/room-model';

test('an inward swing detects hits but not the square outside its arc',()=>{
  const door:RoomOpening={id:'opening-1',kind:'door',wall:'north',offset:50,width:80,hinge:'start'};
  const hit={...makeItem('block','block-hit'),x:87,z:40,width:18,depth:18};
  const corner={...hit,id:'block-corner',x:113,z:64};
  const outside={...hit,id:'block-outside',x:20};
  const tangent={...hit,id:'block-tangent',x:50,z:80};
  const room:Room={width:320,depth:260,items:[hit,corner,outside,tangent],openings:[door]};
  expect(doorConflicts(room).map(issue=>issue.item.id)).toEqual(['block-hit']);
  door.hinge='end';
  const oldSide={...hit,x:131};
  room.items=[oldSide,hit].map((item,i)=>({...item,id:'hinge-'+i}));
  expect(doorConflicts(room).map(issue=>issue.item.id)).toEqual(['hinge-1']);
});

test('mirrored walls use the current rotated footprint',()=>{
  const room:Room={width:300,depth:250,items:[
    {...makeItem('desk','desk-1'),width:100,depth:30,x:205,z:100,turns:0},
  ],openings:[{id:'opening-1',kind:'door',wall:'east',offset:45,width:80,hinge:'start'}]};
  expect(doorConflicts(room)).toHaveLength(1);
  room.items[0]!.turns=1;
  expect(doorConflicts(room)).toHaveLength(0);
  room.openings![0]!.kind='window';
  expect(doorConflicts(room)).toHaveLength(0);
});

test('an overlapping piece hides the gap behind the blocked face',()=>{
  const piece={...makeItem('block','block-selected'),x:100,z:100,width:50,depth:60};
  const blocker={...piece,id:'block-crossing',x:140,width:30};
  const farther={...piece,id:'block-far',name:'Far piece',x:190,width:30};
  const room={width:340,depth:290,items:[piece,blocker,farther]};
  expect(measuredGaps(room,piece.id).some(gap=>gap.label==='Far piece'||gap.label==='east wall')).toBe(false);
});

test('a gap is measured to the nearest facing piece, not diagonally',()=>{
  const chair={...makeItem('chair','chair-1'),x:50,z:50};
  const shelf={...makeItem('cabinet','cabinet-1'),name:'Shelf',x:155,z:65,width:40};
  const room:Room={width:350,depth:300,items:[
    chair,shelf,{...shelf,id:'cabinet-2',x:110,z:100},{...shelf,id:'cabinet-3',x:225},
  ]};
  expect(measuredGaps(room,chair.id)).toContainEqual({label:'Shelf',width:55,from:[100,82.5],to:[155,82.5]});
  shelf.x=100;
  expect(measuredGaps(room,chair.id).some(gap=>gap.label==='east wall'||gap.label==='Shelf')).toBe(false);
});
