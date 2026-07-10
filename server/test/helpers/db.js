import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

// In-memory Mongo as a single-node REPLICA SET — required so Mongoose
// transactions (booking engine, T-032) work in tests, per Arch §10.
let replset;

export async function startTestDb() {
  replset = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replset.getUri());
}

export async function stopTestDb() {
  await mongoose.disconnect();
  await replset?.stop();
}

export async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}
