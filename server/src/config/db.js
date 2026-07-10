import mongoose from 'mongoose';
import { env } from './env.js';

// Connect to MongoDB, failing fast and loudly on a bad URI or unreachable host
// so misconfiguration never boots a half-working API (Arch §8).
export async function connectDb() {
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('MongoDB connected');
  } catch (err) {
    console.error(`\n✖ Could not connect to MongoDB: ${err.message}\n`);
    process.exit(1);
  }

  mongoose.connection.on('error', (err) => {
    console.error(`MongoDB connection error: ${err.message}`);
  });

  return mongoose.connection;
}

export default connectDb;
