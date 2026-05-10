const dbPromise = require('./db');

function toJson(doc) { return doc ? doc.toJSON() : null; }

async function ensureUniqueEmail(users, email, excludedId = null) {
  const existing = await users.findOne({ selector: { email } }).exec();
  if (existing && existing.primary !== excludedId)
    throw new Error('Email address already in use');
}

module.exports = {
  // ── USER queries ──────────────────────────────────────────────
  user: async ({ id }) => {
    const { users } = await dbPromise;
    return toJson(await users.findOne(id).exec());
  },
  users: async () => {
    const { users } = await dbPromise;
    return (await users.find().exec()).map(d => d.toJSON());
  },

  // ── USER mutations ────────────────────────────────────────────
  addUser: async ({ name, email, password }) => {
    const { users, persistUsers, createId } = await dbPromise;
    await ensureUniqueEmail(users, email);
    const doc = await users.insert({ id: createId(), name, email, password });
    await persistUsers();
    return doc.toJSON();
  },
  updateUser: async ({ id, name, email, password }) => {
    const { users, persistUsers } = await dbPromise;
    const doc = await users.findOne(id).exec();
    if (!doc) return null;
    await ensureUniqueEmail(users, email, id);
    const updated = await doc.incrementalPatch({ name, email, password });
    await persistUsers();
    return updated.toJSON();
  },
  deleteUser: async ({ id }) => {
    const { users, devices, persistUsers, persistDevices } = await dbPromise;
    const doc = await users.findOne(id).exec();
    if (!doc) return false;
    // cascade delete devices
    const userDevices = await devices.find({ selector: { userId: id } }).exec();
    for (const d of userDevices) await d.remove();
    await doc.remove();
    await persistUsers();
    await persistDevices();
    return true;
  },

  // ── DEVICE queries ────────────────────────────────────────────
  device: async ({ id }) => {
    const { devices } = await dbPromise;
    return toJson(await devices.findOne(id).exec());
  },
  devices: async () => {
    const { devices } = await dbPromise;
    return (await devices.find().exec()).map(d => d.toJSON());
  },
  devicesByUser: async ({ userId }) => {
    const { devices } = await dbPromise;
    return (await devices.find({ selector: { userId } }).exec()).map(d => d.toJSON());
  },

  // ── DEVICE mutations ──────────────────────────────────────────
  addDevice: async ({ userId, name, type, serialNumber, status }) => {
    const { users, devices, persistDevices, createId } = await dbPromise;
    const userDoc = await users.findOne(userId).exec();
    if (!userDoc) throw new Error('User not found — a device must belong to an existing user');
    const validTypes   = ['laptop', 'smartphone', 'tablet', 'server'];
    const validStatus  = ['active', 'inactive', 'maintenance'];
    if (!validTypes.includes(type))   throw new Error(`Invalid type. Must be one of: ${validTypes.join(', ')}`);
    if (!validStatus.includes(status)) throw new Error(`Invalid status. Must be one of: ${validStatus.join(', ')}`);
    const doc = await devices.insert({ id: createId(), userId, name, type, serialNumber, status });
    await persistDevices();
    return doc.toJSON();
  },
  updateDevice: async ({ id, name, type, serialNumber, status }) => {
    const { devices, persistDevices } = await dbPromise;
    const doc = await devices.findOne(id).exec();
    if (!doc) return null;
    const patch = {};
    if (name !== undefined)         patch.name = name;
    if (type !== undefined)         patch.type = type;
    if (serialNumber !== undefined) patch.serialNumber = serialNumber;
    if (status !== undefined)       patch.status = status;
    const updated = await doc.incrementalPatch(patch);
    await persistDevices();
    return updated.toJSON();
  },
  deleteDevice: async ({ id }) => {
    const { devices, persistDevices } = await dbPromise;
    const doc = await devices.findOne(id).exec();
    if (!doc) return false;
    await doc.remove();
    await persistDevices();
    return true;
  }
};
