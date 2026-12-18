import { expect, test } from '@playwright/test';
import { createHistory } from '../src/history';

test('history is bounded to 64 edits and a new branch drops redo', () => {
  const history = createHistory<number>();
  for (let i=0; i<65; i++) history.record(i);
  let current = 65;
  for (let i=64; i>=1; i--) {
    current = history.undo(current)!;
    expect(current).toBe(i);
  }
  expect(history.canUndo).toBe(false);
  expect(history.redo(current)).toBe(2);
  history.record(2);
  expect(history.canRedo).toBe(false);
  expect(history.undo(99)).toBe(2);
});

test('undo restores an applied rotation and the save point; shortcuts do not steal field edits', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  const undo=page.getByRole('button',{name:'Undo',exact:true});
  const redo=page.getByRole('button',{name:'Redo',exact:true});
  const cube=page.getByRole('button',{name:'Cube',exact:true});
  const rotation=page.getByRole('spinbutton',{name:'Rot Z',exact:true});
  await expect(undo).toBeDisabled();
  await cube.click();
  await rotation.fill('42');
  await page.getByRole('button',{name:'Apply transform'}).click();
  await expect(page.locator('#history-feedback')).toHaveText('Unsaved edits');
  await rotation.focus();
  await page.keyboard.press('End');
  await page.keyboard.type('1');
  await page.keyboard.press('Control+z');
  await expect(cube).toHaveAttribute('aria-pressed','true');
  await expect(undo).toBeEnabled();
  await expect(redo).toBeDisabled();
  await cube.focus();
  await page.keyboard.press('Control+z');
  await expect(rotation).toHaveValue('0');
  await expect(page.locator('#history-feedback')).toHaveText('No unsaved edits');
  await page.keyboard.press('Control+Shift+z');
  await expect(rotation).toHaveValue('42');
  await expect(page.locator('#history-feedback')).toHaveText('Unsaved edits');
  await page.getByRole('button',{name:'Save JSON'}).click();
  await expect(page.locator('#history-feedback')).toHaveText('No unsaved edits');
  await undo.click();
  await expect(page.locator('#history-feedback')).toHaveText('Unsaved edits');
  await redo.click();
  await expect(page.locator('#history-feedback')).toHaveText('No unsaved edits');
});

test('leaving an unsaved modeller scene prompts before replacing it',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Add cube',exact:true}).click();
  await expect(page.locator('#history-feedback')).toHaveText('Unsaved edits');
  const prompt=page.waitForEvent('dialog').then(async dialog=>{
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
  });
  await page.getByRole('link',{name:'Room planner',exact:true}).click();
  await prompt;
  await expect(page.getByRole('button',{name:'Cube 2',exact:true})).toBeVisible();
});

test('malformed import and a no-op keep redo; opening another scene is undoable', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state','ready');
  const add=page.getByRole('button',{name:'Add cube',exact:true});
  const undo=page.getByRole('button',{name:'Undo',exact:true});
  const redo=page.getByRole('button',{name:'Redo',exact:true});
  await add.click();
  await undo.click();
  await expect(redo).toBeEnabled();
  await page.getByRole('button',{name:'Cube',exact:true}).click();
  await page.getByRole('button',{name:'Apply transform'}).click();
  await expect(redo).toBeEnabled();
  await page.locator('#scene-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});
  await expect(page.locator('#file-feedback')).toContainText('not valid JSON');
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(page.getByRole('button',{name:'Cube 2',exact:true})).toBeVisible();
  page.once('dialog', d=>d.accept());
  await page.locator('#scene-file').setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from('{"version":2,"nodes":[]}')});
  await expect(page.locator('#file-feedback')).toContainText('Scene opened');
  await expect(page.getByRole('button',{name:'Cube 2',exact:true})).toHaveCount(0);
  await undo.click();
  await expect(page.getByRole('button',{name:'Cube 2',exact:true})).toHaveAttribute('aria-pressed','true');
  await add.click();
  await expect(redo).toBeDisabled();
});
