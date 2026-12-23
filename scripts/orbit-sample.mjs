import {zipSync,strToU8} from 'fflate';
import {writeFileSync} from 'node:fs';

const pages={
  'index.md':String.raw`---
title: A clock in the sky
tags: [orbits, physics]
units: SI
---
# A clock in the sky

Double the radius of a circular orbit. Does the satellite take twice as long to return? The answer is ==about 2.83 times as long==.[^ratio]

> [!tip] Follow the calculation
> Keep the central mass $M$ fixed. The orbital period $T$ grows faster than the radius $r$.

$$
T = 2\pi\sqrt{\frac{r^3}{GM}}
$$

> [!note]- Show the derivation
> Gravity supplies the centripetal force. Substituting $v = 2\pi r/T$ into $v^2/r = GM/r^2$ gives the period above.

## From the notebook

![[Orbit basics#What counts as radius]]

See [[Orbit basics#Try another orbit|another example]] or open the [[Glossary]].

[^ratio]: The period scales as the radius to the power of three halves. Doubling the radius multiplies the period by the square root of eight.
`,
  'notes/Orbit basics.md':String.raw`# Orbit basics

## What counts as radius

Measure from the **center** of the planet. Add the planet's radius to the satellite's altitude to get $r$.

> [!warning]+ Check your units
> Use meters for both distances. See the [glossary](../Glossary.md#units).

## Try another orbit

For a radius four times larger, the ratio is $4^{3/2} = 8$. The satellite takes eight times as long to return.

[[index|Back to the question]]
`,
  'Glossary.md':String.raw`# Glossary

## Units

| Symbol | Meaning | Unit |
| --- | --- | --- |
| $r$ | Radius from the center | meters |
| $T$ | Orbital period | seconds |
| $M$ | Central mass | kilograms |

## Model

These equations assume a circular orbit and a satellite much lighter than the central body.

[[index|Return to the first page]]
`
};
const content=Object.fromEntries(Object.entries(pages).map(([path,text])=>[path,strToU8(text)]));
writeFileSync('Orbit-Notes.mdz',zipSync(content,{mtime:new Date(2026,11,22)}));
