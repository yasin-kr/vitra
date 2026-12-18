# VİTRA · Kelebek Bahçesi

Türkçe, dokunmatik ve fare ile oynanan vitray bulmacası. İlk tur üç camla hareketi öğretir. İkinci tur aynı eseri dokuz cam ile yeniden kurar. İlerleme ve ses tercihi tarayıcıda saklanır. Aynı adres altında sonraki sürümler kaydı okur. Yerel dosyadan veya farklı bir alan adından kayıt otomatik taşınmaz.

## Geliştirme

Node.js 22.12 veya daha yeni bir sürüm ve npm kullanılır. İlk kurulumda aşağıdaki komutları proje dizininde çalıştır.

```sh
npm ci
npm run dev
```

- `npm run check` ile ESLint, Vitest, TypeScript ve üretim derlemesi çalışır.
- `npm run preview` son üretim çıktısını yerelde sunar.
- `npx playwright install chromium webkit` sonrasında `npm run test:e2e` masaüstü, Android ve iPhone ekran profillerini kontrol eder. Önce üretim derlemesi gerekir.
- `npm run format` kaynak dosyalarını biçimlendirir.

## Mimari

| Konum | Sorumluluk |
| --- | --- |
| src/domain/level.ts | Eserin SVG koordinatları, cam sınırları, tepsi sıralaması ve başlangıç açıları |
| src/domain/game.ts | Seçme, döndürme, yerleştirme ve tamamlama kuralları |
| src/domain/storage.ts | Kayıtları doğrulama ve geri yükleme |
| src/game/geometry.ts | Parmak teması, ekran ölçeği, yuva mesafesi ve konum dönüşümleri |
| src/game/useMovement.ts | Fare, kalem ve dokunma olayları, yakalama, iptal ve animasyon süresi |
| src/game/useGame.ts | Tur, geri alma, geri bildirim ve ses olayları |
| src/components | Vitray, camlar, tepsi, yardım ve arka plan |
| src/audio | Sönümlü titreşimler ve sürtünmeden oluşturulan yerel sesler |
| src/styles | Görünüm, hareketler ve azaltılmış hareket tercihi |
| tests ve e2e | Oyun mantığı ve tarayıcı etkileşimleri |

Bir camın tepside, sürükleme sırasında ve vitraya yerleştiğinde kullandığı sınır aynı SVG yoludur. Kullanıcı camı bıraktığında taşıyıcı, ekran koordinatları hesaplanan yuvaya doğru ilerler. Camın son konumu sabit kalır. Parıltı ayrı bir katmanda gösterilir. Hareketi azaltma ayarı açıkken cam doğrudan yerleşir.

## Yayın

GitHub Pages için hedef depo `yasin-kr/vitra`. Deponun Pages ayarlarında yayın kaynağı olarak GitHub Actions seçilir. Ana dal `main` olarak ayarlanır. Denetimler ve tarayıcı testleri başarılı olduğunda iş akışı `dist` klasörünü yayımlar. Pull request görevleri testleri çalıştırır ve yayın yapmaz. Vite göreli yollar ürettiği için proje alt dizininden çalışır. Sürüm numarası oyun içindeki yardım penceresindedir.

## Oynanış kontrolleri

1. Camı kenarından tutup sürükle. Tuttuğun nokta parmağını izlemeli.
2. Yanlış yuvaya bırak. Cam tepsiye dönmeli, yeni hamle kaydedilmemeli.
3. Döndürdükten hemen sonra sürükle. Doğru yuvada yalnızca ilgili camın parlamasını kontrol et.
4. Sesi kapat, sayfayı yenile ve kaydını doğrula.
5. Üç camı ve ardından dokuz camı tamamla. Son yerleştirmede vitray aynı konumda kalmalı.

## Varlıklar

Kelebek görseli VİTRA konsept çalışmasından gelir. Cormorant Garamond ve Jost tiplerinin SIL Open Font License metinleri public/assets dizinindedir. Sesler tarayıcıda sentezlenir. Harici bir ses hizmeti veya API anahtarı gerekmez.
