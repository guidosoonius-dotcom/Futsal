# Futsal

Een korte zaalvoetbalgame voor de iPhone, met Alphia 1 in de hoofdrol. Nu in fase 0: één speelbare wedstrijd met blokpoppetjes.

- [Game design document](docs/game-design-document.md)

## Zelf draaien

```bash
npm install
npm run dev      # speel lokaal; op een computer: pijltjes of WASD, shift is sprint, J is pass, K is schot
npm test         # controleert spelregels en besturing
npm run balans   # laat de computer wedstrijden spelen en toont de cijfers
npm run build    # maakt één bestand: dist/index.html
```

## Indeling

| Map | Inhoud |
|---|---|
| `src/sim` | De wedstrijd zelf: bal, regels, computerspelers. Weet niets van het scherm |
| `src/data` | Spelers en tegenstanders |
| `src/render` | Zaal, poppetjes en camera (Three.js) |
| `src` | Menu, aanraakbesturing en geluid |
| `scripts` | Balansmeting en de robot die meespeelt |
