# Progreso del MVP

- [x] Proyecto creado
- [x] Acuario implementado
- [x] Movimiento implementado
- [x] Squirtle integrado (GLB real, CC-BY-4.0, 81 KB)
- [x] Psyduck integrado (fallback procedural — GLB pendiente)
- [x] Gyarados integrado (fallback procedural — GLB pendiente)
- [x] Selección implementada
- [x] Detalle implementado
- [x] Responsive validado (Playwright desktop 1440×900 + Pixel 7)
- [x] PWA validada (manifest + service worker en e2e)
- [x] Build exitoso (`npm run check`)
- [ ] Deployment realizado (pendiente: conectar repo a Vercel)

## Pipeline de agentes

- [x] `.claude/skills/`: /spec → /auto-implement → /quality-runner
- [x] `.agents/scripts/`: new-feature, complete-stage, check-next-step, capture-evidence
- [x] e2e Playwright: 12 tests (desktop + mobile)
