import { yeniAnahtar, kilitle, ac, ara } from './kasa.js';

const KASA = 'sifrelerim.kasa';
const YEDEK = 'sifrelerim.sonYedek';
const KILIT_SURESI = 60_000;
const HATALAR = {
  KISA: 'Ana parola en az 8 karakter olmalı.',
  FARKLI: 'İki parola aynı değil.',
  PAROLA: 'Parola yanlış ya da dosya bozuk.',
  DOSYA: 'Bu bir ŞİFRELERİM yedeği değil.',
  BOS: 'Yedek dosyasını seç ya da yedek metnini yapıştır.',
  YAZMA: 'Kaydedilemedi. Telefonda yer olduğundan emin olup tekrar dene.',
};

const $ = (id) => document.getElementById(id);
let oturum = null; // { anahtar, tuz, kayitlar }
let duzenlenen = null;
let gizlendi = 0;
let bildirimSaati;

function goster(ekran) {
  for (const bolum of document.querySelectorAll('main > section')) bolum.hidden = bolum.id !== ekran;
  scrollTo(0, 0);
}

function bildir(metin, sure = 2000) {
  $('bildirim').textContent = metin;
  clearTimeout(bildirimSaati);
  bildirimSaati = setTimeout(() => { $('bildirim').textContent = ''; }, sure);
}

async function kopyala(deger, mesaj, sure) {
  try {
    await navigator.clipboard.writeText(deger);
    bildir(mesaj, sure);
  } catch {
    bildir('Kopyalanamadı');
  }
}

function formlariTemizle() {
  for (const form of document.forms) form.reset();
  for (const hata of document.querySelectorAll('.hata')) hata.textContent = '';
  sifreyiGoster(false);
}

function sifreyiGoster(acik) {
  $('sifre').type = acik ? 'text' : 'password';
  $('goster').textContent = acik ? 'Gizle' : 'Göster';
}

function yaz(paket) {
  try {
    localStorage.setItem(KASA, JSON.stringify(paket));
  } catch {
    throw new Error('YAZMA');
  }
}

function basla() {
  oturum = null;
  duzenlenen = null;
  formlariTemizle();
  $('liste').replaceChildren();
  // iPhone'da Safari sekmesi ile ana ekran uygulamasının deposu ayrıdır; sekmede kurulan kasa uygulamada görünmez.
  if (navigator.standalone === false) goster('ekran-kur-ios');
  else goster(localStorage.getItem(KASA) ? 'ekran-kilit' : 'ekran-ilk');
}

function listeyiCiz() {
  const bulunan = ara(oturum.kayitlar, $('arama').value);
  $('sayac').textContent = oturum.kayitlar.length;
  $('liste').replaceChildren(...bulunan.map((kayit) => {
    const satir = document.createElement('li');
    const dugme = document.createElement('button');
    const alt = document.createElement('small');
    dugme.type = 'button';
    alt.textContent = kayit.kullanici || kayit.mail;
    dugme.append(kayit.ad, alt);
    dugme.addEventListener('click', () => formuAc(kayit));
    satir.append(dugme);
    if (kayit.sifre) {
      const kopya = document.createElement('button');
      kopya.type = 'button';
      kopya.className = 'kisa';
      kopya.textContent = 'Kopyala';
      kopya.setAttribute('aria-label', `${kayit.ad} şifresini kopyala`);
      kopya.addEventListener('click', () => kopyala(kayit.sifre, 'Şifre kopyalandı'));
      satir.append(kopya);
    }
    return satir;
  }));
  $('liste-bos').textContent = bulunan.length ? '' : oturum.kayitlar.length ? 'Sonuç yok.' : 'Henüz kayıt yok. "+ Ekle" ile başla.';
  const tarih = localStorage.getItem(YEDEK);
  $('yedek-durum').textContent = tarih ? `Son yedek dosyası: ${new Date(tarih).toLocaleDateString('tr-TR')}` : 'Henüz yedek alınmadı.';
}

function listeyeDon() {
  const aranan = $('arama').value;
  duzenlenen = null;
  formlariTemizle();
  $('arama').value = aranan;
  listeyiCiz();
  goster('ekran-liste');
}

function formuAc(kayit) {
  duzenlenen = kayit?.id ?? null;
  for (const alan of ['ad', 'kullanici', 'mail', 'sifre']) $(alan).value = kayit?.[alan] ?? '';
  $('form-baslik').textContent = kayit ? 'Kaydı düzenle' : 'Yeni kayıt';
  $('sil').hidden = !kayit;
  goster('ekran-form');
}

async function kayitlariDegistir(kayitlar) {
  const o = oturum;
  yaz(await kilitle(kayitlar, o.anahtar, o.tuz));
  o.kayitlar = kayitlar;
  if (oturum === o) listeyeDon();
}

// İş sürerken düğmeyi kapatır, hatayı ilgili satıra yazar.
async function calistir(dugme, hataId, is, mesajlar = HATALAR) {
  $(dugme).disabled = true;
  $(hataId).textContent = '';
  try {
    await is();
  } catch (hata) {
    $(hataId).textContent = mesajlar[hata.message] ?? 'Bir sorun oldu, tekrar dene.';
  } finally {
    $(dugme).disabled = false;
  }
}

function gonderince(form, dugme, hataId, is, mesajlar) {
  $(form).addEventListener('submit', (olay) => {
    olay.preventDefault();
    if (!$(dugme).disabled) calistir(dugme, hataId, is, mesajlar);
  });
}

