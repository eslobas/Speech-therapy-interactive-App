process.env.JWT_SECRET = 'segredo-de-teste';

const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const Mission = require('../src/models/Mission.model');

let mongo;
let server;
let base;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // índices únicos
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
});

async function api(method, url, { token, ...body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: method === 'GET' ? undefined : JSON.stringify(body)
  });
  return { status: res.status, body: await res.json() };
}

const therapist = async (name = 'Ana') => (await api('POST', '/auth/therapist/register', {
  name, email: `${name}@teste.pt`, password: 'password1'
})).body;

const patient = (name, therapistCode) => api('POST', '/auth/patient/register', {
  name, email: `${name}@teste.pt`, password: 'password1', age: 7, therapistCode
});

const mission = () => Mission.create({
  title: 'Sons', description: 'Treinar o s', type: 'articular_sons', difficulty: 1, targetSounds: ['s']
});

const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

test('vários pacientes registam-se com o código do mesmo terapeuta', async () => {
  const t = await therapist();
  assert.equal((await patient('Rui', t.user.therapistCode)).status, 201);
  assert.equal((await patient('Eva', t.user.therapistCode.toLowerCase())).status, 201);
  assert.equal((await patient('Leo', 'ERRADO')).status, 400);
  assert.equal((await api('GET', '/therapist/patients', t)).body.length, 2);
});

test('o hash da password nunca sai na API', async () => {
  const t = await therapist();
  const { body: p } = await patient('Rui', t.user.therapistCode);
  for (const url of ['/therapist/patients', `/therapist/patients/${p.user.id}/progress`, '/auth/profile']) {
    const { status, body } = await api('GET', url, t);
    assert.equal(status, 200, url);
    assert.ok(!JSON.stringify(body).includes('password'), url);
  }
});

test('login: aceita credenciais certas e recusa erradas ou operadores Mongo', async () => {
  await therapist();
  const login = (email, password) => api('POST', '/auth/login', { email, password });
  assert.equal((await login('ANA@teste.pt', 'password1')).status, 200);
  assert.equal((await login('ana@teste.pt', 'errada')).status, 401);
  assert.equal((await login({ $ne: null }, 'password1')).status, 400);
});

test('missão: iniciar, falhar, repetir e concluir', async () => {
  const t = await therapist();
  const { body: { token } } = await patient('Rui', t.user.therapistCode);
  const missionId = (await mission()).id;

  assert.equal((await api('POST', '/missions/start', { token, missionId })).body.progress.attempts, 0);
  assert.equal((await api('POST', '/missions/submit', { token, missionId, score: 40 })).body.progress.status, 'failed');
  assert.equal((await api('POST', '/missions/start', { token, missionId })).body.progress.status, 'in_progress');
  const { body: { progress } } = await api('POST', '/missions/submit', { token, missionId, score: 80, timeSpent: 60 });
  assert.equal(progress.status, 'completed');
  assert.equal(progress.attempts, 2);
  assert.equal(progress.bestScore, 80);
  assert.equal((await api('POST', '/missions/submit', { token, missionId, score: 150 })).status, 400);

  const { body: [stats] } = await api('GET', '/progress/therapist/stats', t);
  assert.equal(stats.completionRate, 100);
  const { body: [first] } = await api('GET', '/progress/ranking', { token });
  assert.equal(first.name, 'Rui');
  assert.equal(first.rank, 1);
});

test('missão programada para hoje aparece só ao paciente certo', async () => {
  const t = await therapist();
  const rui = (await patient('Rui', t.user.therapistCode)).body;
  const eva = (await patient('Eva', t.user.therapistCode)).body;
  const missionId = (await mission()).id;
  const dados = { missionId, date: today(), patientIds: [rui.user.id] };

  assert.equal((await api('POST', '/missions/schedule', { ...dados, token: t.token })).status, 201);
  assert.equal((await api('GET', '/missions/daily', rui)).body.length, 1);
  assert.equal((await api('GET', '/missions/daily', eva)).body.length, 0);

  const outro = await therapist('Bea');
  assert.equal((await api('POST', '/missions/schedule', { ...dados, token: outro.token })).status, 403);
});

test('filtro por idade inclui missões sem limite de idade', async () => {
  await mission();
  assert.equal((await api('GET', '/missions?age=7')).body.length, 1);
});

test('cada papel só acede às suas rotas', async () => {
  const t = await therapist();
  const { body: p } = await patient('Rui', t.user.therapistCode);
  assert.equal((await api('GET', '/therapist/patients')).status, 401);
  assert.equal((await api('GET', '/therapist/patients', p)).status, 403);
  const outro = await therapist('Bea');
  assert.equal((await api('GET', `/therapist/patients/${p.user.id}/progress`, outro)).status, 403);
});
