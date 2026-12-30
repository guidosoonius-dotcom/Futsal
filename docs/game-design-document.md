# Alphia 1: de zaalvoetbalgame

**Game design document, versie 0.3** · 30 december 2026 · Werktitel, nog te kiezen

Hoe je dit leest:

- ✅ **Besloten**: door Guido gekozen.
- 🔶 **Voorstel**: ingevuld om verder te kunnen, mag om.
- ❓ **Open**: hiervoor is informatie van het team nodig. Alles staat bij elkaar in [hoofdstuk 12](#12-wat-we-nog-van-het-team-nodig-hebben).

---

## 1. De game in het kort

Je speelt met Alphia 1 de zaalvoetbalcompetitie in de 5e klasse 02, tegen de echte tegenstanders uit de poule. Eén wedstrijd duurt ongeveer 4 minuten. Je bestuurt de speler aan de bal, wisselt door, laadt de speciale actie van je teamgenoten op en ziet na afloop de stand veranderen.

| Onderdeel | Keuze | |
|---|---|---|
| Speelstijl | Arcade, live actie: joystick en 2 knoppen, automatisch wisselen van speler | ✅ |
| Beeld | Cartoon 3D: poppetjes met grote, herkenbare hoofden | ✅ |
| Platform | Webgame via een link, op de iPhone, liggend | ✅ |
| Spelers | Eén speler tegen de computer | ✅ |
| Wedstrijd | 2 x 1,5 minuut, 4 tegen 4 plus keepers | ✅ |
| Regels | Arcade met zaalgevoel | ✅ |
| Competitie | De echte poule, met echte clubnamen | ✅ |
| Teamgenoten | Eigen sterke punten, speciale actie, juichmoment en groei | ✅ |

### Drie uitgangspunten

Bij twijfel over een functie toetsen we aan deze drie, in deze volgorde.

1. **Binnen 10 seconden aan de bal.** Eén tik vanaf het beginscherm en je speelt. Geen lange menu's, geen uitleg die je moet lezen.
2. **Dat zijn wij.** Je herkent iedereen aan zijn hoofd, zijn actie en zijn juichmoment, zonder naambordje.
3. **Nog één wedstrijd.** Er staat altijd iets op het spel: de stand, een speler die bijna een punt groeit, of ARC 2.

### Wat de eerste versie niet is

Geen online multiplayer, geen transfers, geen kaarten of blessures, geen aankopen, geen spelersnamen van tegenstanders.

---

## 2. Een speelsessie

```text
Beginscherm ──> Voorbeschouwing ──> Wedstrijd ──> Uitslag ──> Stand + groei ──> volgende wedstrijd
   1 tik       tegenstander, basis    ± 4 min    held van     andere uitslagen      1 tik
                                                de wedstrijd
```

| Moment | Duur 🔶 |
|---|---|
| Voorbeschouwing, over te slaan | 5 s |
| Eerste helft | 90 s |
| Wisselen van speelhelft | 3 s |
| Tweede helft | 90 s |
| Doelpunten en herhalingen, ongeveer 6 x 5 s | 30 s |
| Uitslag en stand | 15 s |
| **Totaal** | **ongeveer 4 minuten** |

Er is geen echte rust. In het district wisselen teams ook direct van speelhelft [1], dus dat klopt met hoe jullie spelen.

---

## 3. De wedstrijd

### Veld en camera 🔶

- Speelveld van **40 x 20 meter**, het echte zaalvoetbalveld [1]. Versie 0.2 had 32 x 18; dat bleek te krap, zie [Speelgevoel](#speelgevoel-wat-we-leerden-van-de-eerste-versie).
- Doelen van 3 x 2 meter, zoals in het echt.
- Camera schuin van opzij, ongeveer 25 meter veld in beeld. Hij volgt de bal en zoomt iets uit bij een counter.
- Pijltjes aan de rand van het scherm wijzen teamgenoten buiten beeld aan.

### Besturing

Links zit een zwevende joystick: die verschijnt waar je duim landt. Rechts zitten twee grote knoppen.

| | Jullie hebben de bal | De tegenstander heeft de bal |
|---|---|---|
| **Joystick** | Lopen. Duim voorbij de ring: sprinten | Lopen. Duim voorbij de ring: sprinten |
| **Knop A** | Tik: pass in de richting van de joystick. Vasthouden: harde, diepe pass | Tik: wissel naar de speler het dichtst bij de bal |
| **Knop B** | Vasthouden om kracht te laden, loslaten is schieten. Joystick bepaalt de hoek | Tik: bal afpakken. Vasthouden: druk zetten en meebewegen |
| **Actieknop** | Verschijnt alleen als de actiemeter vol is | Verschijnt alleen als de actiemeter vol is |

- **Automatisch wisselen:** na een pass bestuur je direct de ontvanger. Bij balverlies krijg je de dichtstbijzijnde verdediger.
- **Richthulp:** een pass zoekt de beste teamgenoot binnen 35 graden van je joystick. Een ring laat vooraf zien wie dat is: wit is vrij, rood betekent dat er iemand tussen staat. De ontvanger ligt vast zodra je de knop indrukt, dus een uitschietende duim verandert niets meer. Schoten krijgen lichte hulp richting het doel.
- **Hulp bij de aanname:** de ontvanger loopt zelf naar de bal, tot je je duim duidelijk een andere kant op beweegt.
- **Voorinvoer:** druk je vlak voor balontvangst al op schieten, dan schiet je speler in één keer. Zo ontstaan een-tweetjes en intikkers.

### De bal 🔶

De bal rolt altijd vrij. De dribbelaar tikt hem om de paar passen aan:

| | Rustig lopen | Sprinten |
|---|---|---|
| Afstand tot de voet | ongeveer 0,4 meter | ongeveer 0,8 meter, met uitschieters tot 0,9 |
| Tikken | elke 0,3 seconde, kort | elke 0,4 seconde, lang |
| Risico | Bal afgeschermd met je lichaam | Een verdediger die eerder bij de bal is, pakt hem af |

- Hoe hoger de techniek, hoe korter en zuiverder de tikken.
- Passen en schieten kan alleen als de bal binnen 1 meter ligt. Anders loopt de speler er eerst naartoe.
- Wie de bal verovert, heeft 0,8 seconde rust. Wie hem kwijt is, kan hem 1,4 seconde niet terugpakken.

### Speelgevoel: wat we leerden van de eerste versie

Guido speelde versie 0.2 en vond die lastig, met passes die matig aankwamen, een vastgeplakte bal, een (te) arcade gevoel en misschien een te klein veld. We hebben opgezocht hoe andere games en echt zaalvoetbal dit doen, en in de eigen wedstrijd gemeten waar het misging.

| Opmerking | Wat we vonden | Wat er veranderde |
|---|---|---|
| **Lastig** | Een speler had de bal meestal maar een halve seconde, en de bal wisselde 22 keer per minuut van ploeg | Verdedigers houden afstand en happen minder vaak. Drie niveaus: Rustig, Normaal en Pittig |
| **Passes** | Richthulp staat bij EA standaard aan [8]. Bij ons werd de ontvanger pas bij het loslaten gekozen | Ontvanger vast bij het indrukken, rode of witte ring, helft minder afwijking |
| **Vastgeplakt** | De bal zat letterlijk aan de speler vast. Het advies van ontwikkelaars is juist: een losse bal die bij elke aanraking een zetje krijgt [9] | Losse bal met tikken, zie hierboven |
| **Te arcade** | Echte zaalvoetballers wandelen en joggen ongeveer driekwart van hun afstand [10]. Bij ons rende iedereen bijna altijd | Lagere topsnelheid, trager optrekken, sprinten alleen als je het zelf wilt |
| **Te klein veld** | Meer ruimte per speler geeft minder balverlies en minder duels [11]. Wij hadden 58 m² per speler, echt is het 80 | Het echte veld van 40 x 20 |

Gemeten met de robot tegen RKDEO 4, versie 0.2 tegenover versie 0.3 op Normaal:

| | Was | Is |
|---|---|---|
| Passes die aankomen, robot en tegenstander samen | 74% | 85% |
| Balwissels per minuut | 22 | 14 |
| Ruimte bij de aanname | 1,8 m | 2,3 m |
| Tijd aan de bal, middelste waarde | 0,5 s | 0,7 s |
| Passes per minuut, beide teams | 43 | 26 |
| Afstand tussen speler en bal | 0,5 m, altijd gelijk | 0,4 tot 0,9 m, steeds anders |

### Regels

| Situatie | In de game 🔶 | Verschil met echt |
|---|---|---|
| Bal over de zijlijn | Intrap, binnen 4 seconden, als pass of dribbel | Niet direct scoren, zelfde als echt [1] |
| Bal over de achterlijn | Doelworp of hoekschop, direct hervat | Direct scoren uit een hoekschop mag, zelfde als echt [1] |
| Overtreding | Alleen bij een mislukte tackle van achteren: vrije trap | Geen kaarten, geen opgetelde fouten |
| Overtreding in het strafschopgebied | Strafschop van 6 meter | Zelfde als echt [1] |
| Wisselen | Doorlopend, met één tik | Zelfde als echt [1] |
| Klok | Staat stil bij doelpunten en strafschoppen | |
| Gelijkspel | Blijft gelijk: 1 punt | Zelfde als echt |

**Strafschop:** de schutter kiest met de joystick een hoek en laadt kracht. Bij een strafschop tegen kies je zelf de duik van Ernst-Jan.

### Wisselen en vermoeidheid 🔶

Jullie zijn met 8: Ernst-Jan op doel, 4 veldspelers en 3 wissels. Sprinten kost energie. Onder de 30% wordt een speler zichtbaar trager en rood in zijn gezicht. Tik op een wisselspeler in beeld en hij vervangt de meest vermoeide veldspeler. Op de bank herstelt een speler in ongeveer 30 seconden.

Dit maakt de hele selectie belangrijk: met dezelfde vier spelers uitspelen lukt, maar kost je de laatste halve minuut.

### De actiemeter 🔶

Het team deelt één meter van 100 punten. Wie de bal heeft (of verdedigt) als je op de actieknop drukt, voert zijn eigen actie uit. Dat is de keuze: bewaar je de meter voor Steven voor het doel, of gebruik je hem nu met Sander achterin?

| Gebeurtenis | Punten |
|---|---|
| Geslaagde pass | +2 |
| Bal veroverd | +8 |
| Schot op doel, redding of doelpunt | +10 |
| Tegendoelpunt | +15 |

Naar schatting is de meter 2 tot 3 keer per wedstrijd vol. De extra punten bij een tegendoelpunt zijn de enige hulp voor wie achterstaat, en die is zichtbaar. De computer wordt nooit stiekem beter of slechter tijdens een wedstrijd.

### Streefwaarden voor de balans 🔶

Hierop stellen we de wedstrijd af in fase 0 en 1.

| Meting | Doel |
|---|---|
| Doelpunten per wedstrijd, beide teams samen | 3 tot 6 |
| Schoten per wedstrijd, beide teams samen | 12 tot 16 |
| Winst van een gemiddelde speler op niveau Normaal, tegen een gelijkwaardige ploeg | 50 tot 60% |
| Langste tijd zonder kans of balverovering | 15 seconden |

---

## 4. Het team

Tenue: effen oranje shirt, zwarte broek, witte kousen. Keeper: blauw shirt met lange mouwen, zwarte broek, witte kousen en handschoenen. Zonder merklogo's.

### Eigenschappen

Elke veldspeler heeft vijf scores van 1 tot 10. **Iedereen begint met precies 30 punten in totaal** 🔶: de verdeling verschilt, maar niemand is de slechtste. Dat scheelt discussie in de kleedkamer.

| Score | Wat het doet 🔶 |
|---|---|
| Snelheid | Topsnelheid van 5,3 (score 1) tot 7,1 meter per seconde (score 10). Zonder sprint 60% daarvan |
| Schot | Balsnelheid van 15 tot 24 meter per seconde, en een zuiverder schot |
| Techniek | Zuiverheid van de pass, en bal dicht aan de voet |
| Verdedigen | Kans op balverovering: 42%, plus 5% per punt verschil met de techniek van de tegenstander, en 20% extra als de bal los van de voet ligt |
| Conditie | Sprinten van 7 (score 1) tot 15 seconden (score 10) voor de energie op is |

### De selectie

> **Let op:** de rollen, scores en acties hieronder zijn willekeurig verdeeld, zodat er een speelbaar team staat. Ze zeggen niets over hoe jullie echt spelen. Alleen de namen, het uiterlijk en Ernst-Jan als keeper komen van de teamfoto. ❓

| Speler | Herkenbaar aan | Voorlopige rol | Sne | Sch | Tec | Ver | Con |
|---|---|---|---|---|---|---|---|
| **Marius** | Heel kort haar, geen baard | Spelmaker | 5 | 5 | 9 | 5 | 6 |
| **Steven** | Donker haar, volle donkere baard | Kanon | 4 | 9 | 5 | 6 | 6 |
| **Sander** | Kort lichtbruin haar, baard | Slot op de deur | 5 | 5 | 5 | 9 | 6 |
| **Rachid** | Kaal, stoppelbaard | Motor | 6 | 5 | 4 | 6 | 9 |
| **Jonathan** | Donkere krullen, stoppelbaard | Sprinter | 9 | 6 | 6 | 3 | 6 |
| **Guido** | Kort donker haar, omhoog gekamd | Alleskunner | 6 | 6 | 6 | 6 | 6 |
| **Alex** | Kort donker haar, geen baard | Dribbelaar | 6 | 6 | 8 | 4 | 6 |

| Keeper | Herkenbaar aan | Reflex | Bereik | Uitkomen | Uitworp |
|---|---|---|---|---|---|
| **Ernst-Jan** | Donker haar, korte baard, blauw shirt | 8 | 8 | 7 | 7 |

Ernst-Jan keept zelf. Je bestuurt hem bij de uitworp, bij strafschoppen en met zijn speciale actie.

### Speciale acties 🔶

| Speler | Actie | Effect |
|---|---|---|
| Ernst-Jan | **De Muur** | 5 seconden lang een veel groter bereik. In te zetten als de tegenstander aanvalt |
| Marius | **Splijtpass** | De tegenstander staat een tel stil, de pass komt altijd aan |
| Steven | **Kanonskogel** | Schot op volle kracht. De keeper heeft half zoveel kans en vliegt met bal en al het net in |
| Sander | **Grendel** | De eerstvolgende tackle binnen 2,5 meter lukt altijd en start een counter |
| Rachid | **Tweede adem** | De energie van het hele team is weer vol, plus 15% snelheid voor 6 seconden |
| Jonathan | **Turbo** | 3 seconden lang 40% sneller |
| Guido | **Een-twee-drie** | Drie passes in één keer raken die altijd aankomen, daarna een extra zuiver schot |
| Alex | **Panna** | Speelt de bal door de benen van de eerste verdediger die hij tegenkomt |

### Juichen en humor ❓

Na elk doelpunt volgt 3 seconden persoonlijk juichen, met een tekstballon en een korte uitroep. Per speler zijn er drie uitspraken: bij een doelpunt, bij een misser en op de bank. De inhoud komt van jullie; hier zit het meeste plezier voor het team en dit kan niemand anders verzinnen.

---

## 5. Groei door het seizoen 🔶

| Ervaring per wedstrijd | Punten |
|---|---|
| Meegespeeld | 10 |
| Gewonnen | +5 |
| Doelpunt, assist of tegengehouden strafschop | +3 |
| Held van de wedstrijd | +3 |

- Een speler groeit bij 30, 70, 120, 180, 250 en 330 punten in totaal. Elke stap geeft één scorepunt, dat jij toewijst. Een score gaat nooit boven de 10.
- Bij gemiddeld 15 punten per wedstrijd is dat 3 stappen na een halve competitie en 6 na een hele.
- Wisselspelers die invallen krijgen dezelfde 10 punten. Zo loont het om iedereen te laten spelen.
- Mijlpalen ontgrendelen uiterlijk: juichdansjes, schoenen, een andere bal, een andere zaal. Nooit extra kracht.

---

## 6. De competitie

### De poule: 5e klasse 02

Stand zoals aangeleverd, na 11 wedstrijden per team. **Sterkte** is in de game de gemiddelde score van een team en volgt rechtstreeks uit de punten 🔶:

`sterkte = 4,5 + 3,5 x (punten - 6) / 27`

| # | Team | Punten | Sterkte | Clubkleuren in de game 🔶 | Speelstijl 🔶 ❓ |
|---|---|---|---|---|---|
| 1 | ARC 2 | 33 | 8,0 | Zwart en rood | Compleet, geen zwakke plek |
| 2 | ASW 7 | 23 | 6,7 | Zwart en geel | Vroeg druk zetten |
| 3 | TOGB 2 | 22 | 6,6 | Geel en zwart | Tikkie-takkie |
| **4** | **Alphia 1** | **19** | **6,0** * | **Oranje en zwart** | **Dat bepaal jij** |
| 5 | RKDEO 4 | 19 | 6,2 | Rood en wit | Counter |
| 6 | Stompwijk'92 4 | 19 | 6,2 | Blauw en rood, groene details | Fysiek, veel duels |
| 7 | GZV Watergras 7 | 15 | 5,7 | Groen en wit | Lange bal |
| 8 | Mazzelstars 4 | 11 | 5,1 | Rood en wit | Eén uitblinker |
| 9 | Mazzelstars 1 | 10 | 5,0 | Wit en rood | Aanvallend, open achterin |
| 10 | GZV Watergras 10 | 10 | 5,0 | Wit en groen | Alles achterin |
| 11 | ASW 8 | 6 | 4,5 | Geel en zwart | Afstandsschoten |
| 12 | ZVV Den Haag 27 | 6 | 4,5 | Groen en geel | Ongeorganiseerd, maar onvoorspelbaar |

\* Alphia begint op 6,0 (30 punten gedeeld door 5 scores). De formule zou 6,2 geven, dus dat past goed. Met groei kom je na een heel seizoen op 7,2: nog steeds onder ARC 2.

De kleuren zijn afgeleid van de clublogo's, niet van de echte shirts.

### Twee manieren om een seizoen te spelen 🔶

Alle teams hebben 11 wedstrijden gespeeld, oftewel iedereen één keer. We nemen aan dat er nog 11 terugwedstrijden volgen ❓. De game kan dus precies beginnen waar jullie nu staan.

| | **Tweede seizoenshelft** (standaard) | **Heel seizoen** |
|---|---|---|
| Start | De echte stand: vierde, 19 punten | Iedereen op 0 |
| Wedstrijden | 11, ongeveer 45 minuten spelen | 22, ongeveer 90 minuten spelen |
| Doel | Tweede worden, 4 punten goedmaken op ASW 7 | Kampioen worden |
| Droom | ARC 2 alsnog inhalen | Ongeslagen kampioen |

Waarom deze doelen? Een simulatie van de resterende wedstrijden, met de sterktes hierboven, geeft:

| Jij wint | Tweede helft: top 2 | Tweede helft: titel | Heel seizoen: titel |
|---|---|---|---|
| 60% van je wedstrijden | 22% | 0,1% | 15% |
| 80% van je wedstrijden | 66% | 1% | 73% |
| Alles | bijna 100% | 7% | 100% |

De achterstand van 14 punten op ARC 2 is in 11 wedstrijden dus vrijwel niet goed te maken. De tweede plek is wél een spannend doel. Wie de titel wil, speelt het hele seizoen.

### Andere uitslagen

Na jouw wedstrijd speelt de computer de overige vijf duels van de speelronde uit. Het aantal doelpunten per team komt uit een Poisson-verdeling met gemiddelde `2,6 x e^(0,18 x sterkteverschil)`. ARC 2 haalt daarmee ongeveer 2,3 punten per wedstrijd: dominant, maar niet onverslaanbaar.

### Moeilijkheid 🔶

| De computer | Sterkte 4,5 | Sterkte 6,2 | Sterkte 8,0 |
|---|---|---|---|
| Reactietijd | 450 ms | 320 ms | 200 ms |
| Afwijking in de pass | 9° | 5° | 2° |
| Zet druk vanaf | diep op eigen helft | net voor de middenlijn | bijna het hele veld |
| Keeper stopt | 50% | 60% | 70% |

De speler kiest een niveau: **Rustig**, **Normaal** (standaard) of **Pittig**. Op Pittig speelt de computer op volle sterkte. Op de andere twee reageert, loopt, tackelt, passt en schiet hij minder goed. Het eigen team blijft altijd gelijk.

### Rivalen 🔶

- **ARC 2** is de eindbaas: eigen entree, volle tribune, en de laatste wedstrijd van het seizoen als we het echte speelschema niet hebben.
- **Dubbele tegenstanders:** ASW, GZV Watergras en Mazzelstars hebben elk twee teams in de poule. Win je van beide, dan krijg je een clubspeldje.

---

## 7. Schermen

| Scherm | Wat er staat |
|---|---|
| **Beginscherm** | Het team in de opstelling van de teamfoto. Grote knop *Speel*, met de volgende tegenstander erop. Klein: Team, Stand, Instellingen |
| **Voorbeschouwing** | Beide teams, hun plek op de ranglijst, kies je basisvier |
| **Wedstrijd** | Bovenin stand en tijd. Links de joystick, rechts de knoppen, onderin in het midden de actiemeter en de drie wissels |
| **Uitslag** | Doelpuntenmakers, held van de wedstrijd, ervaring per speler |
| **Stand** | Ranglijst met pijltjes voor stijgers en dalers, uitslagen van de ronde |
| **Team** | Acht spelerskaarten: hoofd, scores, actie, statistieken, punten verdelen |
| **Instellingen** | Niveau, geluid, muziek, links- of rechtshandig, voortgang bewaren |

De eerste wedstrijd is ook de uitleg: korte aanwijzingen in beeld (lopen, sprinten, passen, schieten, tackelen) op het moment dat je ze nodig hebt. Daarna komen ze niet terug.

---

## 8. Beeld en geluid

### Stijl 🔶

Poppetjes van ongeveer 3 hoofden hoog, met een simpel lichaam en veel aandacht voor haar, baard en gezichtsuitdrukking. Alle spelers delen één skelet en één set animaties; hoofden worden samengesteld uit onderdelen. Tegenstanders komen uit dezelfde onderdelendoos en zijn willekeurig, dus nooit een echt persoon.

De zaal is die van de teamfoto: bruine bakstenen muur, houten wandrek achter het doel, rood-wit doel met groen net, lichte houten vloer vol gekleurde lijnen. Dat laatste geeft meteen het echte sporthalgevoel, want niet alle lijnen zijn van jullie.

| Kleur 🔶 | Waarde | Gebruik |
|---|---|---|
| Alphia-oranje | `#F26A1B` | Shirt, hoofdknop, accenten |
| Keeperblauw | `#1F6FD6` | Ernst-Jan, actiemeter |
| Doelrood | `#C4282D` | Doelpalen, waarschuwingen |
| Zaalvloer | `#D8C8A8` | Vloer, achtergrond van menu's |
| Baksteen | `#584848` | Muren, donkere vlakken |
| Lijnblauw | `#1878E8` | Lijnen van andere sporten |

Oranje tegen rood (RKDEO, Mazzelstars) lijkt op een klein scherm te veel op elkaar. Tegen die teams speelt de tegenstander in het witte shirt, en de eigen speler heeft altijd een ring om de voeten.

### Geluid

Piepende schoenen, bal tegen de muur, echo van de zaal, zoemer, fluitje en geroep vanaf de bank. Rustige muziek in de menu's, geen muziek tijdens het spel. De game moet ook zonder geluid goed speelbaar zijn.

---

## 9. Techniek

### Wat een webgame op de iPhone niet kan

Dit komt uit zoekresultaten van bronnen die we niet allemaal zelf konden openen. **We testen elk punt in fase 0 op een echte iPhone.**

| Beperking | Gevolg voor het ontwerp |
|---|---|
| Een website kan op de iPhone niet schermvullend worden gezet [2] | We vragen spelers de game op het beginscherm te zetten. Dan verdwijnt de adresbalk |
| Liggend beeld afdwingen werkt niet betrouwbaar [3] | Houd je de telefoon staand of staat het draaislot aan, dan tekent de game zichzelf een kwartslag gedraaid. Kantelen is genoeg |
| Trillen wordt niet ondersteund [4] | Impact komt uit geluid, een korte cameraschok en vertraging bij een doelpunt |
| Safari kan opgeslagen gegevens wissen na 7 dagen zonder gebruik; een game op het beginscherm heeft een eigen teller [5] | Voortgang is te bewaren met een code die je kunt kopiëren |
| Safari en het beginscherm delen geen voortgang | We vragen om installatie vóór de eerste wedstrijd, niet erna |
| Geluid start pas na een tik | De knop *Speel* zet het geluid aan |

### Opzet 🔶

- **TypeScript, Three.js en Vite.** Three.js draait op WebGL. We gebruiken nog geen WebGPU, omdat ontwikkelaars melden dat Three.js daarmee trager kan zijn bij veel losse objecten [6].
- **Spelregels los van beeld.** De wedstrijd rekent in vaste stappen van 1/60 seconde, zonder iets te weten van het scherm. Zo kan de computer duizenden wedstrijden tegen zichzelf spelen om de balans te testen, en is multiplayer later mogelijk.
- **Eigen eenvoudige balfysica:** positie op de vloer, hoogte, stuit en rolweerstand. Een compleet fysicapakket is hiervoor te zwaar en lastig af te stellen.
- **Alles in gegevensbestanden.** Teams, spelers en teksten staan los van de code, zodat een nieuwe stand of inside joke geen programmeerwerk is.
- **Werkt zonder internet** na de eerste keer laden. Geen account, geen server, geen gegevens over spelers.

```json
{
  "id": "arc-2",
  "naam": "ARC 2",
  "echtePunten": 33,
  "sterkte": 8.0,
  "kleuren": { "thuis": ["#111111", "#C4282D"], "uit": ["#FFFFFF", "#111111"] },
  "speelstijl": "compleet"
}
```

### Eisen 🔶

| Onderdeel | Grens |
|---|---|
| Beeldsnelheid | 60 beelden per seconde, nooit onder 50 |
| Eerste keer laden | Hooguit 15 MB, speelbaar binnen 5 seconden op wifi |
| Poppetje | Hooguit 3.000 driehoeken |
| Tekenopdrachten per beeld | Hooguit 100 |
| Oudste iPhone | Bepalen op basis van de telefoons in het team ❓ |

Eén aandachtspunt vooraf: er is een melding dat Three.js-scènes met bewegende poppetjes op een iPhone 12 terugvielen naar 20 beelden per seconde door één grafische instelling (`powerPreference: "high-performance"`) [7]. We laten die op de standaardwaarde staan en meten het na.

---

## 10. Bouwen in stappen

Elke fase eindigt met iets speelbaars en een ja/nee-vraag. Bij *nee* gaan we niet door, maar passen we aan.

| Fase | Wat er komt | Klaar als |
|---|---|---|
| **0. Blokjes** | Eén wedstrijd met simpele blokjes in plaats van poppetjes. Besturing, passen, schieten, keeper, computerspelers | Guido speelt vrijwillig tien wedstrijden achter elkaar op zijn eigen iPhone |
| **1. Eén echte wedstrijd** | De acht spelers, zaal, speciale acties, juichen, wissels, geluid. Tegenstander: ARC 2 | Teamgenoten herkennen elkaar zonder naambordje |
| **2. De competitie** | Alle elf tegenstanders, stand, speelrondes, groei, opslaan. **Dit is de eerste versie voor het hele team** | Minstens vier teamgenoten spelen een tweede seizoenshelft uit |
| **3. Daarna** | Zie hieronder | |

### Stand van fase 0

De eerste speelbare versie staat er. Wat erin zit: lopen, sprinten en energie, pass en diepe pass, geladen schot, wisselen, tackelen en druk zetten, keepers, intrap, hoekschop, doelworp, twee helften, drie tegenstanders (ASW 8, RKDEO 4 en ARC 2) drie niveaus en een keuze uit de zeven veldspelers. Eenvoudig geluid en blokpoppetjes die op het team lijken zijn alvast meegenomen.

Bewust nog niet: overtredingen en strafschoppen, wissels, speciale acties, juichmomenten per speler, groei en de competitie.

Balansmeting, 40 wedstrijden per tegenstander. De *robot* is een matige speler die vijf keer per seconde beslist en alleen de joystick en knoppen gebruikt. Zelf meten: `npm run balans`.

| Robot tegen | Winst op Rustig | Normaal | Pittig | Doelpunten samen (Normaal) | Schoten samen (Normaal) |
|---|---|---|---|---|---|
| ASW 8 | 90% | 88% | 68% | 3,5 | 19 |
| RKDEO 4 | 73% | 48% | 23% | 2,7 | 14 |
| ARC 2 | 25% | 5% | 0% | 3,8 | 13 |

Er vallen nu iets minder doelpunten dan in versie 0.2 (toen 4,3 tot 5,0). Dat hoort bij het grotere veld en het rustiger tempo, maar tegen RKDEO 4 ligt het net onder de streefwaarde. ARC 2 is op Pittig voor de robot niet te verslaan. Of het leuk speelt kan een robot niet zeggen: dat is de test op de iPhone.

**Ideeën voor daarna**, nog zonder volgorde:

- **Wedstrijd van de week:** speel vooraf het duel dat jullie echt gaan spelen, en vergelijk de uitslagen.
- **Klassement van het team:** wie van de acht haalt met Alphia de meeste punten?
- **Tegen elkaar:** online, of samen op één telefoon.
- **Beker** met verlenging en strafschoppen.
- **Echte regels** als keuze: vliegende keeper en opgetelde fouten.
- **App Store.** Dan moeten we namen en gelijkenissen opnieuw bekijken.

---

## 11. Risico's

| Risico | Wat we doen |
|---|---|
| **De besturing voelt niet goed op glas.** Dit bepaalt of de game leuk is | Fase 0 gaat alleen hierover, nog zonder beeld en competitie |
| **Computerspelers doen dom.** Teamgenoten die stilstaan verpesten elke aanval | Vaste looppatronen uit het zaalvoetbal (ruit en vierkant) als basis, geen vrije improvisatie |
| **Iemand voelt zich niet leuk neergezet** | Iedereen keurt zijn eigen spelerskaart goed voordat die in de game komt |
| **Clublogo's zijn van de clubs** | We tekenen eigen schildjes in de clubkleuren. Ook voor het Alphia-logo vragen we eerst toestemming |
| **De link en de code zijn openbaar** | Alleen voornamen, geen foto's, geen spelers van tegenstanders, vriendelijke grappen |
| **Het project wordt te groot** | Wat niet in fase 0 tot en met 2 staat, wacht |

---

## 12. Wat we nog van het team nodig hebben

**Eerst, voor fase 1:**

1. **Per speler een kaartje.** Zie het voorbeeld hieronder.
2. **Akkoord van iedereen** op naam, karikatuur en grappen in een openbare game.
3. **Rugnummers.**

**Daarna, voor fase 2:**

4. **Het programma van de tweede seizoenshelft** (tabblad *Programma* in de app), voor de echte volgorde van wedstrijden.
5. **Hoe spelen de tegenstanders echt?** Eén zin per team is genoeg. En wie is de echte rivaal: ARC 2, of iemand anders?
6. **De echte shirtkleuren** van de tegenstanders.
7. **Welke iPhones** jullie hebben, vooral de oudste.
8. **Een naam voor de game.**

### Spelerskaartje

```text
Naam:                 Guido
Rugnummer:
Bijnaam:
Rol in het veld:
Grootste kracht:
Zwakke plek (mag grappig zijn):
Speciale actie:       houden / andere, namelijk ...
Zo juicht hij:
Dit roept hij altijd:
Inside joke:
```

---

## Bronnen

1. KNVB, [Infographic Futsal District, seizoen 2026/'27](https://www.knvb.nl/downloads/sites/bestand/knvb/28897/infographic-futsal-district). Zelf gelezen.
2. WebKit, [bug 310661](https://bugs.webkit.org/show_bug.cgi?id=310661), over schermvullend beeld op de iPhone. Alleen via zoekresultaat.
3. WebKit, [bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545), over het vastzetten van de schermstand. Alleen via zoekresultaat.
4. W3C, [implementatierapport Vibration API](https://w3c.github.io/vibration/reports/implementation.html). Alleen via zoekresultaat.
5. WebKit, [bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350), over de zevendagengrens voor opgeslagen gegevens. Alleen via zoekresultaat.
6. Three.js-forum, [vergelijking van WebGPU en WebGL](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904). Alleen via zoekresultaat.
7. WebKit, [bug 276959](https://bugs.webkit.org/show_bug.cgi?id=276959), over de beeldsnelheid met bewegende poppetjes. Alleen via zoekresultaat.

8. EA, [uitleg van de besturingsinstellingen in FIFA 22](https://www.ea.com/able/resources/fifa/fifa-22/ps5/customise-controls-settings). Alleen via zoekresultaat.
9. Unity-forum, [realistisch dribbelen met een bal](https://discussions.unity.com/t/realistic-soccer-ball-dribbling-626892/626892). Alleen via zoekresultaat.
10. [Afstanden in 30 officiële zaalvoetbalwedstrijden](https://pmc.ncbi.nlm.nih.gov/articles/PMC6945045/table/t0002): 3.441 van 4.730 meter wandelend of joggend. Alleen via zoekresultaat.
11. Frontiers in Sports and Active Living (2025), [overzicht van veldgrootte bij kleine partijvormen](https://www.frontiersin.org/articles/10.3389/fspor.2025.1592536/full). Gaat niet specifiek over zaalvoetbal. Alleen via zoekresultaat.

De stand van de competitie komt uit schermafbeeldingen die Guido op 30 december 2026 heeft aangeleverd. De teamfoto en schermafbeeldingen staan bewust niet in deze repository.
