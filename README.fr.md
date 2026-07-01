<div align="center">

# ⬡ Ledger Envoy

**Un agent IA qui pilote votre portefeuille crypto — et ne peut jamais bouger un centime sans vous.**

*L'agent propose · vous approuvez · votre Ledger fait respecter.*

🌐 **Démo en ligne → https://kimilooo.github.io/ledger-envoy/**

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Türkçe](README.tr.md)

</div>

---

**Ledger Envoy** est un agent IA qui pilote votre portefeuille crypto via le [Ledger Wallet CLI](https://developers.ledger.com/docs/ai-tools/ledger-cli) officiel. Vous lui donnez un objectif en langage naturel ; il planifie et prépare l'action — mais **chaque mouvement d'argent doit être signé par vous sur votre appareil Ledger**. L'IA peut lire librement ; elle ne peut jamais dépenser sans votre approbation sur l'appareil.

### Pourquoi c'est important
Confier ses clés privées à une IA est dangereux — hallucination, injection de prompt ou malveillance, et votre portefeuille est vidé. Un agent en lecture seule est inutile. **Ledger Envoy résout cette tension :** l'agent est pleinement capable de *planifier*, mais le *chemin de l'argent est physiquement verrouillé par votre Ledger*. Vous obtenez la puissance de l'agent sans lui confier vos fonds.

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

<div align="center">
<sub>Construit sur les AI Tools de Ledger · <b>l'agent propose · vous approuvez · votre Ledger fait respecter</b></sub>
</div>
