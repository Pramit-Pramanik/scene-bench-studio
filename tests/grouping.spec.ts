import { expect, test } from '@playwright/test';
import { checkedScene, groupSiblings, groundNode, initialScene, locate, ungroupNode } from '../src/scene-model';

const world = (doc: typeof initialScene, id: string) => {
  const { node, parent } = locate(doc.nodes, id)!;
  return [...node.position.map((v,i) => v * parent.scale + parent.position[i]!), node.scale * parent.scale];
};

test('grouping preserves poses; ungrouping inside a transformed parent preserves scale and location', () => {
  const d = structuredClone(initialScene);
  const original = world(d, 'cube-1');
  const inner = groupSiblings(d, new Set(['cube-1','sphere-1']));
  world(d, 'cube-1').forEach((n,i) => expect(n).toBeCloseTo(original[i]!, 8));
  d.nodes.push({ id:'cube-extra', name:'Extra', kind:'cube', position:[3,.65,0], scale:1 });
  const outer = groupSiblings(d, new Set([inner,'cube-extra']));
  const parent = locate(d.nodes, outer)!.node;
  parent.position = [1,2,3];
  parent.scale = 2;
  locate(d.nodes,inner)!.node.scale = 1.5;
  const before = world(d,'cube-1');
  const sphere = world(d,'sphere-1');
  ungroupNode(d,inner);
  world(d,'cube-1').forEach((n,i) => expect(n).toBeCloseTo(before[i]!, 8));
  world(d,'sphere-1').forEach((n,i) => expect(n).toBeCloseTo(sphere[i]!, 8));
  expect(locate(d.nodes,outer)!.node.children!.map(n=>n.id)).toEqual(['cube-1','sphere-1','cube-extra']);
  expect(checkedScene(d).nodes).toHaveLength(1);
});

test('nested grounding respects the world floor and forbids mixed parents', () => {
  const d=structuredClone(initialScene);
  const group=groupSiblings(d,new Set(['cube-1','sphere-1']));
  const g=locate(d.nodes,group)!.node; g.position[1]=3; g.scale=2;
  const {node,parent}=locate(d.nodes,'sphere-1')!;
  node.scale=1.5;
  groundNode(node,parent);
  const pose=world(d,'sphere-1');
  expect(pose[1]).toBeCloseTo(.72*3,5);
  const state=JSON.stringify(d);
  expect(()=>groupSiblings(d,new Set([group,'cube-1']))).toThrow('same parent');
  expect(JSON.stringify(d)).toBe(state);
});

test('scene tree adds, groups, edits, and ungroups shapes', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  await page.getByRole('button',{name:'Add cube',exact:true}).click();
  await expect(page.getByRole('button',{name:'Cube 2',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('checkbox',{name:'Include Cube in group',exact:true}).check();
  await page.getByRole('checkbox',{name:'Include Sphere in group',exact:true}).check();
  await page.getByRole('button',{name:'Group checked',exact:true}).click();
  await expect(page.getByRole('button',{name:'Group 1',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#objects > li > ul > li')).toHaveCount(2);
  await page.getByRole('spinbutton',{name:'X',exact:true}).fill('2');
  await page.getByRole('spinbutton',{name:'Uniform scale'}).fill('2');
  await page.getByRole('button',{name:'Apply transform'}).click();
  await page.getByRole('button',{name:'Ungroup selected'}).click();
  await expect(page.getByRole('button',{name:'Group 1',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Cube',exact:true})).toHaveAttribute('aria-pressed','true');
  expect(Number(await page.getByRole('spinbutton',{name:'X',exact:true}).inputValue())).toBeCloseTo(-.1,8);
  await expect(page.getByRole('spinbutton',{name:'Uniform scale'})).toHaveValue('2');
});
