import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const { importLearningRoadmaps } = await import('../src/services/learningImporter.js');

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/job_mailer');
const res = await importLearningRoadmaps();
console.log('Imported:', res);
await mongoose.disconnect();

