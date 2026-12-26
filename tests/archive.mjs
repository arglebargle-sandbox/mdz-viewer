import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';

const pack=files=>Buffer.from(zipSync(Object.fromEntries(Object.entries(files)
  .map(([name,text])=>[name,strToU8(text)])))).toString('base64');

export async function inspection({page,frame,at,open,exists,fixture}) {
  const click=s=>at(s).click();
  const scan=async()=>{
    await click('#validation-tab');
    await exists('#validation:not([aria-busy]) .archive-result');
    return at('#validation').innerText();
  };
  await open(fixture('Inside-MDZ.mdz'));
  await exists('article h1:text("Inside an MDZ archive")');
  await click('#archive');
  await exists('#overview .archive-stats');
  assert.equal(await at('#archive-name').innerText(),'Example.mdz');
  assert.deepEqual(await at('.archive-stats strong').allTextContents(),['4','2','1']);
  assert.match(await at('#overview').innerText(),/1\.2\.0/);
  assert.equal(await at('#overview .archive-link').innerText(),'index.md');
  await click('#overview summary');
  await exists('#overview pre');
  assert.equal(JSON.parse(await at('#overview pre').textContent()).title,'Inside an MDZ archive');
  await page.keyboard.press('Escape');
  assert.ok(await at('#archive-panel').isHidden());
  assert.ok(await at('#archive').evaluate(el=>el===document.activeElement));
  await click('#archive');
  await page.keyboard.press('ArrowRight');
  await exists('#files input');
  await click('#files summary:has-text("images")');
  await exists('#files img');
  assert.match(await at('#files img').getAttribute('src'),/^data:image\/svg/);
  await at('#files input').fill('CONTENTS');
  assert.equal(await at('#files .archive-file').count(),1);
  assert.equal(await at('#files .archive-link').innerText(),'notes/contents.md');
  assert.match(await scan(),/No issues found/);
  await click('#files-tab');
  await click('#files .archive-link');
  await exists('article h1:text("Archive contents")');
  assert.ok(await at('#archive-panel').isHidden());
  await click('#back');
  await exists('article h1:text("Inside an MDZ archive")');
  console.log('PASS  Archive metadata, raw manifest, tabs, thumbnail, filter, file navigation and history');

  await open(pack({
    'index.md':'# Check references\n\n[Good](sub/page.md#hello-world) [[sub/page#Hello world]]\n\n'+
      '[External](https://example.invalid/) ![blocked](https://example.invalid/blocked.png)\n\n'+
      '[[Twin]] [[Missing]] ![[sub/page#Absent]] [unknown](gone.md)\n\n'+
      '`[literal](no.md)`\n\n~~~md\n[[Ignored]]\n~~~',
    'sub/page.md':'# Hello world\n\n![missing](lost.png) [home](../index.md#check-references)',
    'a/Twin.md':'# A','b/Twin.md':'# B','AGENTS.md':'[ignore](skip.md)',
    'manifest.json':JSON.stringify({spec:{name:'mdzip-spec',version:'1.2.0'},
      title:'<img src="https://example.invalid/x">',entryPoint:'index.md'})
  }));
  await exists('article h1:text("Check references")');
  await page.setViewportSize({width:320,height:625});
  await click('#archive');
  await exists('#overview h2');
  assert.equal(await at('#overview img').count(),0);
  assert.match(await at('#overview h2').textContent(),/^<img/);
  await click('#files-tab');
  assert.equal(await at('#files button:has-text("AGENTS")').count(),0);
  const report=await scan();
  assert.match(report,/5 errors · 1 warning/);
  for(const message of ['4 of 4 pages','Missing link target','Missing image','Missing wiki page',
    'Ambiguous wiki link','Missing section or anchor','Remote image blocked','lost.png','sub/page.md'])
    assert.ok(report.includes(message),message+' in '+report);
  assert.doesNotMatch(report,/Ignored|skip\.md|no\.md|example\.invalid/);
  assert.ok(await frame.evaluate(()=>[document.documentElement,...document.querySelectorAll('#archive-panel,#validation,header')]
    .every(el=>el.scrollWidth<=el.clientWidth)));
  await page.keyboard.press('/');
  assert.ok(await at('#search').isHidden());
  await click('#validation button:text-is("sub/page.md")');
  await exists('article h1:text("Hello world")');
  await page.setViewportSize({width:760,height:920});
  console.log('PASS  Inert metadata, narrow inspector, offline link, wiki, anchor and asset checks with source navigation');

  await open(pack({'manifest.json':'{"entryPoint":"gone.md"}','saved.md':'# Recoverable'}));
  await exists('#status.error');
  await click('#archive');
  await exists('#overview dd:text("Unresolved")');
  assert.match(await scan(),/1 error/);
  await click('#files-tab');
  await click('#files button:text-is("saved.md")');
  await exists('article h1:text("Recoverable")');
  await click('#archive');
  await open(pack({'index.md':'# Replacement'}));
  await exists('article h1:text("Replacement")');
  assert.ok(await at('#archive-panel').isHidden());
  assert.equal(await at('#archive-panel .archive-file').count(),0);
  await click('#archive');
  await exists('#overview .archive-hint');
  assert.match(await scan(),/0 errors · 1 warning/);
  assert.doesNotMatch(await at('#archive-panel').textContent(),/gone\.md|saved\.md/);
  await click('#archive-close');
  await open(pack({'index.md':'# Bounded report\n\n'+Array.from({length:225},(_,i)=>'[x](lost'+i+'.md)').join(' ')}));
  await exists('article h1:text("Bounded report")');
  await click('#archive');
  assert.match(await scan(),/225 errors/);
  assert.equal(await at('.archive-issue').count(),200);
  await click('#archive-close');
  console.log('PASS  Invalid entry point recovery, archive replacement, optional manifest and bounded issue list');
}
