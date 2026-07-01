<div align="center">

# ⬡ Ledger Envoy

**An AI agent that runs your crypto wallet — and can never move a cent without you.**

*The agent proposes · you approve · your Ledger enforces.*

🌐 **Live demo → https://kimilooo.github.io/ledger-envoy/**

**English** · [Français](#-français) · [Deutsch](#-deutsch) · [Türkçe](#-türkçe)

</div>

---

## 🇬🇧 English

**Envoy** is an AI agent that operates your crypto wallet through the official [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli). You give it a goal in plain language; it plans and prepares the action — but **every money-move must be signed by you on your Ledger device**. The AI can read freely; it can never spend without your on-device approval.

### Why it matters
Giving an AI agent your private keys is dangerous — if it hallucinates, gets prompt-injected, or is malicious, your wallet is gone. A read-only agent is useless. **Envoy resolves that tension:** the agent is fully capable at *planning*, but the *money path is physically gated by your Ledger*. You get the agent's power without trusting the agent with your funds.

### What it does
- **Show my balances** — read-only, no signing
- **Swap 0.1 ETH → USDC** — fetch a quote, then sign on your Ledger
- **Rebalance to 50/50 ETH·BTC** — plans the swaps, you approve each
- **Best USDC yield** — finds the best safe stablecoin yield (DeFiLlama), then prepares the move
- **Recent transactions** · **Is my device genuine?**

### Two device modes
- **Emulator** — the [Speculos](https://github.com/LedgerHQ/speculos) device simulator; test the full flow without hardware.
- **Real Ledger** — connect your physical Ledger over USB (WebHID, Chrome/Edge). You review and approve on the device itself; your keys never leave it.

### Languages
The whole interface is available in **English, French, German and Turkish** — switch with the toggle in the top-right.

### Run locally
```bash
npm install
npm run dev:all      # starts the CLI bridge + the app
# open http://localhost:5174
```
Optional — the **Emulator** mode needs a local Speculos (via Docker):
```bash
docker run -d --name speculos -p 5000:5000 \
  -v /path/to/eth-app:/apps ghcr.io/ledgerhq/speculos \
  --model nanosp --display headless --api-port 5000 /apps/eth.elf
```
On the **live site**, the **Real Ledger** mode works out of the box (WebHID, no backend); the balances/quotes shown there are demo data.

### Optional: Claude
Add `VITE_ANTHROPIC_API_KEY` to `.env` to power the agent with Claude (like the Ledger Agent CLI). Without a key, a built-in keyless planner runs the same flows.

> **Note:** on-device signing is real (a genuine `r/s/v` signature comes back from the device). Balances and quotes are demo data unless a funded account is configured.

---

## 🇫🇷 Français

**Envoy** est un agent IA qui pilote votre portefeuille crypto via le [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) officiel. Vous lui donnez un objectif en langage naturel ; il planifie et prépare l'action — mais **chaque mouvement d'argent doit être signé par vous sur votre appareil Ledger**. L'IA peut lire librement ; elle ne peut jamais dépenser sans votre approbation sur l'appareil.

### Pourquoi c'est important
Confier ses clés privées à une IA est dangereux — hallucination, injection de prompt ou malveillance, et votre portefeuille est vidé. Un agent en lecture seule est inutile. **Envoy résout cette tension :** l'agent est pleinement capable de *planifier*, mais le *chemin de l'argent est physiquement verrouillé par votre Ledger*. Vous obtenez la puissance de l'agent sans lui confier vos fonds.

### Ce qu'il fait
- **Afficher mes soldes** — lecture seule, sans signature
- **Échanger 0,1 ETH → USDC** — obtient un devis, puis vous signez sur le Ledger
- **Rééquilibrer à 50/50 ETH·BTC** — planifie les échanges, vous approuvez chacun
- **Meilleur rendement USDC** — trouve le meilleur rendement stable sûr (DeFiLlama), puis prépare l'opération
- **Transactions récentes** · **Mon appareil est-il authentique ?**

### Deux modes d'appareil
- **Émulateur** — le simulateur [Speculos](https://github.com/LedgerHQ/speculos) ; testez tout le flux sans matériel.
- **Vrai Ledger** — connectez votre Ledger physique en USB (WebHID, Chrome/Edge). Vous vérifiez et approuvez sur l'appareil ; vos clés ne le quittent jamais.

### Langues
Toute l'interface est disponible en **anglais, français, allemand et turc** — changez via le sélecteur en haut à droite.

### Lancer en local
```bash
npm install
npm run dev:all      # démarre le pont CLI + l'app
# ouvrez http://localhost:5174
```
Sur le **site en ligne**, le mode **Vrai Ledger** fonctionne directement (WebHID, sans backend) ; les soldes/devis y sont des données de démo.

> **Note :** la signature sur l'appareil est réelle (une vraie signature `r/s/v` revient de l'appareil). Les soldes et devis sont des données de démonstration sauf si un compte approvisionné est configuré.

---

## 🇩🇪 Deutsch

**Envoy** ist ein KI-Agent, der deine Krypto-Wallet über das offizielle [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) bedient. Du gibst ihm ein Ziel in natürlicher Sprache; er plant und bereitet die Aktion vor — aber **jede Geldbewegung muss von dir auf deinem Ledger-Gerät signiert werden**. Die KI darf frei lesen; ausgeben kann sie nie ohne deine Bestätigung am Gerät.

### Warum das wichtig ist
Einer KI deine privaten Schlüssel zu geben ist gefährlich — Halluzination, Prompt-Injection oder Bösartigkeit, und deine Wallet ist leer. Ein reiner Lese-Agent ist nutzlos. **Envoy löst diesen Widerspruch:** der Agent ist beim *Planen* voll fähig, aber der *Geldweg ist physisch durch deinen Ledger gesperrt*. Du bekommst die Stärke des Agenten, ohne ihm dein Geld anzuvertrauen.

### Was er kann
- **Meine Guthaben anzeigen** — nur lesen, keine Signatur
- **0,1 ETH → USDC tauschen** — holt ein Angebot, dann signierst du auf dem Ledger
- **Auf 50/50 ETH·BTC ausbalancieren** — plant die Tauschs, du bestätigst jeden
- **Beste USDC-Rendite** — findet die beste sichere Stablecoin-Rendite (DeFiLlama), dann wird der Schritt vorbereitet
- **Letzte Transaktionen** · **Ist mein Gerät echt?**

### Zwei Gerätemodi
- **Emulator** — der [Speculos](https://github.com/LedgerHQ/speculos)-Gerätesimulator; teste den ganzen Ablauf ohne Hardware.
- **Echter Ledger** — verbinde deinen physischen Ledger per USB (WebHID, Chrome/Edge). Du prüfst und bestätigst am Gerät selbst; deine Schlüssel verlassen es nie.

### Sprachen
Die gesamte Oberfläche gibt es in **Englisch, Französisch, Deutsch und Türkisch** — umschaltbar oben rechts.

### Lokal starten
```bash
npm install
npm run dev:all      # startet die CLI-Brücke + die App
# öffne http://localhost:5174
```
Auf der **Live-Seite** funktioniert der Modus **Echter Ledger** direkt (WebHID, ohne Backend); die dort gezeigten Guthaben/Angebote sind Demodaten.

> **Hinweis:** die Signatur am Gerät ist echt (eine echte `r/s/v`-Signatur kommt vom Gerät zurück). Guthaben und Angebote sind Demodaten, sofern kein finanziertes Konto eingerichtet ist.

---

## 🇹🇷 Türkçe

**Envoy**, kripto cüzdanını resmi [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) üzerinden yöneten bir yapay zekâ ajanıdır. Ona doğal dilde bir hedef verirsin; planlar ve işlemi hazırlar — ama **her para hareketi Ledger cihazında senin tarafından imzalanmalıdır**. Yapay zekâ serbestçe okuyabilir; cihazdaki onayın olmadan asla harcayamaz.

### Neden önemli
Bir yapay zekâya özel anahtarlarını vermek tehlikelidir — halüsinasyon, prompt enjeksiyonu ya da kötü niyet, ve cüzdanın boşalır. Salt-okunur bir ajan ise işe yaramaz. **Envoy bu gerilimi çözer:** ajan *planlamada* tamamen yeteneklidir, ama *para yolu fiziksel olarak Ledger'inle kilitlidir*. Ajanın gücünü, paranı ona emanet etmeden elde edersin.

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
<sub>Built on Ledger's AI Tools · <b>the agent proposes · you approve · your Ledger enforces</b></sub>
</div>
