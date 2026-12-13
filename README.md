# Hemmet

Webbapp för att styra uttag, grupper och sensorer via ditt smart-home-API.
Vite + Vue 3 + TypeScript + SCSS. Byggd för att fungera lika bra med tummen på
en telefon som med mus på en stor skärm.

## Kom igång

```bash
npm install
cp .env.example .env.local   # fyll i din token
npm run dev
```

Appen körs på `http://localhost:5173`. Dev-servern lyssnar även på nätverkets
IP, så du kan öppna den i telefonen på samma wifi (adressen skrivs ut vid start).

> **Starta om dev-servern efter ändringar i `.env.local`.** Vite läser
> miljövariablerna vid uppstart, så en ny token slår inte igenom förrän då.
> Symptomet är annars ett `401 unauthorized` som ser ut som en felaktig token.

### Miljövariabler

| Variabel | Beskrivning |
| --- | --- |
| `SMART_HOME_API_URL` | Base-URL inklusive `/api/v1` |
| `SMART_HOME_API_TOKEN` | Bearer-token. Läses bara server-side |
| `SMART_HOME_API_INSECURE_TLS` | `1` när API:t har självsignerat certifikat |

Ingen av dem har `VITE_`-prefix, och det är avsiktligt: Vite exponerar bara
`VITE_*` för klientkoden, så token kan inte råka hamna i bundlen.

## Hur anropen går

Klienten anropar **alltid** `/api/v1/...` på sin egen origin. Aldrig
`https://…:8081` direkt.

```
webbläsare → /api/v1/plugs → proxy (lägger på token, godtar certet) → API:t
```

Proxyn finns i två utföranden med samma kontrakt:

| Miljö | Implementation |
| --- | --- |
| Lokalt | `server.proxy` i `vite.config.ts` |
| Vercel | `api/[...path].ts` |

Det löser tre saker på en gång:

1. **Token hamnar aldrig i webbläsaren.** Den sätts server-side.
2. **Certifikatet.** API:t ligger bakom nginx på `https://engelskagangen.ddns.net`
   (port 443) med ett **självsignerat** cert. Hostnamnet stämmer numera, men
   utgivaren är servern själv, så en webbläsare vägrar anropet helt – det är
   inte en varning man kan klicka bort för `fetch()`. Proxyn stänger av
   verifieringen bara mot den här värden, aldrig globalt. Kör `certbot --nginx`
   för ett riktigt cert; då kan `SMART_HOME_API_INSECURE_TLS` tas bort.
3. **CORS.** Samma origin, inga preflight-anrop.

## Innan du lägger ut på Vercel

**Sätt deployment-skydd.** Proxyn lägger på din token åt alla som kan nå
appen. En publik Vercel-URL utan skydd betyder att vem som helst som hittar
adressen kan tända och släcka i ditt hem. Slå på Vercel Authentication eller
Password Protection på projektet.

```bash
vercel env add SMART_HOME_API_URL production
vercel env add SMART_HOME_API_TOKEN production
vercel env add SMART_HOME_API_INSECURE_TLS production   # 1
```

Två saker att räkna med:

- **API:t måste vara nåbart från internet.** Vercels funktioner kör i molnet,
  inte i ditt wifi. Ligger `engelskagangen.ddns.net:8081` bakom en router som
  inte är öppen utifrån, svarar proxyn `502`.
- **Ett riktigt certifikat är den bättre vägen.** Caddy eller nginx med
  Let's Encrypt framför API:t gör att `SMART_HOME_API_INSECURE_TLS` kan tas
  bort helt, och då verifieras certet som det ska.

## Struktur

```
api/[...path].ts        proxy i produktion
src/api/                HTTP-klient, typer, normalisering av API-svar
src/stores/             Pinia: uttag + grupper, sensorer, notiser
src/composables/        tema, bakgrundsuppdatering, elementstorlek
src/components/charts/  diagram, stat-rutor, tabellvyer
src/components/ui/      knappar, reglage, ark, fält
src/views/              en fil per route
src/styles/             tokens, mixins, global CSS
```

### `src/api/normalize.ts`

Enda stället som känner till API:ts fältnamn. De är verifierade mot riktiga
svar, och de är inte alltid de man gissar:

