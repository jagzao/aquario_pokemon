#!/usr/bin/env node
/**
 * new-feature.js <slug>
 * Inicializa workflow-state.json para un nuevo feature.
 * Pipeline: spec → auto-implement → quality-runner → done
 */
const fs = require('fs');
const path = require('path');

const slug = process.argv[2];
if (!slug) {
  console.error('Uso: new-feature.js <slug>');
  process.exit(1);
}

const memDir = path.join(__dirname, '..', 'memory');
fs.mkdirSync(path.join(memDir, 'tasks'), { recursive: true });

const state = {
  currentFeature: slug,
  currentStage: 'spec',
  lastAgent: null,
  lastUpdated: new Date().toISOString(),
  blockers: [],
  humanApprovalRequired: false,
  stages: {
    spec: { status: 'pending', completedAt: null },
    'auto-implement': { status: 'pending', completedAt: null },
    'quality-runner': { status: 'pending', completedAt: null },
  },
};

fs.writeFileSync(path.join(memDir, 'workflow-state.json'), JSON.stringify(state, null, 2), 'utf8');
console.log(`✅ Workflow iniciado para "${slug}". Stage actual: spec → /spec`);
