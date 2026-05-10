const fs      = require('fs');
const path    = require('path');
const express = require('express');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const dbPromise    = require('./db');
const userResolver = require('./userResolver');

const app    = express();
const port   = 5000;
const schema = buildSchema(fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8'));

app.use(express.json());

// ── Root info ────────────────────────────────────────────────────
app.get('/', (req, res) => res.json({
  message: 'REST API + GraphQL with RxDB',
  rest: {
    users:   { list: 'GET /users', one: 'GET /users/:id', create: 'POST /users', update: 'PUT /users/:id', delete: 'DELETE /users/:id' },
    devices: { list: 'GET /devices', byUser: 'GET /devices?userId=<id>', one: 'GET /devices/:id', create: 'POST /devices', update: 'PUT /devices/:id', delete: 'DELETE /devices/:id' }
  },
  graphql: 'POST /graphql'
}));

// ── GraphQL ───────────────────────────────────────────────────────
app.all('/graphql', createHandler({ schema, rootValue: userResolver }));

// ── USER routes ──────────────────────────────────────────────────
app.get('/users', async (req, res) => {
  const { users } = await dbPromise;
  res.json((await users.find().exec()).map(d => d.toJSON()));
});

app.get('/users/:id', async (req, res) => {
  const { users } = await dbPromise;
  const doc = await users.findOne(req.params.id).exec();
  if (!doc) return res.status(404).json({ error: 'User not found' });
  res.json(doc.toJSON());
});

app.post('/users', async (req, res) => {
  try {
    res.status(201).json(await userResolver.addUser(req.body));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.put('/users/:id', async (req, res) => {
  try {
    const updated = await userResolver.updateUser({ id: req.params.id, ...req.body });
    if (!updated) return res.status(404).json({ error: 'User not found' });
    res.json(updated);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete('/users/:id', async (req, res) => {
  const deleted = await userResolver.deleteUser({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: 'User not found' });
  res.json({ message: 'User and their devices deleted successfully' });
});

// ── DEVICE routes ─────────────────────────────────────────────────
app.get('/devices', async (req, res) => {
  const { devices } = await dbPromise;
  const selector = req.query.userId ? { userId: req.query.userId } : {};
  res.json((await devices.find({ selector }).exec()).map(d => d.toJSON()));
});

app.get('/devices/:id', async (req, res) => {
  const { devices } = await dbPromise;
  const doc = await devices.findOne(req.params.id).exec();
  if (!doc) return res.status(404).json({ error: 'Device not found' });
  res.json(doc.toJSON());
});

app.post('/devices', async (req, res) => {
  try {
    res.status(201).json(await userResolver.addDevice(req.body));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.put('/devices/:id', async (req, res) => {
  try {
    const updated = await userResolver.updateDevice({ id: req.params.id, ...req.body });
    if (!updated) return res.status(404).json({ error: 'Device not found' });
    res.json(updated);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete('/devices/:id', async (req, res) => {
  const deleted = await userResolver.deleteDevice({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: 'Device not found' });
  res.json({ message: 'Device deleted' });
});

// ── Start ─────────────────────────────────────────────────────────
app.listen(port, () => {
  console.log(` Server running at http://localhost:${port}`);
  console.log(` GraphQL at     http://localhost:${port}/graphql`);
});