| Domänmodell | API-fält |
| --- | --- |
| `watt` / `volt` / `milliamp` | `power_w` / `voltage_v` / `current_ma` |
| `temperature` / `humidity` | `temperature_c` / `humidity_pct` |
| `batteryLevel` | `battery` – en **nivå** (`"high"`), inte procent |
| `color` (grupp) | `icon_color` |
| `alexaName` (grupp) | `alexa_name` |
| `at` (timer) | `run_at` |
| `at` | `time` eller `created_at` beroende på endpoint |

Listor kommer ibland som `[...]`, ibland inslagna i `{days:[...]}` eller
`{readings:[...]}`. Byter API:t ett fältnamn blir värdet tomt istället för att
appen kraschar — och allt som behöver rättas ligger i den filen.

Två saker som är lätta att missa:

- **`/plugs/{id}` svarar utan `ip` och `version`.** De finns bara i listan. Därför
  slås ett färskt uttag samman med det befintliga i stället för att ersätta det
  (`merge()` i `src/stores/devices.ts`) – annars försvinner IP-adressen ur
  gränssnittet efter varje toggling.
- **Batteri rapporteras som nivå, inte procent.** Appen visar "Hög"/"Medel"/"Låg"
  i stället för att räkna om det till en siffra som inte finns.

## Gruppikoner

`icon` på gruppen är fritext. Frontend avgör hur strängen visas, i den här
ordningen:

1. **Matchar ett ikonnamn** → appens SVG-ikon ritas (`"sofa"`, `"desk"`, `"pot"`).
2. **Allt annat** → visas som text, vilket täcker emoji (`"🛋️"`). Klipps till
   två tecken, delat på grafem så en emoji inte halveras.
3. **Tomt eller `null`** → ikonen gissas från gruppens namn
   ("Kök" → kastrull, "Tvättstuga" → tvättmaskin).

Logiken ligger i `src/utils/groupIcons.ts` och är testbar utan DOM.

### Namn frontend känner igen

Appen använder **egna inline-ikoner, inte Lucide** – det finns ingen
ikon-dependency. Dessa namn ritas som SVG:

```
layers  lamp  sofa  bed   desk   pot    coffee  bath   washer  window
tree    plant snow­flake  star  monitor gamepad music   garage  car    sun
bolt    plug  power thermometer  droplet battery clock  calendar home   history
```

Vanliga Lucide-namn mappas till närmaste motsvarighet (`cooking-pot` → `pot`,
`washing-machine` → `washer`, `couch` → `sofa`, `lightbulb` → `lamp`,
`sprout` → `plant`, `gamepad-2` → `gamepad`, `tv` → `monitor`). Hela tabellen
ligger i `ALIASES` i samma fil.

Ett namn som varken finns eller har ett alias faller tillbaka till text, så
`"cog"` skulle visas som bokstäverna `co`. Lägg till ikonen i
`src/components/ui/icons.ts` eller ett alias om det händer.

Fritexten renderas alltid via `{{ }}`, aldrig `v-html` – fältet kommer från
API:t och ska inte kunna injicera markup.

### Färg (`icon_color`)

Fältet är en hexfärg, t.ex. `#f59e0b`. Frontend sparar och skickar **exakt**
det värdet – ingen översättning, ingen temavariant i DB:t.

#### Varför färgen ibland visas justerad

En godtycklig hexfärg fungerar inte i båda teman. Mätt mot appens ytor:

| Färg | mot `#171d27` (mörkt) | mot `#ffffff` (ljust) |
| --- | --- | --- |
| `#f59e0b` | 7.3:1 | **2.15:1** – för svag |
| `#ffff00` | 15.9:1 | **1.07:1** – oläslig |
| `#000000` | **1.24:1** – oläslig | 21:1 |

Därför går färgen genom `safeIconColor()` vid rendering:

1. Klarar den redan **≥3:1 mot båda ytorna** används den oförändrad.
2. Annars flyttas **bara ljusheten**, så lite som möjligt, tills den gör det.
   Nyans och mättnad rörs aldrig, så färgvalet känns igen – `#f59e0b` blir
   `#d68100`, inte något annat.
3. Går det inte alls faller ikonen tillbaka på standardfärgen, hellre än att
   bli osynlig.

