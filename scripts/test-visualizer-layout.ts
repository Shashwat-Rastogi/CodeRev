/** Draws every step of every visualiser and checks the markup and the tutor's request limits. */
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VisualizerScene } from '../components/problems/VisualizerScene';
import { lessons } from '../lib/visualizers/lessons';

const problems: string[] = [];
let drawn = 0;
for (const lesson of lessons) {
  lesson.run(lesson.sample).frames.forEach((frame, index) => {
    const html = renderToStaticMarkup(React.createElement(VisualizerScene, { frame }));
    drawn += 1;
    if (!html.includes('<svg') || /NaN|Infinity|undefined|\[object/.test(html)) problems.push(`${lesson.slug} step ${index + 1} does not draw cleanly`);
    const [left, , width, height] = (html.match(/<svg viewBox="([-\d. ]+)"/)?.[1] ?? '').split(' ').map(Number);
    if (!(height > 0 && height <= 420)) problems.push(`${lesson.slug} step ${index + 1} is ${height} units tall`);
    if (!(width >= 200 && left >= 0 && left + width <= 680.01)) problems.push(`${lesson.slug} step ${index + 1} is cropped wrongly`);
  });
}

const tutor = fs.readFileSync('components/problems/VisualizerTutor.tsx', 'utf8');
const route = fs.readFileSync('app/api/ai/visualizer/route.ts', 'utf8');
if (!tutor.includes('new AbortController()') || !tutor.includes('15_000')) problems.push('The visualizer tutor must bound client-side provider requests.');
if (!tutor.includes('newMessages.slice(-20)')) problems.push('The visualizer tutor must stay under the server message limit.');
if (!route.includes('timeoutMs: 12_000') || !route.includes('fallbackText:')) problems.push('The visualizer API must provide bounded provider fallback behavior.');

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Visualizer rendering: ${drawn} steps of ${lessons.length} visualisers draw cleanly.`);
