import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const config = fs.readFileSync('config.js', 'utf8');
const storage = fs.readFileSync('storage.js', 'utf8');
const game = fs.readFileSync('game.js', 'utf8');

function setup() {
  const memory = new Map();

  const ctx = vm.createContext({
    console,
    localStorage: {
      getItem: k => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: k => memory.delete(k)
    }
  });

  vm.runInContext(config, ctx);
  vm.runInContext(storage, ctx);

  const initial = game.slice(
    0, game.indexOf('function formatNumber(')
  );

  vm.runInContext(initial, ctx);

  return ctx;
}

function run(code) {
  return vm.runInContext(code, setup());
}

const tests = [
  ['T01', 'JavaScript syntax', () => {
    for (const source of [config, storage, game]) {
      new vm.Script(source);
    }
  }],

  ['T02', 'Initial state', () => {
    assert.equal(run('state.totalData'), 0);
    assert.equal(run('state.level'), 1);
    assert.equal(run('state.money'), 0);
  }],

  ['T03', 'Save and load', () => {
    assert.equal(run(`
      state.money = 500;
      STORAGE.save(state) &&
      STORAGE.load().record.state.money === 500
    `), true);
  }],

  ['T04', 'Backup creation', () => {
    assert.equal(run(`
      state.money = 100;
      STORAGE.save(state);
      state.money = 200;
      STORAGE.save(state);
      STORAGE.read(CONFIG.storage.backupKey).state.money === 100
    `), true);
  }],

  ['T05', 'Corrupted primary recovery', () => {
    assert.equal(run(`
      STORAGE.save(state);
      STORAGE.save(state);
      localStorage.setItem(CONFIG.storage.key, '{broken');
      STORAGE.load().recovered === true
    `), true);
  }],

  ['T06', 'Negative value rejection', () => {
    assert.equal(run(`
      state.money = -1;
      STORAGE.save(state)
    `), false);
  }],

  ['T07', 'Invalid inventory rejection', () => {
    assert.equal(run(`
      state.servers.linux = -1;
      STORAGE.save(state)
    `), false);
  }],

  ['T08', 'Future timestamp rejection', () => {
    assert.equal(run(`
      STORAGE.validate({
        version: CONFIG.version,
        savedAt: Date.now() + 86400000,
        state
      })
    `), false);
  }],

  ['T09', 'Test mode isolation', () => {
    assert.equal(run(`
      state.testMode = true;
      STORAGE.save(state)
    `), false);
  }],

  ['T10', 'Offline production limits', () => {
    assert.equal(run(`
      CONFIG.timing.maxOfflineSeconds === 7200 &&
      CONFIG.timing.offlineEfficiency === 0.5
    `), true);
  }]
];

let passed = 0;

for (const [id, name, test] of tests) {
  try {
    test();
    passed++;
    console.log('PASS', id, name);
  } catch (error) {
    console.log('FAIL', id, name, error.message);
  }
}

console.log('RESULT:', passed + '/' + tests.length);

process.exitCode = passed === tests.length ? 0 : 1;
