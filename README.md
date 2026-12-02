<div align="center">

# Boveya Audio

Mikrofon sesi için gerçek zamanlı işleme uygulaması.
Yapay zekâ destekli gürültü engelleme, ekolayzer ve dinamik işleme araçlarını tek uygulamada sunar.

[Web sitesi](https://scrawes.github.io/BoveyaAudio/) · [İndir](https://github.com/scrawes/BoveyaAudio/releases/latest) · [Sürüm notları](CHANGELOG.md)

![Boveya Audio](docs/screenshots/02-motor-aktif.png)

</div>

## Genel bakış

Boveya Audio, mikrofon girişini gerçek zamanlı işleyerek Discord, OBS, Zoom ve benzeri uygulamalara temiz ses iletir. Ses işleme tamamen yerel olarak yapılır; ses verisi bilgisayardan çıkmaz.

**Platform:** Windows 10 ve 11 (64 bit)

## Özellikler

| Özellik | Açıklama |
|---|---|
| Yapay zekâ gürültü engelleme | RNNoise sinir ağı ile klavye, fan ve arka plan gürültüsü bastırılır. Güç ayarlanabilir, ek gecikme yaklaşık 10 ms'dir. |
| Ses işleme zinciri | AI gürültü engelleme, High-Pass, Noise Gate, 5 bantlı ekolayzer, De-Esser, kompresör ve soft limiter. |
| Otomatik gürültü ölçümü | 3 veya 5 saniyelik ortam ölçümüyle Noise Gate eşiği otomatik ayarlanır. |
| Profiller | Yayın, Discord ve oyun, erkek ve kadın ses, gürültülü oda, stüdyo vokal ve bypass profilleri hazırdır. Özel profil kaydedilebilir. |
| Ekran göstergesi | Köşede küçük bir durum göstergesi. 4 stil, 4 köşe, isteğe bağlı işlemci kullanımı. |
| Arka planda çalışma | Pencere kapatıldığında sistem tepsisine küçülür. Tepsi simgesinden çıkış yapılır. |
| Kurulum sihirbazı | İlk açılışta mikrofon seçimi ve sanal mikrofon kurulumunu yönlendirir. |

## Kurulum

1. [Releases](https://github.com/scrawes/BoveyaAudio/releases/latest) sayfasından `Boveya Audio_..._x64-setup.exe` dosyasını indirin.
2. Dosyayı çalıştırın ve kurulum sihirbazındaki adımları izleyin. Yönetici izni gerekmez.
3. Boveya Audio'yu açın ve ilk açılışta görüntülenen kurulum sihirbazını tamamlayın.

Uygulama henüz dijital olarak imzalanmamıştır. Windows SmartScreen uyarısı görüntülenirse **Ek bilgi** ve ardından **Yine de çalıştır** seçeneğini kullanın.

## Discord, OBS ve Zoom ile kullanım

Bu uygulamalar yalnızca Windows'ta tanımlı cihazlardan ses alabilir. Boveya Audio işlenmiş sesi sanal bir mikrofon cihazına gönderir.

1. Kurulum sihirbazında **Sanal mikrofonu kur** düğmesini kullanın. Sürücü olarak VB-Audio Virtual Cable, üreticinin resmi sitesinden indirilir ve yönetici izniyle kurulur.
2. Boveya Audio'da giriş olarak gerçek mikrofonunuzu, çıkış olarak **CABLE Input** cihazını seçin.
3. Discord, OBS veya Zoom'da mikrofon olarak **CABLE Output** cihazını seçin.

Sihirbaz, ekran göstergesi menüsündeki **Kurulum sihirbazını aç** seçeneğiyle yeniden açılabilir.

## Arayüz

| Temizlik | Dinamik | Ekolayzer |
|---|---|---|
| ![Temizlik](docs/screenshots/01-temizlik.png) | ![Dinamik](docs/screenshots/03-dinamik.png) | ![Ekolayzer](docs/screenshots/04-ekolayzer.png) |

| Ortam ölçümü | Kurulum sihirbazı |
|---|---|
| ![Ortam ölçümü](docs/screenshots/09-ortam-dinle.png) | ![Kurulum sihirbazı](docs/screenshots/11-kurulum-sihirbazi-1.png) |

![Ekran göstergesi stilleri](docs/screenshots/05-overlay-stilleri.png)

## Gizlilik

Ses işleme bilgisayarınızda yapılır ve ses verisi dışarıya gönderilmez. Uygulama yalnızca sanal mikrofon sürücüsünü indirirken internet bağlantısı kullanır.

## Geliştirme

Gereksinimler: Node.js 20 veya üzeri, Rust (stable) ve Windows için Visual Studio C++ Build Tools.

```
npm install
npm run tauri dev        # geliştirme modu
npm run tauri build      # kurulum dosyası üretimi
cd src-tauri && cargo test
```

Windows'ta kaynak koddan hızlı derleme için `KURULUM.bat` dosyası kullanılabilir. Betik gerekli araçları denetler, uygulamayı derler ve masaüstüne kısayol oluşturur. Hata durumunda ayrıntılar `kurulum-log.txt` dosyasına yazılır.

### Pro sürümü

Boveya Audio Pro aynı kaynak koddan, `pro` özelliği ile ayrı bir uygulama olarak derlenir. Çok bantlı kompresör, sıcaklık, oda efekti ve uygulama bazlı otomatik profil içerir.

```bash
npm run tauri:pro   # src-tauri/target/release/bundle/nsis altında "Boveya Audio Pro" kurulum dosyası
```

Pro derlemesi için kaynak: `src-tauri/tauri.pro.conf.json`, `src-tauri/icons-pro/`, `.env.pro`, `src-tauri/src/pro_dsp.rs`, `src-tauri/src/foreground.rs`.

### Proje yapısı

| Dizin | İçerik |
|---|---|
| `src/` | Arayüz (React, TypeScript, Tailwind CSS) |
| `src-tauri/src/dsp.rs` | Ses işleme zinciri |
| `src-tauri/src/denoise.rs` | RNNoise tabanlı gürültü engelleme |
| `src-tauri/src/audio_io.rs` | Cihaz listeleme ve ses akışları (cpal, WASAPI) |
| `src-tauri/src/lib.rs` | Uygulama çekirdeği, sistem tepsisi ve ekran göstergesi |
| `src-tauri/installer/` | Windows kurulum sihirbazı görselleri |
| `docs/` | Web sitesi ve ekran görüntüleri |

### Sürüm yayınlama

Sürüm etiketi gönderildiğinde GitHub Actions kurulum dosyasını derler ve Releases sayfasına yükler.

```
git tag v0.9.0
git push origin v0.9.0
```
