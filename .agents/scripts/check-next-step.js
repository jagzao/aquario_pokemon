#!/usr/bin/env node
/** Muestra el estado del workflow y el siguiente paso. */
const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', 'memory', 'workflow-state.json');

let state;
try {
  state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
} catch {
  console.log('Sin workflow activo. Inicia uno: node .agents/scripts/new-feature.js <slug>');
  process.exit(0);
}

const NEXT = {
  spec: '/spec',
  'auto-implement': '/auto-implement',
  'quality-runner': '/quality-runner',
};

console.log(`Feature: ${state.currentFeature}`);
console.log(`Stage actual: ${state.currentStage}`);
for (const [name, s] of Object.entries(state.stages)) {
  console.log(`  ${s.status === 'done' ? '✅' : '⬜'} ${name}`);
}
if (state.blockers.length) {
  console.log(`⛔ Blockers: ${state.blockers.join(' | ')}`);
}
console.log(`▶ Siguiente: ${NEXT[state.currentStage] || 'pipeline completo 🎉'}`);
