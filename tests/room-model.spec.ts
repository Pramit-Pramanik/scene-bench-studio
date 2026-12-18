import {expect,test} from '@playwright/test';
import {footprint, initialRoom, makeItem, parseRoom, roomIssues} from '../src/room-model';

test('the starter layout fits and a quarter turn swaps the footprint',()=>{
  expect(roomIssues(initialRoom)).toEqual({outside:[],overlaps:[]});
  expect(footprint({...makeItem('desk','desk-test'),rotated:true})).toEqual({width:60,depth:120});
});
test('touching edges fit; shared area and beyond-wall placement are distinct',()=>{
  const a={...makeItem('chair','chair-a'),x:0,z:0};
  const b={...makeItem('chair','chair-b'),x:50,z:0};
  const layout={width:100,depth:100,items:[a,b]};
  expect(roomIssues(layout)).toEqual({outside:[],overlaps:[]});
  b.x=49;
  expect(roomIssues(layout)).toEqual({outside:[],overlaps:[['chair-a','chair-b']]});
  b.x=51;
  expect(roomIssues(layout)).toEqual({outside:['chair-b'],overlaps:[]});
});
test('stored plans validate exact integer centimetres, item limits and unique IDs',()=>{
  expect(parseRoom(JSON.stringify(initialRoom))).toEqual(initialRoom);
  expect(parseRoom(JSON.stringify({...initialRoom,width:340.5}))).toBeNull();
  expect(parseRoom(JSON.stringify({...initialRoom,items:[initialRoom.items[0],initialRoom.items[0]]}))).toBeNull();
  expect(parseRoom(JSON.stringify({...initialRoom,items:Array.from({length:25},(_,i)=>makeItem('desk','desk-'+i))}))).toBeNull();
});
