// One static car from our finished kit, with its pictures inside the GLB.
//   node tools/export-glb.js supra --check
//   node tools/export-glb.js rx7 --kit build/kit/rx7 --out build/export
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const mesh = require('./mesh');
const dds = require('../kit/f40/wheel-material/dds');
const root = path.resolve(__dirname, '..');
const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex');
const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const types = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array };
const align = n => Math.ceil(n / 4) * 4;
const mirror = ([x, y, z]) => [-x, y, z];
const base = name => path.win32.basename(name);
function need(ok, message) { if (!ok) throw new Error(message); }

function png({ w, h, px }) {
  function chunk(tag, data) {
    const b = Buffer.alloc(data.length + 12);
    b.writeUInt32BE(data.length);
    b.write(tag, 4);
    data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, -4)), b.length - 4);
    return b;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header.set([8, 6], 8);
  const stride = 4 * w + 1, rows = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    // Sub keeps long runs of nearly equal colours small, even on the wide paint sheet.
    const start = y * 4 * w, at = y * stride;
    rows[at] = 1;
    rows.set(px.subarray(start, start + 4), at + 1);
    for (let x = 4; x < 4 * w; x++) rows[at + 1 + x] = px[start + x] - px[start + x - 4];
  }
  return Buffer.concat([pngHeader, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function picture(data) {
  let width = data.readUInt32LE(16), level = 0;
  while (width > 4096) { width >>= 1; level++; }
  need(width && data.readUInt32LE(12) && (!level || level < data.readUInt32LE(28)), 'bad DDS size or missing mip');
  const img = dds.read(data, level);
  const { px } = img;
  if (img.kind === 'BC5U') {
    // The painters store the slopes along U and V. The blue channel points out of the surface.
    for (let i = 0; i < px.length; i += 4) {
      const x = px[i] / 127.5 - 1, y = px[i + 1] / 127.5 - 1;
      px[i + 2] = Math.round(127.5 * (1 + Math.sqrt(Math.max(0, 1 - x * x - y * y))));
    }
  }
  return img;
}

function finish({ px }, kind) {
  // The game uses mirror colour and sharpness. GLB uses roughness in green and metal in blue.
  for (let i = 0; i < px.length; i += 4) {
    const shine = (px[i] + px[i + 1] + px[i + 2]) / 3;
    const metal = kind === 'paint' ? 0.18 : kind === 'tyre' ? 0 : Math.min(1, Math.max(0, (shine - 60) / 160));
    px[i + 1] = Math.max(45, 255 - px[i + 3]);
    px[i] = px[i + 3] = 255;
    px[i + 2] = Math.round(255 * metal);
  }
}

function bounds(values, size) {
  const min = Array(size).fill(Infinity), max = Array(size).fill(-Infinity);
  for (let i = 0; i < values.length; i++) {
    const v = values[i], k = i % size;
    need(Number.isFinite(v), 'non-finite value in mesh');
    if (v < min[k]) min[k] = v;
    if (v > max[k]) max[k] = v;
  }
  return { min, max };
}

function attributes(m, accessor) {
  const pos = mesh.read(m, 'position'), normal = mesh.read(m, 'normal');
  const u = mesh.read(m, 'alongU'), v = mesh.read(m, 'alongV');
  const tangent = u && new Float32Array(m.vertexCount * 4);
  need(pos && normal && (!u || v), m.name + ': missing vertex data');
  for (let i = 0; i < pos.length; i += 3) {
    // Reflect X to keep the nose at -Z. A reflection also changes the sign of the tangent frame.
    pos[i] *= -1;
    normal[i] *= -1;
    if (!tangent) continue;
    const x = normal[i], y = normal[i + 1], z = normal[i + 2];
    const a = -u[i], b = u[i + 1], c = u[i + 2];
    const side = (y * c - z * b) * -v[i] + (z * a - x * c) * v[i + 1] + (x * b - y * a) * v[i + 2];
    tangent.set([a, b, c, Math.sign(side)], i / 3 * 4);
  }
  const out = { POSITION: accessor(pos, 'VEC3'), NORMAL: accessor(normal, 'VEC3') };
  if (tangent) out.TANGENT = accessor(tangent, 'VEC4');
  // The sheets and GLB both start at the top left. The third wheel coordinate is for the game.
  const uv = mesh.read(m, 'uv0') || mesh.read(m, 'uvw0')?.filter((_, i) => i % 3 !== 2);
  if (uv) out.TEXCOORD_0 = accessor(uv, 'VEC2');
  const colour = mesh.read(m, 'colour');
  if (colour?.some(c => c !== 255)) {
    for (let i = 0; i < colour.length; i += 4) [colour[i], colour[i + 2]] = [colour[i + 2], colour[i]];
    out.COLOR_0 = accessor(colour, 'VEC4');
  }
  return out;
}

function exportCar(car, dir) {
  function read(file) {
    need(/^[\w.-]+$/.test(file) && !fs.lstatSync(path.join(dir, file)).isSymbolicLink(), 'bad kit file ' + file);
    return fs.readFileSync(path.join(dir, file));
  }
  const kit = JSON.parse(read('parts.json'));
  const gltf = {
    asset: { version: '2.0', generator: 'DriftMod' }, scene: 0, scenes: [{ name: car, nodes: [] }],
    nodes: [], meshes: [], materials: [], textures: [], images: [], accessors: [], bufferViews: [], buffers: []
  };
  const blocks = [], materials = new Map(), textures = new Map();
  let bytes = 0;
  function view(data, target) {
    gltf.bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: data.length, target });
    blocks.push(data, Buffer.alloc(align(data.length) - data.length));
    bytes += align(data.length);
    return gltf.bufferViews.length - 1;
  }
  function accessor(values, type) {
    const size = sizes[type], componentType = values instanceof Float32Array ? 5126 : values instanceof Uint16Array ? 5123 : 5121;
    const bufferView = view(Buffer.from(values.buffer, values.byteOffset, values.byteLength), type === 'SCALAR' ? 34963 : 34962);
    const a = { bufferView, type, componentType, count: values.length / size, ...bounds(values, size) };
    if (componentType === 5121) a.normalized = true;
    gltf.accessors.push(a);
    return gltf.accessors.length - 1;
  }
  function texture(name, make) {
    if (!textures.has(name)) {
      const bufferView = view(png(make()));
      gltf.images.push({ name, bufferView, mimeType: 'image/png' });
      textures.set(name, gltf.textures.push({ source: gltf.images.length - 1 }) - 1);
    }
    return { index: textures.get(name) };
  }
  function sheet(suffix, kind) {
    const file = kit.textures.find(t => t.file && t.file.toLowerCase().endsWith('_' + suffix + '.dds'))?.file;
    need(file, 'missing kit picture ' + suffix);
    return texture(path.parse(file).name, () => {
      const img = picture(read(file));
      if (kind) finish(img, kind);
      return img;
    });
  }
  function material(source) {
    const name = base(source);
    if (materials.has(name)) return materials.get(name);
    const pbr = { metallicFactor: 0, roughnessFactor: 1 };
    const mat = { name, pbrMetallicRoughness: pbr };
    const slot = path.parse(name).name.split('_').at(-1);
    if (slot === 'WINDOWS') {
      // The clear pane and the black border share one material and use different spots on the sheet.
      mat.alphaMode = 'BLEND';
      mat.doubleSided = true;
      pbr.roughnessFactor = 0.12;
      // Leave room on each side of the UVs so filtering keeps the border out of the clear pane.
      pbr.baseColorTexture = texture('glass', () => {
        const px = Buffer.alloc(32);
        px.fill(Buffer.from([64, 82, 91, 78]), 0, 16);
        px.fill(Buffer.from([9, 9, 10, 255]), 16);
        return { w: 8, h: 1, px };
      });
    } else if (slot === 'TREAD') {
      // The sidewall picture has lettering. The game supplies a separate tread pattern.
      pbr.baseColorFactor = [0.009, 0.009, 0.01, 1];
      pbr.roughnessFactor = 0.84;
    } else {
      const kind = { PAINT: 'paint', LIGHTS: 'parts', WHEEL: 'wheel', RIM: 'wheel', TIRE: 'tyre', TYRE: 'tyre' }[slot];
      need(kind, 'unknown kit material ' + name);
      pbr.baseColorTexture = sheet(kind === 'paint' ? kind : kind + '_diff');
      pbr.metallicFactor = 1;
      pbr.metallicRoughnessTexture = sheet(kind + '_spec', kind);
      if (kind === 'wheel' || kind === 'tyre') mat.normalTexture = sheet(kind + '_nmp8888');
      if (kind === 'parts') {
        mat.emissiveTexture = sheet('parts_glow');
        mat.emissiveFactor = [1, 1, 1];
      }
    }
    const index = gltf.materials.push(mat) - 1;
    materials.set(name, index);
    return index;
  }
  for (const part of kit.nodes) {
    // Blur wheels replace the normal wheels at speed. Flares have zero area without the game shader.
    if (/_BLUR$|^LIGHTGLOWS_/.test(part.slot)) continue;
    const file = part.files.find(f => f.lod === 'LODA');
    need(file, part.part + ': missing LODA mesh');
    const m = mesh.parse(read(file.file));
    need(mesh.isPlain(m) && m.vertexCount === file.vertices &&
      m.materials.reduce((n, t) => n + t.indices.length, 0) === 3 * file.triangles, file.file + ': wrong mesh or counts');
    const attrs = attributes(m, accessor);
    const primitives = m.materials.map(t => {
      const ix = t.indices;
      // The reflected face would point inwards if we kept the old order.
      for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
      return { attributes: attrs, indices: accessor(ix, 'SCALAR'), material: material(t.path) };
    });
    const node = { name: part.part, mesh: gltf.meshes.push({ name: part.part, primitives }) - 1, translation: mirror(part.offset) };
    if (part.slot === 'STEERINGWHEEL' && part.offset.every(x => x === 0)) {
      // The builders keep the steering wheel in its own space. The preview uses the donor's mounting point.
      const { HUNG } = car === 'rx7' ? require('../kit/rx7/build-body') : require('../kit/delorean/build-body');
      const half = HUNG.tilt * Math.PI / 360;
      node.translation = mirror(HUNG.at);
      node.rotation = [Math.sin(half), 0, 0, Math.cos(half)];
    }
    gltf.scenes[0].nodes.push(gltf.nodes.push(node) - 1);
  }
  gltf.buffers.push({ byteLength: bytes });
  const json = Buffer.from(JSON.stringify(gltf)), header = Buffer.alloc(12), chunks = [header];
  function chunk(length, name) {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(length);
    b.write(name, 4);
    chunks.push(b);
  }
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + align(json.length) + bytes, 8);
  chunk(align(json.length), 'JSON');
  chunks.push(json, Buffer.alloc(align(json.length) - json.length, 32));
  chunk(bytes, 'BIN\0');
  return Buffer.concat([...chunks, ...blocks]);
}

