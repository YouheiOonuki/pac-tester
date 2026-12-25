// 隔離用の枠（src/sandbox.html）の「PAC を読み込めませんでした（N 行目）」: 後ろに足した行の番号を出さない: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'sandbox.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace('{{RUNTIME_JSON}}', () => '"var a;\\nvar b;"').replace('{{WORKER_JSON}}', () => '"var c;"');

/** PAC を読み込ませ、Worker が「足した後のファイルの line 行目」で失敗した時の知らせ */
function fail(code, line) {
  const sent = [], on = [];
  let worker, text;
  const parent = { postMessage: (m) => sent.push(m) };
  const w = { parent, addEventListener: (y, f) => on.push(f), setTimeout: () => 0, clearTimeout() {}, console,
    Blob: function (p) { text = p.join(''); }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Worker: function () { worker = this; this.terminate = () => {}; } };
  w.window = w;
  vm.runInNewContext(src, w);
  on[0]({ source: parent, data: { type: 'run', jobId: 1, pacs: [{ key: 'a', code }], urls: [], cfg: {}, msg: { loadFail: '{line}', loadFailLine: '{line}' } } });
  const head = text.slice(0, text.indexOf(code)).split('\n').length - 1, total = text.split('\n').length;
  worker.onerror({ message: 'x', lineno: line === 'end' ? total : head + line });
  return sent.find((m) => m.type === 'load-error').message;
}
test('PAC の行数を超える番号は、PAC の最後の行にする', () => {
  assert.equal(fail('function f(u, h) {\n  if (h) {\n  return "DIRECT";', 'end'), '3');
  assert.equal(fail('a(', 2), '1');
  assert.equal(fail('a\nb(\nc', 2), '2');
  assert.equal(fail('a\nb(\n', 'end'), '3');   // 最後に改行があれば、欄と同じく次の行まで
});
