import { expect,test } from '@playwright/test';
import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { createHash } from 'node:crypto';
import { makeFurniture } from '../src/room-furniture';
import { makeRoomStructure } from '../src/room-structure-3d';
import { initialRoom, makeItem } from '../src/room-model';

test('the generated furniture occupies the measured envelope',()=>{
  const custom=(['sofa','cabinet'] as const).map(kind=>({...makeItem(kind,'custom-'+kind),kind,width:83,depth:131,height:77}));
  for(const item of [...initialRoom.items,...custom]){
    const model=makeFurniture(item);
    const bounds=new Box3().setFromObject(model);
    const extent=bounds.getSize(new Vector3());
    expect(model.children.length).toBeGreaterThan(5);
    expect(extent.x).toBeCloseTo(item.width/100,3);
    expect(extent.y).toBeCloseTo(item.height/100,3);
    expect(extent.z).toBeCloseTo(item.depth/100,3);
    expect(bounds.min.y).toBeCloseTo(0,3);
  }
});
test('3D walls cut away on the side facing the camera',()=>{
  const layout={...initialRoom,wallHeight:270,openings:[
    {id:'opening-1',kind:'window',wall:'north',offset:30,width:120,hinge:'start'} as const,
  ]};
  const {group,showFrom}=makeRoomStructure(layout);
  const camera=new PerspectiveCamera();
  camera.position.set(5,3,6);
  showFrom(camera);
  expect(group.getObjectByName('north wall')?.visible).toBe(true);
  expect(group.getObjectByName('south wall')?.visible).toBe(false);
  expect(group.getObjectByName('south cutaway')?.visible).toBe(true);
  expect(new Box3().setFromObject(group.getObjectByName('north wall')!).max.y).toBeCloseTo(2.7,3);
  camera.position.set(5,3,-4);
  showFrom(camera);
  expect(group.getObjectByName('south wall')?.visible).toBe(true);
  expect(group.getObjectByName('north wall')?.visible).toBe(false);
});

const hash=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
test('camera presets and focus render distinct views; floor plan remains available',async({page})=>{
  await page.setViewportSize({width:1080,height:810});
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'3D perspective',exact:true}).click();
  const host=page.locator('#room-perspective'), canvas=host.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(host).toHaveAttribute('data-camera-view','isometric');
  if(process.env.ROOM_PREVIEW_FILE) await page.screenshot({path:process.env.ROOM_PREVIEW_FILE,fullPage:true});
  const photo=async()=>hash(await canvas.screenshot());
  const iso=await photo();
  await page.getByRole('button',{name:'Front',exact:true}).click();
  await expect(host).toHaveAttribute('data-camera-view','front');
  await expect.poll(photo).not.toBe(iso);
  await page.emulateMedia({reducedMotion:'reduce'});
  const previous=await photo();
  await page.getByRole('button',{name:'Focus selected',exact:true}).click();
  await expect(host).toHaveAttribute('data-camera-view','focus');
  await expect.poll(photo).not.toBe(previous);
  await page.getByRole('button',{name:'Overhead',exact:true}).click();
  await expect(host).toHaveAttribute('data-camera-view','top');
  const day=await photo();
  await page.getByRole('button',{name:'Switch to dark theme'}).click();
  await expect.poll(photo).not.toBe(day);
  await expect(host).toHaveAttribute('data-camera-view','top');
  await expect(page.getByRole('button',{name:'Bed',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  await expect(page.locator('#room-plan svg')).toBeVisible();
  await expect(host).toBeHidden();
});
test('dragging a generated desk in 3D moves its floor-plan footprint',async({page})=>{
  await page.setViewportSize({width:1280,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'3D perspective',exact:true}).click();
  await page.getByRole('button',{name:'Overhead',exact:true}).click();
  const view = page.locator('#room-perspective');
  const box=(await view.locator('canvas').boundingBox())!;
  const camera=new PerspectiveCamera(44,box.width/box.height,.03,180);
  camera.zoom=Math.min(1,camera.aspect);
  const centre=new Vector3(1.7,.45,1.45);
  const distance=Math.hypot(3.4,2.9,.9)/2/Math.sin(MathUtils.degToRad(22))*1.12;
  camera.position.copy(centre).addScaledVector(new Vector3(0,1,.025).normalize(),distance);
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const deskTop=new Vector3(2.6,.75,.5).project(camera);
  const x=box.x+(deskTop.x+1)*box.width/2, y=box.y+(1-deskTop.y)*box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-35,y+30,{steps:8});
  await page.mouse.up();
  await expect(page.getByRole('button',{name:'Desk',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(view).toHaveAttribute('data-camera-view','top');
  const offset=Number(await page.getByLabel('Left offset (cm)').inputValue());
  expect(offset).toBeLessThan(200);
  expect(offset % 5).toBe(0);
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  await expect(page.getByLabel('Left offset (cm)')).toHaveValue(String(offset));
});

test('switching the 3D selection does not reupload the furniture',async({page})=>{
  await page.addInitScript(()=>{
    const stats={uploads:0};
    Object.assign(window,{roomGpuStats:stats});
    const proto=WebGL2RenderingContext.prototype, original=proto.bufferData;
    proto.bufferData=function(...args:unknown[]){
      stats.uploads++;
      return Reflect.apply(original,this,args);
    } as typeof original;
  });
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'3D perspective'}).click();
  await expect(page.locator('#room-perspective')).toHaveAttribute('data-camera-view','isometric');
  const count=()=>page.evaluate(()=>(window as typeof window & {roomGpuStats:{uploads:number}}).roomGpuStats.uploads);
  const before=await count();
  expect(before).toBeGreaterThan(10);
  await page.getByRole('button',{name:'Desk',exact:true}).click();
  await expect(page.getByRole('button',{name:'Desk',exact:true})).toHaveAttribute('aria-pressed','true');
  expect(await count()-before).toBeLessThanOrEqual(4);
});

test('losing 3D graphics returns to the floor plan without losing edits',async({page})=>{
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'3D perspective'}).click();
  const canvas=page.locator('#room-perspective canvas');
  await canvas.evaluate(node=>{
    const gl=(node as HTMLCanvasElement).getContext('webgl2');
    gl!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('#room-plan svg')).toBeVisible();
  await expect(page.locator('#view-caption')).toContainText('3D graphics were interrupted');
  await expect(page.getByRole('button',{name:'Bed',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Add chair',exact:true}).click();
  await expect(page.getByRole('button',{name:'Chair 2',exact:true})).toBeVisible();
});

test('without WebGL the floor planner stays usable',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]){
      if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;
      return Reflect.apply(original,this,[type,...args]);
    } as typeof original;
  });
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'3D perspective'}).click();
  await expect(page.locator('#view-caption')).toContainText('3D needs WebGL');
  await expect(page.locator('#room-plan svg')).toBeVisible();
  await expect(page.locator('#fit-status')).toHaveText('All furniture footprints fit.');
});