gonderince('ilk-form', 'ilk-kur', 'ilk-hata', async () => {
  const parola = $('ilk-parola').value;
  if (parola.length < 8) throw new Error('KISA');
  if (parola !== $('ilk-parola2').value) throw new Error('FARKLI');
  const { anahtar, tuz } = await yeniAnahtar(parola);
  yaz(await kilitle([], anahtar, tuz));
  oturum = { anahtar, tuz, kayitlar: [] };
  navigator.storage?.persist?.();
  listeyeDon();
});

gonderince('kilit-form', 'kilit-ac', 'kilit-hata', async () => {
  oturum = await ac(JSON.parse(localStorage.getItem(KASA)), $('kilit-parola').value);
  listeyeDon();
}, { PAROLA: 'Parola yanlış.' });

gonderince('kayit-form', 'kaydet', 'form-hata', async () => {
  const kayit = {
    id: duzenlenen ?? crypto.randomUUID(),
    ad: $('ad').value.trim(),
    kullanici: $('kullanici').value.trim(),
    mail: $('mail').value.trim(),
    sifre: $('sifre').value,
  };
  await kayitlariDegistir([...oturum.kayitlar.filter((k) => k.id !== kayit.id), kayit]);
  bildir('Kaydedildi');
});

$('sil').addEventListener('click', () => {
  const { id, ad } = oturum.kayitlar.find((k) => k.id === duzenlenen);
  if (!confirm(`"${ad}" silinsin mi? Geri alınamaz.`)) return;
  calistir('sil', 'form-hata', async () => {
    await kayitlariDegistir(oturum.kayitlar.filter((k) => k.id !== id));
    bildir('Silindi');
  });
});

gonderince('yukle-form', 'yukle-tamam', 'yukle-hata', async () => {
  const o = oturum;
  const dosya = $('yukle-dosya').files[0];
  const yapistirilan = $('yukle-metin').value.trim();
  if (!dosya && !yapistirilan) throw new Error('BOS');
  if (dosya?.size > 5e6) throw new Error('DOSYA');
  let paket;
  try { paket = JSON.parse(yapistirilan || await dosya.text()); } catch { throw new Error('DOSYA'); }
  const yeni = await ac(paket, $('yukle-parola').value);
  if (oturum !== o) return; // beklerken kilitlendi
  if (o && !confirm(`Telefondaki ${o.kayitlar.length} kaydın yerine yedekteki ${yeni.kayitlar.length} kayıt konacak. Geri alınamaz.`)) return;
  yaz(await kilitle(yeni.kayitlar, yeni.anahtar, yeni.tuz));
  oturum = yeni;
  navigator.storage?.persist?.();
  listeyeDon();
  bildir('Yedek yüklendi');
});

$('yedek-al').addEventListener('click', async () => {
  const ad = `sifrelerim-yedek-${new Date().toLocaleDateString('sv-SE')}.txt`;
  const dosya = new File([localStorage.getItem(KASA)], ad, { type: 'text/plain' });
  try {
    // Paylaşım penceresinde "Dosyalara Kaydet" yalnız iPhone'da var; bilgisayarda dosya indirilir.
    if (navigator.standalone && navigator.canShare?.({ files: [dosya] })) {
      await navigator.share({ files: [dosya] });
    } else {
      const bag = document.createElement('a');
      bag.href = URL.createObjectURL(dosya);
      bag.download = ad;
      bag.click();
      setTimeout(() => URL.revokeObjectURL(bag.href), 60_000);
    }
    localStorage.setItem(YEDEK, new Date().toISOString());
    if (oturum) listeyiCiz();
  } catch (hata) {
    $('yedek-durum').textContent = hata.name === 'AbortError'
      ? 'Yedek alınmadı: paylaşım penceresi kapatıldı.'
      : `Yedek alınamadı (${hata.name}). "Yedeği kopyala"yı dene.`;
  }
});

$('yedek-kopyala').addEventListener('click', () => kopyala(localStorage.getItem(KASA), 'Şifreli yedek kopyalandı. Notlar\'a yapıştır.', 5000));

for (const alan of ['kullanici', 'mail', 'sifre']) {
  $(`kopyala-${alan}`).addEventListener('click', () => {
    const deger = $(alan).value;
    if (deger) kopyala(deger, 'Kopyalandı');
    else bildir('Bu alan boş');
  });
}

$('ara-form').addEventListener('submit', (olay) => { olay.preventDefault(); $('arama').blur(); });
$('arama').addEventListener('input', listeyiCiz);
$('goster').addEventListener('click', () => sifreyiGoster($('sifre').type === 'password'));
$('ekle').addEventListener('click', () => { formuAc(null); $('ad').focus(); });
$('vazgec').addEventListener('click', listeyeDon);
$('kilitle').addEventListener('click', basla);
for (const id of ['ilk-geri-yukle', 'yedek-yukle']) $(id).addEventListener('click', () => goster('ekran-yukle'));
$('yukle-vazgec').addEventListener('click', () => (oturum ? listeyeDon() : basla()));

document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('gizli', document.hidden);
  if (document.hidden) gizlendi = Date.now();
  else if (oturum && Date.now() - gizlendi > KILIT_SURESI) basla();
});
// Başka bir sekme kasayı değiştirdiyse eski kopyayla üstüne yazma.
addEventListener('storage', (olay) => { if (olay.key === KASA || olay.key === null) basla(); });

navigator.serviceWorker?.register('sw.js').catch(() => {});
basla();
