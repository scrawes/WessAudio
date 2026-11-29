# Değişiklikler

## 0.8.0
- Yeni: ilk açılışta Kurulum sihirbazı (mikrofon seç, sanal mikrofonu kur, Discord/OBS adımı); overlay menüsünden yeniden açılır
- Sanal mikrofon uygulama içinde "WessAudio Sanal Mikrofon" olarak görünür; sürücü VB-Audio'nun resmi sitesinden indirilir
- Web sayfası yeniden tasarlandı

## 0.7.0
- Yeni: AI Gürültü Engelleme (RNNoise, yerel sinir ağı), güç ayarlı
- Performans: EQ/filtre katsayıları sadece ayar değişince hesaplanır; seviye çubukları örnek başına değil bölme başına dB'ye çevrilir; de-esser log hesabı sadece eşik aşılınca
- Kulaklık sekmesi geçişi yumuşatıldı, boyut zıplaması giderildi
- Masaüstü kısayolu yeni logoyla, uygulama her kurulumda yeniden derlenir
- CI: tsc ve cargo test eklendi

## 0.6.x
- Kulaklık EQ (SoundHub), gerçek aygıt seçimi, ortamı dinle, overlay stilleri + CPU göstergesi, tepsiye küçülme, kayıtlı profiller
