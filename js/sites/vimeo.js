/**
 * Vimeo 适配器
 */

function match(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    return host === 'vimeo.com' || host.endsWith('.vimeo.com');
  } catch {
    return false;
  }
}

function videoRef(url) {
  try {
    const parsed = new URL(url);
    if (!['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(parsed.hostname)) return null;
    const parts = parsed.pathname.match(/^\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/|(?:showcase|album)\/\d+\/video\/)?(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/);
    if (!parts) return null;
    const hash = parts[2] || parsed.searchParams.get('h');
    return { id: parts[1], hash: /^[a-zA-Z0-9]+$/.test(hash || '') ? hash : '' };
  } catch {
    return null;
  }
}

function normalizeUrl(url) {
  const ref = videoRef(url);
  if (!ref || new URL(url).hostname === 'player.vimeo.com') return url;
  return 'https://player.vimeo.com/video/' + ref.id + (ref.hash ? '?h=' + ref.hash : '');
}

// Player metadata often lacks the description. Only send the canonical video
// reference to Vimeo, never unrelated query parameters from a shared link.
async function fetchDescription(ref, signal) {
  const { secureHttpsGet } = require('../net-guard');
  const page = 'https://vimeo.com/' + ref.id + (ref.hash ? '/' + ref.hash : '');
  const endpoint = 'https://vimeo.com/api/oembed.json?url=' + encodeURIComponent(page);
  const response = await new Promise((resolve, reject) => {
    secureHttpsGet(endpoint, { signal: signal || undefined, headers: { Accept: 'application/json' } }, resolve)
      .then(req => {
        req.on('error', reject);
        req.setTimeout(6000, () => req.destroy(new Error('Vimeo oEmbed timed out')));
      }, reject);
  });
  if (response.statusCode !== 200) {
    response.destroy();
    return '';
  }
  let body = '';
  response.setEncoding('utf8');
  for await (const chunk of response) {
    body += chunk;
    if (body.length > 512 * 1024) return '';
  }
  const data = JSON.parse(body);
  return String(data.video_id) === ref.id && typeof data.description === 'string'
    ? data.description.trim() : '';
}

async function enrich(info, url, signal, lookup = fetchDescription) {
  if (!match(url)) return info;
  const ref = videoRef(url) || videoRef(info.webpage_url);
  if (!ref || (info.id && String(info.id) !== ref.id)) return info;
  const result = { ...info, isVimeo: true };
  if (info.description?.trim()) return result;
  signal?.throwIfAborted();
  try {
    result.description = await lookup(ref, signal);
  } catch {
    // Missing or inaccessible metadata must not prevent video downloads.
    result.description = '';
  }
  signal?.throwIfAborted();
  return result;
}

module.exports = {
  match,
  normalizeUrl,
  enrich,
};
