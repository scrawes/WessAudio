<div align="center">

# **Wess**Audio DSP

Gerçek zamanlı, düşük gecikmeli mikrofon ses işleme motoru.
Discord, OBS, Zoom ve oyunlar için tek tıkla stüdyo kalitesinde mikrofon, yapay zeka gürültü engelleme ve kulaklık EQ'su (SoundHub).

[![İndir](https://img.shields.io/badge/⬇_Windows_için_İndir-.exe-f97316?style=for-the-badge)](https://github.com/scrawes/wessaudio/releases/latest)

![WessAudio DSP](docs/screenshots/02-motor-aktif.png)

![Overlay stilleri](docs/screenshots/05-overlay-stilleri.png)

</div>

## Kurulum (3 adım)

1. Yukarıdaki **İndir** düğmesine tıkla → **Assets** altından `WessAudio.DSP_..._x64-setup.exe` dosyasını indir.
2. Çift tıkla ve kur (yönetici izni gerekmez).
3. **WessAudio DSP**'yi aç → **MOTORU BAŞLAT**.

> Windows "SmartScreen" uyarısı çıkarsa **Ek bilgi → Yine de çalıştır** de. Uygulama henüz imzalı değil.

## Kulaklık sekmesi (SoundHub)

Sistem sesini (oyun, müzik, film) yakalayıp EQ'dan geçirir ve seçtiğin kulaklığa verir. Kablolu, Bluetooth, USB fark etmez, Windows'ta çıkış olarak görünen her kulaklık seçilebilir.

- Hazır ayarlar: Düz, Bas Güçlendir, Müzik (V), Oyun (Ayak Sesi), Film/Diyalog, Gece Modu, Vokal. Kendi profilini de kaydedebilirsin.
- Ayarlar **kulaklığa özel** hatırlanır; kulaklığı değiştirince onun ayarı gelir.
- Mikrofon ve kulaklık motorları aynı anda çalışır, sekmeler arası geçmek hiçbirini durdurmaz.
- Sanal mikrofon gerekmez: Windows varsayılan çıkışı hoparlör/monitör olsun (sessize al), Kulaklık = bağlı kulaklığın (örn. QCY H3 Lite). Uygulama kulaklıkları otomatik tanır.
- Kulaklık Windows varsayılanı olarak kalacaksa sanal mikrofon kullan (Kaynak = WessAudio Sanal Mikrofon).

## Discord / OBS'de kullanım

1. İlk açılışta **Kurulum sihirbazı** çıkar: mikrofonunu seç, **Sanal mikrofonu kur** düğmesine bas (sürücü VB-Audio'nun resmi sitesinden indirilir, yönetici izni ister).
2. WessAudio'da çıkış otomatik **WessAudio Sanal Mikrofon** olur.
3. Discord/OBS'de mikrofon olarak **CABLE Output** seç (Windows cihazı bu adla gösterir).

Sihirbazı istediğin zaman overlay menüsünden yeniden açabilirsin.

Kulaklık yerine hoparlöre çıkış verme, yoksa geri besleme (yankı) olur.

## Özellikler

- **AI Gürültü Engelleme (RNNoise):** Sinir ağı konuşmayı gürültüden ayırır; klavye, fan, klima ve arka plan sesini keser. Güç ayarlı, ~10 ms gecikme, tamamen yerel (internet/bulut yok)
- **Ses zinciri:** High-Pass → AI Gürültü Engelleme → Noise Gate → 5 bant EQ (shelf + peaking) → De-Esser → Kompresör (soft-knee) → Soft Limiter
- **Overlay:** Köşede küçük, tıklanmayan durum göstergesi; 4 stil (Etiket, Nokta, Seviye, Detaylı) ve 4 köşe seçeneği
- **Arka plan:** X'e basınca sistem tepsisine küçülür ve çalışmaya devam eder; tepsi simgesi → sağ tık → Çıkış
- **Ortamı dinle (3/5 sn):** Sessiz ortamın seviyesini ölçüp Noise Gate eşiğini otomatik ayarlar
- Overlay'e isteğe bağlı CPU göstergesi (uygulamanın gerçek işlem gücü)
- Sessize alma düğmesi, ayarları hatırlama, açılınca motoru otomatik başlatma
- **Kompakt arayüz:** 980×640 pencere, Temizlik / Dinamik / Ekolayzer sekmeleri
- Hazır profiller: Yayın, Discord & Oyun, Erkek/Kalın Ses, Kadın/İnce Ses, Gürültülü Oda, Stüdyo Vokal, Bypass
- Kendi profilini kaydet
- Rust ile yazılmış ses motoru, sistem tepsisinde çalışır, hafif (~10 MB)

| Temizlik (AI gürültü engelleme) | Dinamik | Ekolayzer |
|---|---|---|
| ![Temizlik](docs/screenshots/01-temizlik.png) | ![Dinamik](docs/screenshots/03-dinamik.png) | ![EQ](docs/screenshots/04-ekolayzer.png) |

![Kulaklık / SoundHub](docs/screenshots/07-kulaklik.png)

## Kaynaktan derleme

Windows'ta `TEK-TIK-KUR.bat` dosyasına çift tıkla. Uygulama derlenir, masaüstüne kısayol konur ve açılır (Node.js ve Rust kurulu olmalı). Sorun olursa `kurulum-log.txt` dosyasına bak.

Geliştirici komutları:

```
npm install
npm run tauri dev
npm run tauri build
cd src-tauri && cargo test
```

## Yeni sürüm yayınlama (geliştirici için)

```
git tag v0.8.0
git push origin v0.8.0
```

GitHub Actions Windows kurucusunu otomatik derler ve **Releases** sayfasına yükler.

## Gizlilik

Tüm ses işleme bilgisayarında, Rust ile yerel olarak yapılır. Ses hiçbir yere gönderilmez; uygulama internet bağlantısı kullanmaz.
