import sharp from 'sharp';

// Vercel's Node runtime parses the request body by default, which consumes the
// stream before our handler can read the raw multipart bytes. Disabling the
// built-in body parser lets us read `req` as a raw stream below.
export const config = {
  api: { bodyParser: false },
  maxDuration: 60,
};

const EMOJI_TILES = [
  '🟥','🟧','🟨','🟩','🟦','🟪','🟫','⬛','⬜','🔴','🟠','🟡','🟢','🔵','🟣','🟤','⚫','⚪',
  '🍎','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🥑','🥦',
  '🚗','🚌','🚕','🚙','🛻','🚚','🚛','🚜','🏎️','🏍️','🛵','🚲','🛴','🛹','🛼','🚁','🛩️','✈️',
  '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐻‍❄️','🐨','🐯','🦁','🐮','🐷','🐽','🐸','🐵','🙈',
  '⚽','⚾','🏀','🏈','🏐','🏉','🎾','🥎','🏓','🏸','🥅','🏒','🏑','🥍','🏏','🪃','🥏','🎱',
  '🌸','🌷','🌹','🌺','🌻','🌼','🌷','🪷','🍄','🌱','🌲','🌳','🌴','🌵','🌾','🍀','🍁','🍂',
  '🍕','🍔','🍟','🌭','🍿','🧁','🍰','🎂','🍦','🍧','🍨','🍩','🍪','🌰','🥜','🍯','🥛','☕',
  '🏠','🏡','🏢','🏣','🏤','🏥','🏦','🏨','🏪','🏫','🏩','💒','🏛️','⛪','🕌','🕍','⛩️','🕋',
  '🌈','🌤️','⛅','🌥️','☁️','🌧️','🌦️','🌩️','🌨️','❄️','☃️','⛄','🌪️','🌫️','🌬️','💨','💧','💧',
  '🎃','🎄','🎀','🎁','🎗️','🎟️','🎫','🎖️','🏆','🏅','🥇','🥈','🥉','🏵️','🎗️','🎋','🎍','🎎',
];

// NOTE ON EMOJI TILES:
// The Vercel serverless runtime (Amazon Linux) ships no color-emoji font, so
// asking sharp to rasterize an emoji glyph produces a blank/transparent tile.
// The original code computed emoji average colours at startup by rasterizing
// each glyph — on Vercel every tile came back empty, leaving `averages` empty
// and crashing `findClosestTile`. We instead use a static emoji->representative
// colour table (below) so tile selection is deterministic and requires no font.
// Emoji tiles are then drawn as their representative colour (see handler); the
// glyphs themselves can't be rendered server-side without bundling an emoji font.
const EMOJI_COLORS = {
  '🟥': [220,50,47], '🟧': [220,118,51], '🟨': [222,196,53], '🟩': [76,175,80],
  '🟦': [52,120,220], '🟪': [156,88,196], '🟫': [140,98,57], '⬛': [30,30,30],
  '⬜': [235,235,235], '🍎': [200,50,45], '🍊': [237,145,33], '🍋': [240,220,60],
  '🍌': [238,205,80], '🍉': [220,60,70], '🍇': [120,60,150], '🍓': [210,50,60],
  '🥦': [70,130,60], '🐶': [180,140,100], '🐱': [190,150,110], '🦊': [220,120,50],
  '🐻': [130,90,60], '🐼': [220,220,220], '🐸': [110,170,80], '⚽': [235,235,235],
  '🏀': [220,120,50], '🎾': [200,220,80], '🌸': [240,160,190], '🌹': [200,40,60],
  '🌻': [240,200,60], '🌲': [50,110,60], '🍕': [220,150,70], '🍔': [180,120,70],
  '🍟': [230,200,90], '🍰': [235,215,200], '🏠': [180,160,150], '🌈': [120,150,200],
  '☁️': [220,225,230], '🌊': [40,120,180], '💧': [80,150,220], '🎃': [230,130,40],
  '🎄': [40,120,60], '🏆': [220,190,70], '⚫': [20,20,20], '⚪': [240,240,240],
};

function getEmojiTileAverages() {
  return Object.entries(EMOJI_COLORS).map(([emoji, [r, g, b]]) => ({ emoji, r, g, b }));
}

async function getColorTiles() {
  const colors = [
    [255,0,0], [255,128,0], [255,255,0], [128,255,0], [0,255,0], [0,255,128],
    [0,255,255], [0,128,255], [0,0,255], [128,0,255], [255,0,255], [255,0,128],
    [255,255,255], [192,192,192], [128,128,128], [64,64,64], [0,0,0],
    [255,100,100], [100,255,100], [100,100,255], [255,255,100], [255,100,255], [100,255,255],
  ];
  return colors.map(([r,g,b]) => ({ r, g, b }));
}

