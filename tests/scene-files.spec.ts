import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { decodeScene } from '../src/scene-format';
import { validateWorld } from '../src/scene-model';

test('scene format rejects malformed and unsafe cumulative transforms', () => {
  expect(() => decodeScene('not JSON')).toThrow('valid JSON');
  expect(() => decodeScene(JSON.stringify({version:2,nodes:[]}))).toThrow('version');
  expect(() => decodeScene(' '.repeat(262145))).toThrow('256 KiB');
  const cube = { id:'same', name:'Cube', kind:'cube', position:[0,0,0], scale:1 };
  expect(() => decodeScene(JSON.stringify({version:1,nodes:[cube,cube]}))).toThrow('duplicate ID');
  expect(() => decodeScene(JSON.stringify({version:1,nodes:[{...cube,children:[]}]}))).toThrow('only groups');
  const deep = (n: number): unknown => ({ ...cube, kind:'group', id:'group'+n, children:n ? [deep(n-1)] : [] });
  expect(() => decodeScene(JSON.stringify({version:1,nodes:[deep(12)]}))).toThrow('nesting');
  const graph = decodeScene(JSON.stringify({version:1,nodes:[{
    ...cube, kind:'group', id:'parent', scale:1000, children:[{...cube,scale:1000}]
  }]}));
  expect(() => validateWorld(graph)).toThrow('too large');
});

test('a downloaded nested scene reopens in a new tab with names, children and transforms', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  await page.getByRole('checkbox',{name:'Include Cube in group',exact:true}).check();
  await page.getByRole('checkbox',{name:'Include Sphere in group',exact:true}).check();
  await page.getByRole('button',{name:'Group checked'}).click();
  await page.getByRole('button',{name:'Add sphere',exact:true}).click();
  await page.getByRole('checkbox',{name:'Include Group 1 in group',exact:true}).check();
  await page.getByRole('checkbox',{name:'Include Sphere 2 in group',exact:true}).check();
  await page.getByRole('button',{name:'Group checked'}).click();
  await page.getByRole('spinbutton',{name:'Z',exact:true}).fill('2');
  await page.getByRole('spinbutton',{name:'Uniform scale'}).fill('1.25');
  await page.getByRole('button',{name:'Apply transform'}).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button',{name:'Save JSON'}).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('scene-bench.scene.json');
  const bytes = await readFile(await download.path());
  const doc = decodeScene(bytes.toString());
  expect(doc.nodes[0]?.children?.[0]?.children?.map(n=>n.name)).toEqual(['Cube','Sphere']);

  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('#viewport')).toHaveAttribute('data-state','ready');
  const choosing = other.waitForEvent('filechooser');
  await other.getByRole('button',{name:'Open scene'}).click();
  await (await choosing).setFiles({name:'saved.scene.json', mimeType:'application/json', buffer:bytes});
  await expect(other.locator('#file-feedback')).toHaveText('Scene opened: saved.scene.json');
  await expect(other.locator('#transform')).toBeHidden();
  await expect(other.locator('#objects > li > ul > li > ul > li')).toHaveCount(2);
  await other.getByRole('button',{name:'Group 2',exact:true}).click();
  await expect(other.getByRole('spinbutton',{name:'Z',exact:true})).toHaveValue('2');
  await expect(other.getByRole('spinbutton',{name:'Uniform scale'})).toHaveValue('1.25');
});

test('invalid or cancelled imports preserve selection and unsaved edits', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  await page.getByRole('button',{name:'Cube',exact:true}).click();
  const x = page.getByRole('spinbutton',{name:'X',exact:true});
  await x.fill('4');
  await page.getByRole('button',{name:'Apply transform'}).click();
  const input=page.locator('#scene-file');
  await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{broken')});
  await expect(page.locator('#file-feedback')).toContainText('not valid JSON');
  await expect(page.getByRole('button',{name:'Cube',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(x).toHaveValue('4');
  page.once('dialog',dialog=>dialog.dismiss());
  await input.setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"nodes":[]}')});
  await expect(page.locator('#file-feedback')).toContainText('Open cancelled');
  await expect(x).toHaveValue('4');
  await expect(page.getByRole('button',{name:'Cube',exact:true})).toHaveAttribute('aria-pressed','true');
});