Matten ligger i `src/utils/color.ts` (OKLCH + WCAG-kontrast, utan beroenden).
Kontrollen görs på den **kvantiserade** färgen, inte flyttalsvarianten – 8
bitar per kanal kan annars flytta luminansen precis under gränsen.

Hela sRGB svept i steg om 8 per kanal (32 768 färger): varje färg får ett
läsbart resultat, och 30.7 % passerar oförändrade.

Väljaren säger till när en egen färg behövde justeras, och förhandsrutan visar
den variant som faktiskt ritas.

#### Förvalda färger

Validerade mot **båda** ytorna – ljushetsband, kromafloor och ≥3:1 kontrast –
så de renderas alltid exakt som de är sparade:

```
#3987e5 blå    #9085e9 violett   #d55181 rosa   #e66767 röd
#d95926 orange #c98500 gul       #199e70 grön
```

Validatorn klagar dessutom på CVD-separation mellan *grannfärger* i listan.
Den kontrollen gäller diagramserier som ligger i samma plot och måste skiljas
åt på färg – den är medvetet inte tillämpad här, eftersom varje gruppfärg står
ensam på sitt kort med gruppens namn intill. Färgen bär alltså aldrig
information på egen hand.

## Lampor

Govee-lampor läggs till i Govee-appen och hämtas av API:t var tionde minut.
Frontend kan bara visa, döpa om och styra. `/lampor` ger ett kort per lampa
med växlare, ljusstyrka, färg och färgtemperatur.

Till skillnad från IR har lampor ett **känt** läge, så de visas med en riktig
växlare, inte med knappar.

> **Polla inte oftare än var tionde sekund.** Govee tillåter ~10 000 anrop per
> dygn och API:t cachar läget i 10 s ändå. `useLightsStore.load()` vägrar köra
> tätare än så, och reglagen skickar på `change` (när man släpper), inte på
> `input` – ett enda drag hade annars blivit dussintals anrop.

`color` och `kelvin` utesluter varandra; skickas de ihop svarar API:t
`400 "ange color eller kelvin, inte båda"`. Pricken på kortet visar vad lampan
lyser med: hexfärgen om den är satt, annars `kelvin` omräknat till en vit ton
(`kelvinToHex()`, approximation efter Tanner Hellands kurvanpassning). Släckt,
offline eller okänt läge ger ingen prick – den ska inte påstå en färg.

`device` visas aldrig; `sku` visas diskret som modellbeteckning.

### Lampor i grupper

En lampa följer gruppen. Har gruppen `brightness`, `color` eller `kelvin` för
lampan sätts de vid påslag; är de `null` behåller lampan sin egen inställning –
det behöver TV-listen för att kunna fortsätta följa TV-bilden via sin kamera.
Därför har gruppformuläret valet **Bara tänd** (förvalt) och **Ställ in**.

`GET /groups` läser inte lampornas läge, så gruppens `on` gäller bara uttag.
`GET /groups/{gid}` har `on` per lampa. En grupp utan uttag – oavsett om den
har IR, lampor eller båda – får därför knapparna **Starta** och **Stäng av**;
se `isIrOnly()` i `src/utils/groupAction.ts`.

Lamphändelser syns **inte** i historiken.

## TV & IR

IR-apparater (TV, tv-box) styrs via en IR-dosa. De läggs till i Smart
Life-appen och hämtas av API:t – frontend kan bara lista, döpa om och styra.

**IR skickar bara signaler.** API:t får aldrig veta om TV:n är på, så appen
visar aldrig något på/av-läge för IR. Knappar, inte växlare. Det är därför
`IrRemote` har två separata knappar för Starta och Stäng av, och varför
`IrDevice` saknar ett `on`-fält.

`/tv` ger en fjärrkontroll per apparat: av/på, meny, tillbaka, styrkors med
OK, volym, ljud av, och spela/paus för apparater som spelar upp något
(`infrared_box`, `infrared_stb`, `infrared_audio`). `product` från API:t visas
aldrig – texten är på kinesiska.

### IR i grupper

En grupp kan innehålla IR-apparater, var och en med **egna** knappföljder för
på och för av. På och av blir därmed två olika automationer. Ordningen i
listan är ordningen knapparna trycks i, så både apparater och knappar går att
flytta om i gruppformuläret.