function findClosestTile(targetR, targetG, targetB, tiles) {
  let best = tiles[0];
  let bestDist = Infinity;
  for (const tile of tiles) {
    const dr = tile.r - targetR;
    const dg = tile.g - targetG;
    const db = tile.b - targetB;
    const dist = dr*dr + dg*dg + db*db;
    if (dist < bestDist) {
      bestDist = dist;
      best = tile;
    }
  }
  return best;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return res.status(400).json({ error: 'Expected multipart/form-data' });
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);

    let boundary = contentType.split('boundary=')[1];
    if (!boundary) return res.status(400).json({ error: 'No boundary' });
    boundary = boundary.trim().replace(/^"|"$/g, '');

    // Byte-safe multipart split: locate `--boundary` delimiters as raw bytes so
    // binary image data is never corrupted by a lossy string round-trip.
    const delimiter = Buffer.from(`--${boundary}`);
    const partBuffers = [];
    let start = 0;
    let idx;
    while ((idx = buffer.indexOf(delimiter, start)) !== -1) {
      if (start !== 0) partBuffers.push(buffer.slice(start, idx));
      start = idx + delimiter.length;
    }

    let imageBuffer = null;
    let tileSize = 20;
    let tileSource = 'emoji';
    let outputWidth = 1200;

    for (const part of partBuffers) {
      // Header block is ASCII; safe to read as latin1 for the header only.
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd === -1) continue;
      const header = part.slice(0, headerEnd).toString('latin1');
      // Body starts after the blank line and is terminated by a trailing CRLF.
      let body = part.slice(headerEnd + 4);
      if (body.length >= 2 && body[body.length - 2] === 0x0d && body[body.length - 1] === 0x0a) {
        body = body.slice(0, body.length - 2);
      }

      if (header.includes('name="image"')) {
        imageBuffer = body;
      } else if (header.includes('name="tileSize"')) {
        tileSize = parseInt(body.toString('utf8').trim() || '20');
      } else if (header.includes('name="tileSource"')) {
        tileSource = body.toString('utf8').trim() || 'emoji';
      } else if (header.includes('name="outputWidth"')) {
        outputWidth = parseInt(body.toString('utf8').trim() || '1200');
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) return res.status(400).json({ error: 'No image provided' });

    // Clamp inputs to keep generation within serverless time/memory limits.
    tileSize = Math.max(8, Math.min(64, tileSize || 20));
    outputWidth = Math.max(400, Math.min(3000, outputWidth || 1200));

    const inputImage = sharp(imageBuffer, { failOn: 'none' });
    const metadata = await inputImage.metadata();
    if (!metadata.width || !metadata.height) {
      return res.status(400).json({ error: 'Could not read image dimensions' });
    }
    const aspectRatio = metadata.width / metadata.height;
    const outputHeight = Math.round(outputWidth / aspectRatio);
    const gridCols = Math.floor(outputWidth / tileSize);
    const gridRows = Math.floor(outputHeight / tileSize);

    if (gridCols < 10 || gridRows < 10) {
      return res.status(400).json({ error: 'Image too small for selected tile size' });
    }

    const resized = await inputImage
      .resize(gridCols, gridRows, { fit: 'fill' })
      .ensureAlpha() // guarantee 4 channels (RGBA) so the stride below is correct
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data: pixels } = resized;
    const tiles = tileSource === 'emoji' ? getEmojiTileAverages() : getColorTiles();

    const canvasWidth = gridCols * tileSize;
    const canvasHeight = gridRows * tileSize;
    const mosaic = sharp({
      create: { width: canvasWidth, height: canvasHeight, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
    });

    const composite = [];
    
    for (let y = 0; y < gridRows; y++) {
      for (let x = 0; x < gridCols; x++) {
        const idx = (y * gridCols + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        const a = pixels[idx + 3];
        
        if (a < 128) continue;
        
        const tile = findClosestTile(r, g, b, tiles);
        if (!tile) continue;

        // Both tile sources render as a solid colour rect. Emoji glyphs cannot
        // be rasterized server-side without an emoji font in the runtime, so the
        // "emoji" palette is drawn using each emoji's representative colour.
        // Rounded corners on emoji tiles give a subtle visual distinction.
        const fill = `rgb(${Math.round(tile.r)},${Math.round(tile.g)},${Math.round(tile.b)})`;
        const rx = tileSource === 'emoji' ? Math.round(tileSize * 0.25) : 0;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tileSize}" height="${tileSize}"><rect width="100%" height="100%" rx="${rx}" fill="${fill}"/></svg>`;
        composite.push({ input: Buffer.from(svg), left: x * tileSize, top: y * tileSize });
      }
    }

    const output = await mosaic.composite(composite).png().toBuffer();
    
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', output.length);
    res.send(output);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}