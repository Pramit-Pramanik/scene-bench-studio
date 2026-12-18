import {expect,test} from '@playwright/test';

test('the planner flags overlap, outside furniture and preserves the layout on reload',async({page})=>{
  await page.goto('/');
  await page.getByRole('link',{name:'Room planner',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Room planner',exact:true})).toBeVisible();
  await expect(page.locator('#fit-status')).toHaveText('All furniture footprints fit.');
  await page.getByRole('button',{name:'Chair',exact:true}).click();
  await page.getByLabel('Left offset (cm)').fill('100');
  await page.getByLabel('Top offset (cm)').fill('80');
  await page.getByRole('button',{name:'Apply placement'}).click();
  await expect(page.locator('#fit-details')).toContainText('Bed overlaps Chair.');
  await page.getByLabel('Room width (cm)').fill('300');
  await page.getByRole('button',{name:'Update room'}).click();
  await expect(page.locator('#fit-details')).toContainText('Desk extends outside the room.');
  await page.reload();
  await expect(page.getByLabel('Room width (cm)')).toHaveValue('300');
  await expect(page.locator('#fit-details')).toContainText('Bed overlaps Chair.');
});

test('a piece can be added, turned, placed from the plan and removed on a narrow screen',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'Add desk',exact:true}).click();
  await expect(page.getByRole('button',{name:'Desk 2',exact:true})).toHaveAttribute('aria-pressed','true');
  const rotate = page.getByRole('button',{name:'Rotate 90°'});
  for (const angle of [90,180,270,0,90]) {
    await rotate.click();
    await expect(page.locator('#piece-angle')).toHaveText(angle+'°');
  }
  await expect(page.getByRole('button',{name:'Desk 2',exact:true}).locator('..')).toContainText('60 × 120 cm');
  await page.getByRole('button',{name:'Place selected'}).click();
  const plan=page.locator('#room-plan svg');
  await plan.click({position:{x:80,y:90}});
  expect(Math.abs(Number(await page.getByLabel('Left offset (cm)').inputValue())%5)).toBe(0);
  expect(Math.abs(Number(await page.getByLabel('Top offset (cm)').inputValue())%5)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button',{name:'Remove piece'}).click();
  await expect(page.getByRole('button',{name:'Desk 2',exact:true})).toHaveCount(0);
});
