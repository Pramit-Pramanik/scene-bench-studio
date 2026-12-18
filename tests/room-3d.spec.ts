import { expect,test } from '@playwright/test';
import { Box3, Vector3 } from 'three';
import { createHash } from 'node:crypto';
import { makeFurniture } from '../src/room-furniture';
import { initialRoom } from '../src/room-model';

test('the generated furniture occupies the measured envelope',()=>{
  for(const item of initialRoom.items){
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
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  await expect(page.locator('#room-plan svg')).toBeVisible();
  await expect(host).toBeHidden();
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
