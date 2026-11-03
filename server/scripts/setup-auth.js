#!/usr/bin/env node
/**
 * One-time owner setup. Writes AUTH_EMAIL, AUTH_PASSWORD_HASH, AUTH_SECRET and
 * VAULT_KEY into the workspace-root .env (keys already present are replaced).
 *
 * Usage:  npm run auth:setup --prefix server
 * NOTE: VAULT_KEY encrypts stored credentials. Back it up: losing it makes them unrecoverable.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { hashPassword } from '../src/utils/security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../.env');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((r) => rl.question(q, r));

// Mute echo while typing the password.
rl._writeToOutput = function (s) {
  if (rl.muted) return;
  rl.output.write(s);
};

const email = (await ask('Owner email: ')).trim().toLowerCase();
rl.muted = true;
const password = await ask('Password (min 12 chars): ');
console.log();
const confirm = await ask('Confirm password: ');
console.log();
rl.close();

if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Invalid email');
if (password.length < 12) throw new Error('Password must be at least 12 characters');
if (password !== confirm) throw new Error('Passwords do not match');

let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const existing = (k) => env.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1];
const set = (k, v) => {
  const line = `${k}=${v}`;
  env = new RegExp(`^${k}=`, 'm').test(env)
    ? env.replace(new RegExp(`^${k}=.*$`, 'm'), () => line)
    : `${env.replace(/\n*$/, '\n')}${line}\n`;
};

set('AUTH_EMAIL', email);
// scrypt hash contains "$" only as separators; safe for dotenv (no expansion in dotenv v16).
set('AUTH_PASSWORD_HASH', hashPassword(password));
if (!existing('AUTH_SECRET')) set('AUTH_SECRET', crypto.randomBytes(48).toString('base64url'));
if (!existing('VAULT_KEY')) set('VAULT_KEY', crypto.randomBytes(48).toString('base64url'));

fs.writeFileSync(envPath, env, { mode: 0o600 });
console.log(`\nSaved to ${envPath}. Restart the server. Back up VAULT_KEY somewhere safe.`);

