function ghHeaders() {
  const h = { 'User-Agent': 'github-repo-health/1.0', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) h.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  return h;
}

function parseRepo(input) {
  let s = input.trim();
  s = s.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/$/, '');
  const parts = s.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  return { owner: parts[0], repo: parts[1] };
}

async function ghGet(url) {
  const resp = await fetch(url, { headers: ghHeaders(), signal: AbortSignal.timeout(8000) });
  if (resp.status === 404) return { notFound: true };
  if (!resp.ok) throw new Error('GitHub API error ' + resp.status);
  return resp.json();
}

function daysAgo(iso) {
  return Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const raw = req.query.repo;
  if (!raw) {
    res.status(400).json({ error: 'Pass a ?repo= query param (owner/repo or a GitHub URL)' });
    return;
  }
  const parsed = parseRepo(Array.isArray(raw) ? raw[0] : raw);
  if (!parsed) {
    res.status(400).json({ error: 'Could not parse owner/repo from that input' });
    return;
  }
  const { owner, repo } = parsed;
  const base = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    const repoData = await ghGet(base);
    if (repoData.notFound) {
      res.status(200).json({ error: `${owner}/${repo} not found (private, renamed, or typo'd)` });
      return;
    }

    const [commits, issues, releases] = await Promise.all([
      ghGet(base + '/commits?per_page=1').catch(() => []),
      ghGet(base + '/issues?state=open&per_page=1').catch(() => []),
      ghGet(base + '/releases/latest').catch(() => ({ notFound: true })),
    ]);

    const lastCommitDate = repoData.pushed_at;
    const lastCommitDays = lastCommitDate ? daysAgo(lastCommitDate) : null;
    const openIssues = repoData.open_issues_count; // includes PRs
    const stars = repoData.stargazers_count;
    const forks = repoData.forks_count;
    const archived = repoData.archived;
    const license = repoData.license && repoData.license.spdx_id;
    const latestRelease = releases && !releases.notFound ? {
      tag: releases.tag_name,
      publishedAt: releases.published_at,
      daysAgo: releases.published_at ? daysAgo(releases.published_at) : null,
    } : null;

    // Simple, transparent scoring
    let score = 0;
    let signals = [];

    if (archived) {
      signals.push({ label: 'Archived', ok: false, note: 'Repo is read-only / no longer maintained' });
    } else {
      signals.push({ label: 'Archived', ok: true, note: 'Active (not archived)' });
      score += 15;
    }

    if (lastCommitDays != null) {
      const ok = lastCommitDays <= 180;
      signals.push({ label: 'Recent activity', ok, note: `Last push ${lastCommitDays} day(s) ago` });
      if (lastCommitDays <= 30) score += 35;
      else if (lastCommitDays <= 90) score += 25;
      else if (lastCommitDays <= 180) score += 12;
    }

    if (latestRelease) {
      const ok = latestRelease.daysAgo == null || latestRelease.daysAgo <= 365;
      signals.push({ label: 'Releases', ok, note: latestRelease.tag ? `Latest: ${latestRelease.tag} (${latestRelease.daysAgo}d ago)` : 'Has releases' });
      score += ok ? 20 : 8;
    } else {
      signals.push({ label: 'Releases', ok: false, note: 'No formal releases found' });
    }

    if (license) {
      signals.push({ label: 'License', ok: true, note: license });
      score += 15;
    } else {
      signals.push({ label: 'License', ok: false, note: 'No license detected' });
    }

    const issueOk = stars === 0 || (openIssues / Math.max(stars, 1)) < 0.3;
    signals.push({ label: 'Issue load', ok: issueOk, note: `${openIssues} open issue(s)/PR(s)` });
    score += issueOk ? 15 : 5;

    score = Math.max(0, Math.min(100, score));
    const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : score >= 30 ? 'D' : 'F';

    res.status(200).json({
      repo: `${owner}/${repo}`,
      description: repoData.description,
      stars,
      forks,
      grade,
      score,
      signals,
    });
  } catch (err) {
    res.status(200).json({ error: err.message });
  }
};
