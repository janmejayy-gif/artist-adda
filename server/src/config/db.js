import mongoose from 'mongoose';
import env from './env.js';

mongoose.set('strictQuery', true);

/**
 * Connect to MongoDB. `dbNameOverride` is used by the test suite so a run
 * never touches the development database.
 */
export async function connectDatabase(uri = env.mongoUri, options = {}) {
  mongoose.connection.on('error', (error) => {
    // eslint-disable-next-line no-console
    console.error('[db] connection error:', error.message);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    ...options,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.connection.close();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export default connectDatabase;
