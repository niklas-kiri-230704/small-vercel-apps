const tls = require('tls');

const SECURITY_HEADERS = [
  { key: 'strict-transport-security', label: 'HSTS', why: 'Forces browsers to use HTTPS' },
  { key: 'content-security-policy', label: 'Content-Security-Policy', why: 'Limits where scripts/styles can load from' },
  { key: 'x-content-type-options', label: 'X-Content-Type-Options', why: 'Stops MIME-sniffing attacks' },
  { key: 'x-frame-options', label: 'X-Frame-Options', why: 'Prevents clickjacking via iframes' },
  { key: 'referrer-policy', label: 'Referrer-Policy', why: 'Controls what leaks in the Referer header' },
  { key: 'permissions-policy', label: 'Permissions-Policy', why: 'Restricts browser feature access (camera, geo, etc.)' },
];

function normalizeUrl(input) {
  let url = input.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const parsed = new URL(url);
  if (isBlockedHost(parsed.hostname)) {
    throw new Error('blocked host');
  }
  return parsed;
}

// Basic SSRF guard: reject localhost, link-local, and private ranges so this
// public endpoint can't be used to probe internal services or cloud metadata.
function isBlockedHost(hostname) {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (h === '169.254.169.254' || h === 'metadata.google.internal') return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;           // link-local
    if (a === 172 && b >= 16 && b <= 31) return true;  // private
    if (a === 192 && b === 168) return true;           // private
  }
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
}

function getCertInfo(hostname) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port: 443, servername: hostname, timeout: 6000 },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert || !cert.valid_to) return resolve(null);
        const validTo = new Date(cert.valid_to);
        const daysLeft = Math.round((validTo - Date.now()) / 86400000);
        resolve({ issuer: cert.issuer && cert.issuer.O, validTo: cert.valid_to, daysLeft });
      }
    );
    socket.on('error', () => resolve(null));
    socket.on('timeout', () => { socket.destroy(); resolve(null); });
  });
}

function letterGrade(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const raw = req.query.url;
  if (!raw) {
    res.status(400).json({ error: 'Pass a ?url= query param' });
    return;
  }

  let target;
  try {
    target = normalizeUrl(Array.isArray(raw) ? raw[0] : raw);
  } catch (e) {
    const msg = e && e.message === 'blocked host'
      ? 'That host is not allowed (local/private addresses are blocked)'
      : 'That does not look like a valid URL';
    res.status(400).json({ error: msg });
    return;
  }

  const result = {
    url: target.toString(),
    https: target.protocol === 'https:',
    headers: [],
    ssl: null,
    responseTimeMs: null,
    httpStatus: null,
    score: 0,
    grade: 'F',
  };

  // Fetch + timing
  const start = Date.now();
  try {
    const resp = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': 'site-health-card/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    result.responseTimeMs = Date.now() - start;
    result.httpStatus = resp.status;

    for (const h of SECURITY_HEADERS) {
      result.headers.push({
        ...h,
        present: resp.headers.has(h.key),
        value: resp.headers.get(h.key) || null,
      });
    }
  } catch (err) {
    res.status(200).json({ ...result, error: 'Could not reach that URL: ' + err.message });
    return;
  }

  // SSL cert
  if (result.https) {
    result.ssl = await getCertInfo(target.hostname);
  }

  // Scoring (rough, intentionally simple)
  let score = 0;
  if (result.https) score += 20;
  const presentHeaders = result.headers.filter((h) => h.present).length;
  score += Math.round((presentHeaders / SECURITY_HEADERS.length) * 50);
  if (result.ssl) {
    if (result.ssl.daysLeft > 14) score += 20;
    else if (result.ssl.daysLeft > 0) score += 8; // expiring soon
  } else if (!result.https) {
    score += 0;
  }
  if (result.responseTimeMs != null) {
    if (result.responseTimeMs < 600) score += 10;
    else if (result.responseTimeMs < 1500) score += 6;
    else if (result.responseTimeMs < 3000) score += 3;
  }

  result.score = Math.max(0, Math.min(100, score));
  result.grade = letterGrade(result.score);

  res.status(200).json(result);
};
