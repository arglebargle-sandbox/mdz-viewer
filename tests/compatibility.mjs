import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';

const archive=pages=>Buffer.from(zipSync(Object.fromEntries(Object.entries(pages)
  .map(([path,text])=>[path,strToU8(text)])))).toString('base64');

export async function compatibility({page,frame,at,open,exists,fixture}) {
  await open(fixture('Orbit-Notes.mdz'));
  await exists('h1:text("A clock in the sky")');
  await exists('.formula.display .katex-html');
  assert.equal(await at('.metadata:not([open])').count(),1);
  assert.match(await at('.metadata').textContent(),/tags: \[orbits, physics\]/);
  assert.equal(await at('article mark').textContent(),'about 2.83 times as long');
  assert.equal(await at('article .formula.invalid').count(),0);
  assert.equal(await at('aside.callout[data-kind=tip]').count(),1);
  assert.equal(await at('details.callout:not([open])').count(),1);
  assert.equal(await at('.embed details[open]').count(),1);
  assert.equal(await at('.embed h2').textContent(),'What counts as radius');
  assert.doesNotMatch(await at('.embed').textContent(),/Try another orbit/);
  const fonts=await frame.evaluate(async()=>{
    await document.fonts.ready;
    return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family);
  });
  assert.ok(fonts.some(name=>name.includes('KaTeX_Main')),fonts.join());
  await page.screenshot({path:'test-results/orbit.png'});
  await page.setViewportSize({width:335,height:840});
  assert.ok(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'test-results/orbit-narrow.png'});
  await page.setViewportSize({width:760,height:920});
  const ref=at('sup a').first();
  await ref.hover();
  await exists('.footnote-card');
  assert.match(await at('.footnote-card').textContent(),/square root of eight/);
  const y=await frame.evaluate(()=>scrollY);
  await ref.click();
  assert.equal(await frame.evaluate(()=>scrollY),y);
  await page.keyboard.press('Escape');
  assert.ok(await at('.footnote-card').isHidden());
  assert.ok(await at('#back').isDisabled());
  await at('article details.callout summary').first().click();
  await at('.embed a:text-is("glossary")').click();
  await exists('h1:text-is("Glossary")');
  await at('#back').click();
  await exists('h1:text("A clock in the sky")');
  assert.equal(await at('details.callout[open]').count(),2);
  await at('article a:text-is("another example")').click();
  await exists('h1:text-is("Orbit basics")');
  assert.equal(await at('#name').textContent(),'notes/Orbit basics.md');
  await at('article a:text-is("Back to the question")').click();
  await exists('h1:text("A clock in the sky")');
  await at('#find').click();
  await at('#query').fill('centripetal');
  await exists('#results button');
  await at('#results button').first().click();
  await exists('.callout[open] mark.match');
  console.log('PASS  Offline KaTeX, YAML, highlights, callout states, footnote preview, section embeds, relative links and search');

  await open(archive({
    'index.md':'# Bounds\n\n![[A]]\n\n![[Cycle]]\n\n![[Empty#Absent]]\n\n[[Duplicate]] [[../A]] [[Nope]]',
    'A.md':'![[B]]','B.md':'![[C]]','C.md':'![[D]]','D.md':'Beyond depth',
    'Cycle.md':'![[index]]','Empty.md':'# Other','one/Duplicate.md':'One','two/Duplicate.md':'Two'
  }));
  await exists('h1:text-is("Bounds")');
  const body=await at('article').innerText();
  for(const message of ['Nesting limit reached','Circular embed','Section unavailable']) assert.ok(body.includes(message),body);
  assert.doesNotMatch(body,/Beyond depth/);
  assert.equal(await at('[title="Ambiguous page name"]').count(),1);
  assert.equal(await at('[title="Page unavailable"]').count(),2);
  await open(archive({'index.md':'# Budget\n\n'+'![[Leaf]]\n\n'.repeat(26),'Leaf.md':'A small leaf'}));
  await exists('h1:text-is("Budget")');
  assert.equal(await at('.embed p').count(),24);
  assert.equal(await at('.embed .missing').count(),2);
  console.log('PASS  Embed bounds, ambiguous names, traversal, cycles and missing targets');

  const hostile=String.raw`---
key: <img src="https://example.invalid/injection">
---
# Literal examples

$2.50 and $7.00, a real $x_1 + y_2$, invalid $\badcommand{x}$ and $\href{https://example.invalid}{test}$.

> [!warning]- **Read first**
> Nest
>
> > [!tip] Inside
> > Example

`+'~~~md\n[[Literal]] ==No== $x$ ![[index]]\n~~~\n\n`==Inline== $x$ [[A]]`';
  await open(archive({'index.md':hostile}));
  await exists('h1:text-is("Literal examples")');
  assert.equal(await at('.metadata img,article .formula a, article .formula img').count(),0);
  assert.equal(await at('.callout .callout[data-kind=tip]').count(),1);
  assert.equal(await at('summary strong').textContent(),'Read first');
  assert.equal(await at('.formula .katex').count(),1);
  assert.equal(await at('.formula.invalid').count(),2);
  assert.match(await at('article p').first().innerText(),/\$2.50 and \$7.00/);
  assert.match(await at('pre code').first().textContent(),/\[\[Literal\]\] ==No== \$x\$ !\[\[index\]\]/);
  assert.equal(await at('article .embed,article mark,article code .formula').count(),0);
  console.log('PASS  Literal code, currency, nested callouts, untrusted math, raw metadata and malformed TeX');
  await open(archive({'index.md':'# Mixed markup\n\n==**Bold** $x$== and ==[[Target|a link]]==. ![An $x$](missing.png)','Target.md':'# Target'}));
  await exists('h1:text-is("Mixed markup")');
  assert.equal(await at('article mark strong').textContent(),'Bold');
  assert.equal(await at('article mark .katex').count(),1);
  assert.equal(await at('article mark a').textContent(),'a link');
  assert.match(await at('article .missing').textContent(),/An \$x\$/);
  assert.doesNotMatch(await at('article').textContent(),/MDZM\d/);
}
