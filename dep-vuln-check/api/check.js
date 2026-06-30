const OSV_URL = 'https://api.osv.dev/v1/query';
const MAX_PACKAGES = 40;

function parseInput(text) {
  const trimmed = text.trim();
  // Try package.json first
  if (trimmed.startsWith('{')) {
    try {
      const pkg = JSON.parse(trimmed);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      return Object.entries(deps).map(([name, version]) => ({
        name,
        version: String(version).replace(/^[\^~>=<\s]+/, ''),
      }));
    } catch {
      // fall through to line parsing
    }
  }
  // Otherwise: one "name@version" or "name version" per line
  return trimmed
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(@?[^\s@]+(?:\/[^\s@]+)?)\s*[@\s]\s*([\w.\-]+)$/);
      if (m) return { name: m[1], version: m[2] };
      return { name: line, version: null };
    });
}

async function queryOne(pkg) {
  const body = {
    package: { name: pkg.name, ecosystem: 'npm' },
  };
  if (pkg.version) body.version = pkg.version;

  try {
    const resp = await fetch(OSV_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return { ...pkg, error: 'OSV lookup failed (' + resp.status + ')', vulns: [] };
    const data = await resp.json();
    const vulns = (data.vulns || []).map((v) => ({
      id: v.id,
      summary: v.summary || (v.details ? v.details.slice(0, 140) : 'No summary provided'),
      severity: (v.severity && v.severity[0] && v.severity[0].score) || null,
      url: 'https://osv.dev/vulnerability/' + v.id,
    }));
    return { ...pkg, vulns, error: null };
  } catch (err) {
    return { ...pkg, error: err.message, vulns: [] };
  }
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST a body of { text: "..." }' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = { text: body }; }
  }
  const text = body && body.text;
  if (!text || !text.trim()) {
    res.status(400).json({ error: 'No input provided' });
    return;
  }

  let packages = parseInput(text);
  if (packages.length === 0) {
    res.status(400).json({ error: 'Could not parse any packages from that input' });
    return;
  }
  const truncated = packages.length > MAX_PACKAGES;
  packages = packages.slice(0, MAX_PACKAGES);

  const results = await Promise.all(packages.map(queryOne));
  const vulnerableCount = results.filter((r) => r.vulns.length > 0).length;

  res.status(200).json({
    checked: results.length,
    vulnerableCount,
    truncated,
    results,
  });
};
