import {expect,test,type Page} from '@playwright/test';

const savedRoom=(page:Page)=>page.evaluate(()=>{
  const value=localStorage.getItem('scene-bench-room-v1');
  return value ? JSON.parse(value) as {width:number;floorFinish?:string;items:{name:string;turns:number;z:number}[]} : null;
});

const planPoint=(page:Page,x:number,z:number)=>page.locator('#room-plan svg').evaluate((node,point)=>{
  const p=new DOMPoint(...point).matrixTransform((node as SVGSVGElement).getScreenCTM()!);
  return {x:p.x,y:p.y};
},[x,z]);

test('drag a plan object or a catalogue item, then reload the measured placement',async({page})=>{
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/?view=room');
  const start=await planPoint(page,240,120), finish=await planPoint(page,250,165);
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(finish.x,finish.y,{steps:8});
  await page.mouse.up();
  await expect(page.getByLabel('Left offset (cm)')).toHaveValue('240');
  await expect(page.getByLabel('Top offset (cm)')).toHaveValue('150');

  const button=await page.getByRole('button',{name:'Add desk',exact:true}).boundingBox();
  const drop=await planPoint(page,250,240);
  await page.mouse.move(button!.x+button!.width/2,button!.y+button!.height/2);
  await page.mouse.down();
  await page.mouse.move(drop.x,drop.y,{steps:10});
  await page.mouse.up();
  await expect(page.getByRole('button',{name:'Desk 2',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByLabel('Left offset (cm)')).toHaveValue('190');
  await expect(page.getByLabel('Top offset (cm)')).toHaveValue('210');
  await page.mouse.move(button!.x+button!.width/2,button!.y+button!.height/2);
  await page.mouse.down();
  await page.mouse.move(drop.x,drop.y,{steps:4});
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.getByRole('button',{name:'Desk 3',exact:true})).toHaveCount(0);
  await expect.poll(async()=>(await savedRoom(page))?.items.find(item=>item.name==='Desk 2')?.z).toBe(210);

  await page.reload();
  await page.getByRole('button',{name:'Desk 2',exact:true}).click();
  await expect(page.getByLabel('Top offset (cm)')).toHaveValue('210');
});

for (const viewport of [{width:1366,height:650},{width:390,height:700},{width:844,height:390}]) {
  test(`the workspace stays inside ${viewport.width} × ${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/?view=room');
    const noPageScroll=()=>page.evaluate(()=>({
      width:document.documentElement.scrollWidth,
      height:document.documentElement.scrollHeight
    }));
    await expect(page.locator('#room-plan svg')).toBeInViewport();
    await expect.poll(noPageScroll).toEqual(viewport);
    await page.getByRole('button',{name:'Chair',exact:true}).click();
    await page.getByRole('button',{name:'Rotate 90°'}).click();
    await expect.poll(noPageScroll).toEqual(viewport);
  });
}

test('touch can drag a piece without scrolling the page',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,hasTouch:true,isMobile:true,viewport:{width:390,height:700}});
  try {
    const page=await context.newPage();
    await page.goto('/?view=room');
    await expect(page.locator('#room-plan svg')).toBeVisible();
    const client=await context.newCDPSession(page);
    const start=await planPoint(page,240,120), end=await planPoint(page,255,150);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
    await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect(page.getByLabel('Left offset (cm)')).toHaveValue('245');
    await expect(page.getByLabel('Top offset (cm)')).toHaveValue('135');
    expect(await page.evaluate(()=>window.scrollY)).toBe(0);
  } finally { await context.close(); }
});

test('room theme is keyboard-accessible, persists, and can be switched back',async({page})=>{
  await page.goto('/?view=room');
  const planner=page.locator('.room');
  const dark=page.getByRole('button',{name:'Switch to dark theme'});
  await expect(planner).toHaveAttribute('data-theme','light');
  await dark.focus();
  await page.keyboard.press('Space');
  await expect(planner).toHaveAttribute('data-theme','dark');
  await page.reload();
  await expect(planner).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Switch to light theme'}).click();
  await expect(planner).toHaveAttribute('data-theme','light');
});

test('a custom piece keeps its shape, dimensions, finish, and rotation after reload',async({page})=>{
  await page.goto('/?view=room');
  await page.getByRole('button',{name:'Custom piece'}).focus();
  await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Make a custom piece'});
  await expect(dialog.getByLabel('Furniture name')).toBeFocused();
  await dialog.getByLabel('Furniture name').fill('Hall cabinet');
  await dialog.getByLabel('Shape').selectOption('cabinet');
  await dialog.getByLabel('Finish').selectOption('clay');
  await dialog.getByLabel('Width (cm)',{exact:true}).fill('0');
  const add=dialog.getByRole('button',{name:'Add to room'});
  await add.click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Width (cm)',{exact:true}).fill('83');
  await dialog.getByLabel('Depth (cm)',{exact:true}).fill('131');
  await dialog.getByLabel('Height (cm)',{exact:true}).fill('77');
  await add.click();
  await expect(dialog).toBeHidden();
  const piece=page.getByRole('button',{name:'Hall cabinet',exact:true});
  await expect(piece.locator('..')).toContainText(/83\s*[x×]\s*131 cm/);
  await page.getByRole('button',{name:'Rotate 90°'}).click();
  await expect.poll(async()=>(await savedRoom(page))?.items.find(item=>item.name==='Hall cabinet')?.turns).toBe(1);
  await page.reload();
  await piece.click();
  await expect(piece.locator('..')).toContainText(/131\s*[x×]\s*83 cm/);
  await expect(page.locator('#piece-finish')).toHaveValue('clay');
  await expect(page.locator('#piece-angle')).toHaveText('90°');
  await expect(page.locator('#piece-height')).toHaveValue('77');
  await page.getByRole('button',{name:'3D perspective'}).click();
  await expect(page.locator('#room-perspective canvas')).toBeVisible();
});

test('doors and windows can be positioned, edited, and saved without losing a layout',async({page})=>{
  await page.goto('/?view=room');
  const open=page.getByRole('button',{name:'Walls & openings'});
  const dialog=page.getByRole('dialog',{name:'Walls & openings'});
  const add=dialog.getByRole('button',{name:'Add opening'});
  await open.click();
  await dialog.getByLabel('Offset (cm)',{exact:true}).fill('15');
  await add.click();
  await expect(dialog.locator('#structure-status')).toHaveText('Door added.');
  await dialog.getByLabel('Kind',{exact:true}).selectOption('window');
  await dialog.getByLabel('Offset (cm)',{exact:true}).fill('35');
  await add.click();
  await expect(dialog.locator('#structure-status')).toContainText('overlaps another');
  await dialog.getByLabel('Wall',{exact:true}).selectOption('east');
  await dialog.getByLabel('Opening width (cm)').fill('100');
  await add.click();
  await expect(dialog.locator('#structure-status')).toHaveText('Window added.');
  await dialog.getByLabel('Floor finish').selectOption('tile');
  await dialog.getByLabel('Wall paint').selectOption('sage');
  await dialog.getByLabel('Wall height (cm)').fill('270');
  await dialog.getByRole('button',{name:'Apply finishes'}).click();
  await dialog.getByRole('button',{name:'Done'}).click();
  await expect(page.locator('#room-plan [data-opening="opening-1"]')).toHaveAttribute('data-kind','door');
  await expect(page.locator('#room-plan [data-opening="opening-2"]')).toHaveAttribute('data-kind','window');
  await expect(page.locator('#fit-details')).toContainText('Bed blocks the north door swing');
  await page.getByLabel('Room depth (cm)').fill('110');
  await page.getByRole('button',{name:'Update room'}).click();
  await expect(page.locator('#dimensions-status')).toContainText('before shortening');
  await expect.poll(async()=>(await savedRoom(page))?.floorFinish).toBe('tile');
  await page.reload();
  await expect(page.getByLabel('Room depth (cm)')).toHaveValue('290');
  await open.click();
  await expect(dialog.getByLabel('Floor finish')).toHaveValue('tile');
  await expect(dialog.getByLabel('Wall paint')).toHaveValue('sage');
  await expect(dialog.getByLabel('Wall height (cm)')).toHaveValue('270');
  await dialog.getByRole('button',{name:'Edit Door'}).click();
  await dialog.getByLabel('Wall',{exact:true}).selectOption('south');
  await dialog.getByLabel('Offset (cm)',{exact:true}).fill('220');
  await dialog.getByRole('button',{name:'Update opening'}).click();
  await dialog.getByRole('button',{name:'Done'}).click();
  await expect(page.locator('#room-plan [data-opening="opening-1"]')).toHaveAttribute('data-wall','south');
  await expect(page.locator('#fit-details')).not.toContainText('door swing');
  await page.getByRole('button',{name:'3D perspective'}).click();
  await expect(page.locator('#room-perspective canvas')).toBeVisible();
});

test('gap checks report measured space from selected furniture without altering its position',async({page})=>{
  await page.goto('/?view=room');
  await page.locator('#piece-width').fill('155');
  await page.getByRole('button',{name:'Check gaps'}).click();
  await expect(page.locator('#piece-width')).toHaveValue('155');
  await expect(page.locator('#gap-summary')).toContainText('Desk 45 cm');
  await expect(page.locator('.plan-gaps text')).toHaveCount(4);
  await page.getByLabel('Target gap (cm)').fill('40');
  await expect(page.locator('#gap-summary')).not.toContainText('Desk 45 cm');
  await expect(page.getByLabel('Left offset (cm)')).toHaveValue('15');
});

test('a stale tab cannot overwrite another tab’s saved room',async({page,context})=>{
  const other=await context.newPage();
  await page.goto('/?view=room');
  await other.goto('/?view=room');
  await page.getByLabel('Name',{exact:true}).fill('Renamed bed');
  await page.getByRole('button',{name:'Apply placement'}).click();
  await expect(page.locator('#room-storage')).toHaveText('Saved in this browser.');
  await other.getByRole('button',{name:'Desk',exact:true}).click();
  await other.getByLabel('Name',{exact:true}).fill('Stale desk');
  await other.getByRole('button',{name:'Apply placement'}).click();
  await expect(other.locator('#room-storage')).toContainText('Your edits here were not saved');
  await expect(other.getByLabel('Name',{exact:true})).toHaveValue('Stale desk');
  await page.reload();
  await expect(page.getByRole('button',{name:'Renamed bed',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Desk',exact:true})).toBeVisible();
});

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
  await expect.poll(async()=>(await savedRoom(page))?.width).toBe(300);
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
