import sharp from 'sharp';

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

async function getEmojiTileAverages() {
  const cacheKey = 'emoji:averages';
  const cached = await globalThis.emojiCache?.get(cacheKey);
  if (cached) return cached;

  const averages = [];
  for (const emoji of EMOJI_TILES) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-size="28">${emoji}</text></svg>`;
    const buffer = Buffer.from(svg);
    const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
    let r = 0, g = 0, b = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a > 128) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
    }
    if (count > 0) {
      averages.push({ emoji, r: r / count, g: g / count, b: b / count });
    }
  }

  globalThis.emojiCache = globalThis.emojiCache || new Map();
  globalThis.emojiCache.set(cacheKey, averages);
  return averages;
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
    
    const boundary = contentType.split('boundary=')[1];
    if (!boundary) return res.status(400).json({ error: 'No boundary' });

    const parts = buffer.toString('binary').split(`--${boundary}`);
    let imageBuffer = null;
    let tileSize = 20;
    let tileSource = 'emoji';
    let outputWidth = 1200;

    for (const part of parts) {
      if (part.includes('name="image"')) {
        const headerEnd = part.indexOf('\r\n\r\n');
        const data = part.slice(headerEnd + 4, -2);
        imageBuffer = Buffer.from(data, 'binary');
      } else if (part.includes('name="tileSize"')) {
        tileSize = parseInt(part.split('\r\n\r\n')[1]?.trim() || '20');
      } else if (part.includes('name="tileSource"')) {
        tileSource = part.split('\r\n\r\n')[1]?.trim() || 'emoji';
      } else if (part.includes('name="outputWidth"')) {
        outputWidth = parseInt(part.split('\r\n\r\n')[1]?.trim() || '1200');
      }
    }

    if (!imageBuffer) return res.status(400).json({ error: 'No image provided' });

    const inputImage = sharp(imageBuffer);
    const metadata = await inputImage.metadata();
    const aspectRatio = metadata.width / metadata.height;
    const outputHeight = Math.round(outputWidth / aspectRatio);
    const gridCols = Math.floor(outputWidth / tileSize);
    const gridRows = Math.floor(outputHeight / tileSize);

    if (gridCols < 10 || gridRows < 10) {
      return res.status(400).json({ error: 'Image too small for selected tile size' });
    }

    const resized = await inputImage
      .resize(gridCols, gridRows, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data: pixels } = resized;
    const tiles = tileSource === 'emoji' ? await getEmojiTileAverages() : await getColorTiles();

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
        
        if (tileSource === 'emoji') {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tileSize}" height="${tileSize}"><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-size="${tileSize * 0.9}">${tile.emoji}</text></svg>`;
          composite.push({ input: Buffer.from(svg), left: x * tileSize, top: y * tileSize });
        } else {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tileSize}" height="${tileSize}"><rect width="100%" height="100%" fill="rgb(${Math.round(tile.r)},${Math.round(tile.g)},${Math.round(tile.b)})"/></svg>`;
          composite.push({ input: Buffer.from(svg), left: x * tileSize, top: y * tileSize });
        }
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