#!/usr/bin/env node
/**
 * complete-stage.js <stage> [nextStage] [agentName]
 * Marca un stage como done y avanza el workflow.
 * Uso: node .agents/scripts/complete-stage.js spec auto-implement "/spec"
 */
const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', 'memory', 'workflow-state.json');
const [, , stage, nextStage, agentName] = process.argv;

if (!stage) {
  console.error('Uso: complete-stage.js <stage> [nextStage] [agentName]');
  process.exit(1);
}

let state;
try {
  state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
} catch {
  console.error('No se pudo leer workflow-state.json — ejecuta new-feature.js primero');
  process.exit(1);
}

if (!state.stages[stage]) {
  console.error(`Stage desconocido: ${stage}`);
  process.exit(1);
}

state.stages[stage].status = 'done';
state.stages[stage].completedAt = new Date().toISOString();
state.lastAgent = agentName || stage;
state.lastUpdated = new Date().toISOString();
if (nextStage) state.currentStage = nextStage;

fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
console.log(`✅ Stage "${stage}" done. Siguiente: ${nextStage || 'fin'}`);
