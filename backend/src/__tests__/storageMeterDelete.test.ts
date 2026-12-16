import { describe, it, expect } from 'vitest';
import { storageBytesCounted } from '../routes/resumeController.js';

const SHA = 'a'.repeat(64);

describe('storageBytesCounted (what a delete gives back to the storage meter)', () => {
  it('returns the size for resumes whose upload was counted at /complete', () => {
    for (const status of ['UPLOADED', 'EXTRACTING', 'OCR_PROCESSING', 'PARSED']) {
      expect(storageBytesCounted({ status, sizeBytes: 1000, sha256: SHA })).toBe(1000);
    }
    // Parsing failed after /complete had already counted the bytes
    expect(storageBytesCounted({ status: 'FAILED', sizeBytes: 1000, sha256: SHA })).toBe(1000);
    // Older rows without sha256 keep the old behaviour
    expect(storageBytesCounted({ status: 'PARSED', sizeBytes: 1000 })).toBe(1000);
  });

  it('returns 0 for resumes that never counted', () => {
    expect(storageBytesCounted({ status: 'UPLOAD_PENDING', sizeBytes: 1000 })).toBe(0);
    // Rejected at /complete (too large, wrong file type, over quota): no sha256 was written
    expect(storageBytesCounted({ status: 'FAILED', sizeBytes: 1000, sha256: null })).toBe(0);
    expect(storageBytesCounted({ status: 'FAILED', sizeBytes: 1000 })).toBe(0);
    expect(storageBytesCounted({ status: 'PARSED', sizeBytes: 0, sha256: SHA })).toBe(0);
    expect(storageBytesCounted({ status: 'PARSED', sizeBytes: null, sha256: SHA })).toBe(0);
  });
});
