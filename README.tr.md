<div align="center">

# ⬡ Ledger Envoy

**Kripto cüzdanını yöneten bir yapay zekâ ajanı — ve sensiz asla tek kuruş bile hareket ettiremez.**

*Ajan önerir · sen onaylarsın · Ledger'in uygular.*

🌐 **Canlı demo → https://kimilooo.github.io/ledger-envoy/**

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Türkçe**

</div>

---

**Ledger Envoy**, kripto cüzdanını resmi [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) üzerinden yöneten bir yapay zekâ ajanıdır. Ona doğal dilde bir hedef verirsin; planlar ve işlemi hazırlar — ama **her para hareketi Ledger cihazında senin tarafından imzalanmalıdır**. Yapay zekâ serbestçe okuyabilir; cihazdaki onayın olmadan asla harcayamaz.

### Neden önemli
Bir yapay zekâya özel anahtarlarını vermek tehlikelidir — halüsinasyon, prompt enjeksiyonu ya da kötü niyet, ve cüzdanın boşalır. Salt-okunur bir ajan ise işe yaramaz. **Ledger Envoy bu gerilimi çözer:** ajan *planlamada* tamamen yeteneklidir, ama *para yolu fiziksel olarak Ledger'inle kilitlidir*. Ajanın gücünü, paranı ona emanet etmeden elde edersin.

### Neler yapar
- **Bakiyelerimi göster** — salt okunur, imza yok
- **0,1 ETH → USDC takas et** — teklif alır, sonra Ledger'de imzalarsın
- **50/50 ETH·BTC'ye dengele** — takasları planlar, her birini onaylarsın
- **En iyi USDC getirisi** — en iyi güvenli stablecoin getirisini bulur (DeFiLlama), sonra hamleyi hazırlar
- **Son işlemler** · **Cihazım orijinal mi?**

### İki cihaz modu
- **Emülatör** — [Speculos](https://github.com/LedgerHQ/speculos) cihaz simülatörü; tüm akışı donanımsız test et.
- **Gerçek Ledger** — fiziksel Ledger'ini USB ile bağla (WebHID, Chrome/Edge). Cihazın üzerinde inceler ve onaylarsın; anahtarların cihazdan hiç çıkmaz.

### Diller
Tüm arayüz **İngilizce, Fransızca, Almanca ve Türkçe** olarak mevcuttur — sağ üstteki düğmeyle değiştir.

### Yerelde çalıştır
```bash
npm install
npm run dev:all      # CLI köprüsünü + uygulamayı başlatır
# http://localhost:5174 adresini aç
```
**Canlı sitede**, **Gerçek Ledger** modu doğrudan çalışır (WebHID, backend gerekmez); orada gösterilen bakiyeler/teklifler demo verisidir.

> **Not:** cihazdaki imzalama gerçektir (cihazdan gerçek bir `r/s/v` imzası döner). Fonlu bir hesap ayarlanmadıkça bakiyeler ve teklifler demo verisidir.

---

<div align="center">
<sub>Ledger'in AI Tools'u üzerine inşa edildi · <b>ajan önerir · sen onaylarsın · Ledger'in uygular</b></sub>
</div>
