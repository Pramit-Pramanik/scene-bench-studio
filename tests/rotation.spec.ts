import { expect, test } from '@playwright/test';
import { Quaternion } from 'three';
import { readFile } from 'node:fs/promises';
import { decodeScene } from '../src/scene-format';
import { checkedScene, composePose, groundNode, groupSiblings, initialScene, locate, lowestWorldY, rotationFromDegrees, ungroupNode } from '../src/scene-model';

test('a nested rotated and scaled group can ungroup without a world-pose jump', () => {
  const d = structuredClone(initialScene);
  const inner = groupSiblings(d, new Set(['cube-1','sphere-1']));
  d.nodes.push({ id:'extra', name:'Extra', kind:'cube', position:[2,.65,-1], scale:1 });
  const outer = groupSiblings(d, new Set([inner,'extra']));
  const a = locate(d.nodes,outer)!.node;
  a.rotation = rotationFromDegrees([30, -40, 15]);
  a.position = [1,2,3];
  a.scale = 1.4;
  const b = locate(d.nodes,inner)!.node;
  b.rotation = rotationFromDegrees([17, 12, -35]);
  b.scale = 2;
  locate(d.nodes,'cube-1')!.node.rotation = rotationFromDegrees([28,36,178]);
  const world = () => { const x = locate(d.nodes,'cube-1')!; return composePose(x.parent,x.node); };
  const before = world();
  ungroupNode(d,inner);
  const after = world();
  after.position.forEach((v, i) => expect(v).toBeCloseTo(before.position[i]!, 10));
  expect(after.scale).toBeCloseTo(before.scale,10);
  const dot = new Quaternion(...before.rotation!).dot(new Quaternion(...after.rotation!));
  expect(Math.abs(dot)).toBeCloseTo(1,10);
  expect(checkedScene(d).version).toBe(2);
});

test('grounding a tilted nested cube changes only its world Y and reaches the floor', () => {
  const d = structuredClone(initialScene);
  const id = groupSiblings(d,new Set(['cube-1','sphere-1']));
  const g = locate(d.nodes,id)!.node;
  g.position = [2,4,1]; g.rotation = rotationFromDegrees([0,0,90]); g.scale = 2;
  const { node, parent } = locate(d.nodes,'cube-1')!;
  node.rotation = rotationFromDegrees([0,0,45]);
  const before = composePose(parent,node).position;
  const beforeLocal = node.position[0];
  groundNode(node,parent);
  const after = composePose(parent,node).position;
  expect(after[0]).toBeCloseTo(before[0],10);
  expect(after[2]).toBeCloseTo(before[2],10);
  expect(node.position[0]).not.toBeCloseTo(beforeLocal,5);
  expect(lowestWorldY(node,parent)).toBeCloseTo(0,10);
  expect(after[1]).toBeCloseTo(.65*2*Math.sqrt(2),10);
});

test('version 1 scenes still load; invalid version 2 rotations are rejected', () => {
  const legacy = { version:1, nodes:[{ id:'a',name:'Cube',kind:'cube',position:[0,.65,0],scale:1 }] };
  const migrated = decodeScene(JSON.stringify(legacy));
  expect(migrated.version).toBe(2);
  expect(migrated.nodes[0]?.rotation).toBeUndefined();
  expect(() => decodeScene(JSON.stringify({ version:2,nodes:[{ ...legacy.nodes[0],rotation:[0,0,0,0] }] }))).toThrow('unit length');
});

test('the inspector rotates an object and the orientation round-trips through JSON', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  const cube = page.getByRole('button',{name:'Cube',exact:true});
  await cube.click();
  await page.getByRole('spinbutton',{name:'Rot Z',exact:true}).fill('178');
  await page.getByRole('button',{name:'Apply transform'}).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button',{name:'Save JSON'}).click();
  const bytes = await readFile(await (await dl).path());
  const decoded = decodeScene(bytes.toString());
  expect(decoded.nodes[0]?.rotation?.[2]).toBeCloseTo(Math.sin(89 * Math.PI / 180), 3);
  await page.reload();
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  await page.locator('#scene-file').setInputFiles({name:'rotation.json',mimeType:'application/json',buffer:bytes});
  await expect(page.locator('#file-feedback')).toContainText('Scene opened');
  await cube.click();
  await expect(page.getByRole('spinbutton',{name:'Rot Z',exact:true})).toHaveValue('178');
});