En grupp med **bara** IR-apparater har inget läge: `on` gäller enbart uttag.
`isIrOnly()` i `src/utils/groupAction.ts` avgör det på antalet uttag och
IR-apparater – inte på att `on` saknas, eftersom API:t utelämnar `on` även för
uttagsgrupper ibland. Sådana grupper får knapparna **Starta** och **Stäng av**
i stället för växlaren, och en toggle räknas som "på".

Efter `on`/`off` innehåller svaret `ir` med utfallet per apparat.
`describeGroupAction()` gör det till ett besked: namnen på de apparater som
gav `ok:false`, annars en kort bekräftelse.

IR-händelser syns **inte** i historiken; där visas bara uttag.

> **API-avvikelse:** en ogiltig knapp i `ir`-listan avvisas inte. En PATCH med
> `{"on":["inte-en-knapp"]}` svarade `200` och sparade värdet, trots att
> dokumentationen säger `400`. Okänd IR-apparat avvisas däremot korrekt.
> Frontend erbjuder bara giltiga knappar, så UI:t kan inte skapa det – men ett
> felskrivet värde via API:t går igenom tyst.

## Alexa

Grupper har `alexa_name`: ett **engelskt** namn som Alexa känner igen gruppen
på, t.ex. `"office"` för "Kontor". Alexa hör svenska namn dåligt, därför ett
eget fält. Det sätts när man skapar eller ändrar en grupp, och tom sträng tar
bort det.

API:t svarar `400` om namnet är längre än 100 tecken och `409` om det redan
används. Båda visas i formuläret, inte som en notis – arket stannar öppet så
man kan rätta och försöka igen.

`/alexa` listar vad man kan säga, byggt av `alexa_name ?? name`:

```
Alexa, ask smart api to turn on the office
Alexa, ask smart api to turn off the office
Alexa, ask smart api is the server running
```

Skillens namn ligger i `SKILL` i `src/views/AlexaView.vue` – en rad att ändra
om du döper om den. I Alexa-konsolen står Invocation Name som `smart a. p. i`
(punkterna är Alexas sätt att stava ut bokstäver); appen visar den lästa
formen `smart api`, eftersom fraserna är till för att läsas högt.

Saknar en grupp `alexa_name` visas en uppmaning att lägga till ett. Sidan nås
från sidomenyn och från Inställningar – inte från tabbaren, som rymmer fem
poster innan etiketterna blir oläsliga på en telefon.

I historiken kan `source` vara `"alexa"`; den visas som **Alexa** med egen
färgton, så röststyrda händelser går att skilja från appens egna.

## Diagrammen

Färgerna är inte valda på känsla. De är validerade mot appens faktiska ytor
(`#171d27` mörkt, `#ffffff` ljust) för ljushetsband, kromafloor,
färgblindhetsseparation och kontrast. Ljust och mörkt läge har **egna** steg,
inte en automatisk invertering.

| Token | Mörkt | Ljust | Används till |
| --- | --- | --- | --- |
| `--viz-1` | `#3987e5` | `#2a78d6` | luftfuktighet, effekt |
| `--viz-2` | `#d95926` | `#eb6834` | temperatur |
| `--viz-on` | `#c98500` | `#d97706` | på-perioder i tidslinjen |

Ändrar du dem: kör om valideringen mot den yta diagrammen ritas på, annars är
kontrasten inte längre känd.

Två regler som styr formen:

- **Temperatur och luftfuktighet ritas i separata diagram.** Två y-skalor i
  samma plot antyder ett samband som inte finns i datan.
- **Uttag utan effektmätning får en på/av-tidslinje i stället.** Effekt är noll
  när uttaget är av, så ett effektdiagram skulle vara tomt – medan frågan man
  faktiskt har är "när var lampan på?".

Varje diagram har hovring med tooltip, tangentbordsnavigering (piltangenter)
och en tabellvy, så inget värde bara går att nå med musen.

## Kommandon

```bash
npm run dev      # dev-server med proxy
npm run build    # typkontroll (vue-tsc) + produktionsbygge
npm run preview  # förhandsgranska bygget
```
