import fs from 'node:fs';

/** Encode interleaved Float32 samples (-1..1) as a 16-bit PCM WAV. */
export function writeWavFloat(
  path: string,
  channels: Float32Array[],
  sampleRate: number,
): void {
  const numChannels = channels.length;
  const frames = channels[0].length;
  const dataSize = frames * numChannels * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * 2, 28); // byte rate
  buf.writeUInt16LE(numChannels * 2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const v = Math.max(-1, Math.min(1, channels[ch][i]));
      buf.writeInt16LE(Math.round(v * 32767), offset);
      offset += 2;
    }
  }
  fs.writeFileSync(path, buf);
}

/** Write raw little-endian s16 mono/stereo PCM (e.g. from ElevenLabs) as WAV. */
export function writeWavFromS16(
  path: string,
  pcm: Buffer,
  sampleRate: number,
  numChannels = 1,
): void {
  const dataSize = pcm.length;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * 2, 28);
  buf.writeUInt16LE(numChannels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  pcm.copy(buf, 44);
  fs.writeFileSync(path, buf);
}

/**
 * Parse a WAV file and return duration in seconds.
 * Scans RIFF chunks rather than assuming a fixed header layout.
 */
export function wavDurationSeconds(path: string): number {
  const buf = fs.readFileSync(path);
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error(`Not a RIFF file: ${path}`);
  }
  let offset = 12;
  let byteRate = 0;
  let blockAlign = 0;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ') {
      byteRate = buf.readUInt32LE(offset + 12);
      blockAlign = buf.readUInt16LE(offset + 20);
    } else if (id === 'data') {
      dataSize = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (byteRate > 0) return dataSize / byteRate;
  if (blockAlign > 0) return dataSize / blockAlign / 60; // unreachable fallback
  throw new Error('WAV missing fmt/data chunks');
}

export function fileSizeBytes(path: string): number {
  try {
    return fs.statSync(path).size;
  } catch {
    return 0;
  }
}
