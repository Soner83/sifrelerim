export const TUR = 600000;

const metinden = new TextEncoder();
const base64 = (baytlar) => btoa(Array.from(baytlar, (b) => String.fromCharCode(b)).join(''));
const base64Coz = (metin) => {
  if (typeof metin !== 'string') throw new TypeError();
  return Uint8Array.from(atob(metin), (h) => h.charCodeAt(0));
};

async function anahtarUret(parola, tuz) {
  const ham = await crypto.subtle.importKey('raw', metinden.encode(parola.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: TUR },
    ham, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function yeniAnahtar(parola) {
  const tuz = crypto.getRandomValues(new Uint8Array(16));
  return { anahtar: await anahtarUret(parola, tuz), tuz };
}

export async function kilitle(kayitlar, anahtar, tuz) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const veri = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, metinden.encode(JSON.stringify(kayitlar)));
  return { surum: 1, tur: TUR, tuz: base64(tuz), iv: base64(iv), veri: base64(new Uint8Array(veri)) };
}

export async function ac(paket, parola) {
  let tuz, iv, veri;
  try {
    [tuz, iv, veri] = [paket.tuz, paket.iv, paket.veri].map(base64Coz);
    if (paket.surum !== 1 || paket.tur !== TUR || tuz.length !== 16 || iv.length !== 12) throw new TypeError();
  } catch {
    throw new Error('DOSYA');
  }
  try {
    const anahtar = await anahtarUret(parola, tuz);
    const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, anahtar, veri);
    return { kayitlar: JSON.parse(new TextDecoder().decode(acik)), anahtar, tuz };
  } catch {
    throw new Error('PAROLA');
  }
}

export function sadelestir(metin) {
  return metin.trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
}

export function ara(kayitlar, metin) {
  const aranan = sadelestir(metin);
  return kayitlar
    .filter((k) => [k.ad, k.kullanici, k.mail].some((alan) => sadelestir(alan).includes(aranan)))
    .sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}
