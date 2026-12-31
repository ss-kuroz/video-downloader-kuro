const generated = /^(?:video|reel|post|photo|image|carousel) by @?([\w.]+)(?:\s*[-–—#( ]+\d+\)?)?$/i;

function shorten(text) {
  const parts = new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text);
  let result = '';
  for (const { segment } of parts) {
    if (result.length + segment.length > 110) return result.trimEnd() + '…';
    result += segment;
  }
  return result;
}

module.exports = function instagramMetadata(info, url) {
  const source = [url, info.webpage_url].find(value =>
    /^https?:\/\/(?:[\w-]+\.)*instagram\.com\//i.test(value));
  if (!source && !/^instagram(?:$|:)/i.test(info.extractor || info.extractor_key)) return null;

  const description = [info.description, info.playlist_description]
    .find(value => typeof value === 'string' && value.trim()) || '';
  const titles = [info.title, info.alt_title, info.playlist_title]
    .filter(value => typeof value === 'string').map(value => value.trim());
  const original = titles.find(value => value && value !== info.id && !generated.test(value)
    && !/^instagram (?:video|post|reel)(?: [\w-]+)?$/i.test(value));
  if (original) return { title: original, description };

  const lines = description.normalize('NFC').split(/[\r\n]+/)
    .map(line => line.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const caption = lines.find(line => /[\p{L}\p{N}]/u.test(line.replace(/(?:^|\s)[#@]\S+/gu, '')));
  if (caption) {
    const title = caption.replace(/(?:\s+#[\p{L}\p{M}\p{N}_]+)+$/u, '');
    return { title: shorten(title), description };
  }

  const handle = titles.map(value => value.match(generated)?.[1]).find(Boolean) || info.channel;
  const author = handle ? '@' + handle.replace(/^@/, '') : info.uploader || 'Instagram';
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(info.upload_date);
  const code = info.id || source?.match(/\/(?:p|reels?|tv)\/([\w-]+)/i)?.[1];
  const title = [lines[0] && shorten(lines[0]), author, date && date.slice(1).join('-'), code]
    .filter(Boolean).join(' · ');
  return { title, description };
};
