<div align="center">

# ⬡ Ledger Envoy

**Ein KI-Agent, der deine Krypto-Wallet bedient — und niemals einen Cent ohne dich bewegen kann.**

*Der Agent schlägt vor · du bestätigst · dein Ledger erzwingt es.*

🌐 **Live-Demo → https://kimilooo.github.io/ledger-envoy/**

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Türkçe](README.tr.md)

</div>

---

**Ledger Envoy** ist ein KI-Agent, der deine Krypto-Wallet über das offizielle [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) bedient. Du gibst ihm ein Ziel in natürlicher Sprache; er plant und bereitet die Aktion vor — aber **jede Geldbewegung muss von dir auf deinem Ledger-Gerät signiert werden**. Die KI darf frei lesen; ausgeben kann sie nie ohne deine Bestätigung am Gerät.

### Warum das wichtig ist
Einer KI deine privaten Schlüssel zu geben ist gefährlich — Halluzination, Prompt-Injection oder Bösartigkeit, und deine Wallet ist leer. Ein reiner Lese-Agent ist nutzlos. **Ledger Envoy löst diesen Widerspruch:** der Agent ist beim *Planen* voll fähig, aber der *Geldweg ist physisch durch deinen Ledger gesperrt*. Du bekommst die Stärke des Agenten, ohne ihm dein Geld anzuvertrauen.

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

<div align="center">
<sub>Basiert auf Ledgers AI Tools · <b>der Agent schlägt vor · du bestätigst · dein Ledger erzwingt es</b></sub>
</div>
