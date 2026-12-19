import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { decryptSecret, encryptSecret, hashToken } from '../src/utils/crypto.js';

describe('Environment validation and cryptography utilities', () => {
  it('fails fast when required environment variables are missing', () => {
    expect(() => parseEnv({ NODE_ENV: 'development' })).toThrow('Invalid environment configuration');
  });

  it('encrypts and decrypts sensitive strings with AES-256-GCM', () => {
    const secret = 'rzp_test_secret_key_12345';
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it('produces deterministic SHA-256 token hashes', () => {
    const hashA = hashToken('sample-token');
    const hashB = hashToken('sample-token');
    expect(hashA).toBe(hashB);
    expect(hashA).toHaveLength(64);
  });
});
