import mongoose from 'mongoose';

const credentialSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['LOGIN', 'HOSTING', 'DATABASE', 'API_KEY', 'REPO', 'DOMAIN', 'OTHER'],
      default: 'LOGIN',
    },
    url: { type: String, trim: true, default: '' },
    username: { type: String, trim: true, default: '' },
    // AES-256-GCM ciphertext. Never serialized to clients except via the reveal endpoint.
    secretEnc: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const freelanceProjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    client: { type: String, trim: true, default: '' },
    clientEmail: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['PROPOSAL', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'],
      default: 'ACTIVE',
    },
    budget: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'INR' },
    startDate: { type: Date },
    dueDate: { type: Date },
    repoUrl: { type: String, trim: true, default: '' },
    liveUrl: { type: String, trim: true, default: '' },
    notes: { type: String, default: '' },
    credentials: { type: [credentialSchema], default: [] },
  },
  { timestamps: true }
);

export const FreelanceProject = mongoose.model('FreelanceProject', freelanceProjectSchema);

