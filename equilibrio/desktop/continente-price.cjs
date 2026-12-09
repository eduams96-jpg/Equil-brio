'use strict';

const MAX_HTML = 8 * 1024 * 1024;
const productPath = /^\/produto\/[a-z\d][a-z\d-]*-(\d{5,12})\.html$/i;

function productLink(value) {
  let url;
  try { url = new URL(value); } catch { throw Error('Indica o link completo do produto no Continente.'); }
  const sku = productPath.exec(url.pathname)?.[1];
  if (url.protocol !== 'https:' || !['www.continente.pt', 'continente.pt'].includes(url.host) || url.username || url.password || !sku)
    throw Error('Usa um link HTTPS para uma ficha de produto do Continente.');
  return { url: 'https://www.continente.pt' + url.pathname, sku };
}

function parsePrice(value) {
  if (!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(String(value ?? '').trim())) return null;
  const price = Number(String(value).replace(',', '.'));
  return price > 0 ? price : null;
}

function priceFromMarkup(value) {
  return parsePrice(/(\d{1,5}[,.]\d{2})\s*(?:&euro;|€|&#8364;)/i.exec(value ?? '')?.[1]);
}

function parseProductPage(html, link, now = new Date()) {
  const { url, sku } = productLink(link);
  let product;
  const schemas = html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, json] of schemas) {
    let value;
    try { value = JSON.parse(json); } catch { continue; }
    const nodes = Array.isArray(value) ? value : value?.['@graph'] || [value];
    if (!Array.isArray(nodes)) continue;
    product = nodes.find(node => node?.['@type'] === 'Product' && String(node.sku) === sku);
    if (product) break;
  }
  const offer = product?.offers;
  const price = offer?.['@type'] === 'Offer' && offer.priceCurrency === 'EUR' ? parsePrice(offer.price) : null;
  if (!price || typeof product?.name !== 'string' || (offer.url && productLink(offer.url).sku !== sku))
    throw Error('O Continente não devolveu um preço válido para o produto deste link.');
  if (!/\/(?:InStock|LimitedAvailability|OnlineOnly)$/i.test(String(offer.availability ?? '')))
    throw Error('A página não confirma que o produto está disponível.');

  const packageText = /<span\b[^>]*class="[^"]*\bct-pdp--unit\b[^"]*"[^>]*>\s*([^<>]{1,80})\s*<\/span>/i.exec(html)?.[1];
  const packaging = String(packageText ?? '').replace(/^\s*emb\.\s*/i, '').replace(/&times;/g, '×').replace(/&nbsp;/g, ' ').trim();
  const priceStart = html.search(/\bclass="price js-product-price"/i);
  const markup = priceStart < 0 ? '' : html.slice(priceStart, priceStart + 1800);
  const recommended = priceFromMarkup(/class="pvpr-info"[^>]*>\s*PVPR\s*<\/span>([^<]+)/i.exec(markup)?.[1]);
  const deposit = priceFromMarkup(/class="[^"]*\bpwc-tile--price-sdr\b[^"]*"[^>]*>([^<]+)/i.exec(markup)?.[1]);
  const observedOn = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', year:'numeric', month:'2-digit', day:'2-digit' }).format(now);
  return { url, sku, name: product.name.slice(0, 180).trim(), barcode: String(product.gtin13 ?? '').replace(/\D/g,'').slice(0,14), packaging, price, recommended, deposit, observedOn };
}

async function consultContinentePrice(link, fetchPage = fetch) {
  const { url } = productLink(link);
  let response;
  try {
    response = await fetchPage(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { accept: 'text/html' } });
  } catch { throw Error('Não foi possível consultar a página do Continente. Tenta novamente ou abre a loja.'); }
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html') || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw Error('O Continente não disponibilizou a ficha do produto para consulta.');
  }
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_HTML) throw Error('Ficha do produto demasiado grande.');
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    throw Error('Não foi possível ler a ficha do Continente. Abre a loja para confirmar o preço.');
  } finally { reader.releaseLock(); }
  return parseProductPage(Buffer.concat(chunks).toString('utf8'), url);
}

module.exports = { consultContinentePrice, parseProductPage };
