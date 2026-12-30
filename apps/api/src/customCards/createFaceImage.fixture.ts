type Params = { seed?: number; width?: number; height?: number; padding?: number };

export function createFaceImage({ seed = 0, width = 720, height = 1008, padding = 0 }: Params = {}): Buffer {
  const frame = Buffer.from([0xff, 0xc0, 0, 11, 8, 0, 0, 0, 0, 1, 1, 0x11, 0]);
  frame.writeUInt16BE(height, 5);
  frame.writeUInt16BE(width, 7);
  const scan = Buffer.from([0xff, 0xda, 0, 2, seed >> 8, seed & 0xff]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), frame, scan, Buffer.alloc(padding), Buffer.from([0xff, 0xd9])]);
}