function checkImage(b, name) {
  need(b.length >= 57 && b.subarray(0, 8).equals(pngHeader) && b.readUInt32BE(8) === 13 &&
    b.toString('ascii', 12, 16) === 'IHDR' && b[24] === 8 && b[25] === 6 &&
    b.readUInt32BE(29) === zlib.crc32(b.subarray(12, 29)), name + ': bad PNG header');
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  need(w && w <= 4096 && h, name + ': bad image size');
  return w;
}

function check(file) {
  const b = fs.readFileSync(file);
  need(b.toString('ascii', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length, 'bad GLB header');
  let at = 12;
  function chunk(tag) {
    const n = b.readUInt32LE(at);
    need(n && n % 4 === 0 && b.toString('ascii', at + 4, at + 8) === tag && at + 8 + n <= b.length, 'bad ' + tag + ' chunk');
    at += 8 + n;
    return b.subarray(at - n, at);
  }
  const g = JSON.parse(chunk('JSON')), bin = chunk('BIN\0');
  need(at === b.length && g.asset.version === '2.0' && g.buffers.length === 1 && g.buffers[0].byteLength === bin.length, 'bad buffer size');
  let end = 0;
  const views = g.bufferViews.map((v, i) => {
    need(v.buffer === 0 && v.byteOffset === align(end) && Number.isInteger(v.byteLength) && v.byteLength > 0, 'bad buffer view ' + i);
    end = v.byteOffset + v.byteLength;
    need(end <= bin.length, 'buffer view past end ' + i);
    return bin.subarray(v.byteOffset, end);
  });
  need(align(end) === bin.length, 'extra buffer data');
  const data = g.accessors.map((a, i) => {
    const T = types[a.componentType], size = sizes[a.type], v = views[a.bufferView];
    need(T && size && v && !a.byteOffset && Number.isInteger(a.count) && a.count > 0 &&
      a.count * size * T.BYTES_PER_ELEMENT === v.length, 'bad accessor size ' + i);
    const values = new T(v.buffer, v.byteOffset, a.count * size);
    const { min, max } = bounds(values, size);
    for (const [key, actual] of Object.entries({ min, max })) {
      need(a[key]?.length === size && actual.every((x, k) => x === a[key][k]), 'bad ' + key + ' in accessor ' + i);
    }
    return values;
  });
  const widths = g.images.map(img => {
    need(img.mimeType === 'image/png' && views[img.bufferView], 'bad image ' + img.name);
    return checkImage(views[img.bufferView], img.name);
  });
  const low = [Infinity, Infinity, Infinity], high = low.map(x => -x);
  let vertices = 0, triangles = 0;
  for (const id of g.scenes[g.scene].nodes) {
    const node = g.nodes[id], { translation: t, rotation: q = [0, 0, 0, 1] } = node;
    need(t.length === 3 && t.every(Number.isFinite) && q.length === 4 && q.every(Number.isFinite) &&
      q[1] === 0 && q[2] === 0 && Math.abs(Math.hypot(...q) - 1) < 1e-6, node.name + ': bad transform');
    const seen = new Set();
    for (const p of g.meshes[node.mesh].primitives) {
      const a = p.attributes, pos = data[a.POSITION], normal = data[a.NORMAL], ix = data[p.indices];
      const n = pos.length / 3;
      need(g.materials[p.material] && ix instanceof Uint16Array && ix.length % 3 === 0 &&
        ix.every(i => i < n), node.name + ': bad triangles');
      triangles += ix.length / 3;
      for (const [key, type] of Object.entries({ POSITION: 'VEC3', NORMAL: 'VEC3', TANGENT: 'VEC4', TEXCOORD_0: 'VEC2', COLOR_0: 'VEC4' })) {
        if (!(key in a) && key !== 'NORMAL' && key !== 'POSITION') continue;
        const attr = g.accessors[a[key]];
        need(attr?.type === type && attr.count === n && (key === 'COLOR_0' ? attr.normalized && attr.componentType === 5121 :
          attr.componentType === 5126), node.name + ': bad ' + key);
      }
      if (seen.has(a.POSITION)) continue;
      seen.add(a.POSITION);
      vertices += n;
      const tangent = data[a.TANGENT], c = 1 - 2 * q[0] ** 2, s = 2 * q[0] * q[3];
      for (let i = 0; i < n; i++) {
        const j = i * 3, k = i * 4;
        need(Math.abs(Math.hypot(normal[j], normal[j + 1], normal[j + 2]) - 1) < 0.0001, node.name + ': bad normal ' + i);
        if (tangent) need(Math.abs(Math.hypot(tangent[k], tangent[k + 1], tangent[k + 2]) - 1) < 0.0001 &&
          Math.abs(tangent[k + 3]) === 1, node.name + ': bad tangent ' + i);
        const x = pos[j], y = pos[j + 1], z = pos[j + 2];
        const world = [x, c * y - s * z, s * y + c * z];
        for (let axis = 0; axis < 3; axis++) {
          const v = world[axis] + t[axis];
          low[axis] = Math.min(low[axis], v);
          high[axis] = Math.max(high[axis], v);
        }
      }
    }
  }
  const [w, h, l] = high.map((v, i) => v - low[i]);
  const size = [l, w, h].map(x => x.toFixed(3)).join(' x ');
  need(l >= 4 && l <= 5 && w >= 1.6 && w <= 2.1 && h > 0.8 && h < 2, 'unexpected car size ' + size + ' m');
  console.log('Checked ' + g.nodes.length + ' parts, ' + vertices + ' vertices, ' + triangles + ' triangles, ' +
    g.materials.length + ' materials, ' + widths.length + ' PNGs (up to ' + Math.max(...widths) + ' px wide)');
  console.log('Length x width x height: ' + size + ' m');
}

function main() {
  const [car, ...args] = process.argv.slice(2);
  const usage = 'node tools/export-glb.js <car> [--kit <folder>] [--out <folder>] [--check]';
  need(car && /^[a-z0-9_-]+$/i.test(car), usage);
  let dir = path.join(root, 'build', 'kit', car), out = path.join(root, 'build', 'export'), verify = false;
  while (args.length) {
    const key = args.shift();
    if (key === '--check') { verify = true; continue; }
    const value = args.shift();
    need((key === '--kit' || key === '--out') && value && !value.startsWith('--'), usage);
    if (key === '--kit') dir = path.resolve(value);
    else out = path.resolve(value);
  }
  need(!/(^|[\\/])(extracted|backup)([\\/]|$)/i.test(dir), 'use a finished kit folder');
  const data = exportCar(car.toLowerCase(), dir), file = path.join(out, car + '.glb');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(file, data);
  console.log(path.relative(root, file) + ' (' + data.length + ' bytes)');
  if (verify) check(file);
}

try { main(); } catch (e) { console.error('GLB export failed: ' + e.message); process.exitCode = 1; }
