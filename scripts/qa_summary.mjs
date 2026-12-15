// Aggregate final QA evidence into results/qa_summary.json.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(path.join(root, p), 'utf8');
const py = rd('qa/final-pytest.txt').match(/(\d+) passed(?:, (\d+) failed)?/);
const node = rd('qa/final-node-tests.txt');
const e2e = JSON.parse(rd('qa/e2e-M2-M3-M4-M5.json'));
const m1 = JSON.parse(rd('results/m1_validation.json'));
const build = JSON.parse(rd('dist/BUILD_INFO.json'));
const byGate = {};
for (const r of e2e.results) { byGate[r.gate] ??= { passed: 0, failed: 0 }; byGate[r.gate][r.ok ? 'passed' : 'failed']++; }
const summary = {
  generated: new Date().toISOString(),
  pytest: { passed: Number(py[1]), failed: Number(py[2] || 0) },
  node_unit: { passed: Number(node.match(/ℹ pass (\d+)/)[1]), failed: Number(node.match(/ℹ fail (\d+)/)[1]) },
  browser_e2e: { passed: e2e.passed, failed: e2e.failed, by_gate: byGate, chromium: e2e.chromium },
  data_validation: { ...m1.method_sensitivity, frame_years: m1.frame_years.length },
  bundle: { bytes: statSync(path.join(root, 'dist/index.html')).size, sha256: build.sha256, three: build.three },
  pending: ['M6 external validation: novice teach-back (≥4/5 unaided), professor review, logged corrections'],
};
writeFileSync(path.join(root, 'results/qa_summary.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify({ pytest: summary.pytest, node_unit: summary.node_unit, e2e: { passed: e2e.passed, failed: e2e.failed, byGate }, bundle: summary.bundle }, null, 1));
