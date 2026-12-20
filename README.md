# NowaLegislacja

Monitoring procesu legislacyjnego Unii Europejskiej i Polski od A do Z — od otwartych konsultacji Komisji Europejskiej (*Have Your Say*), przez prace Rady UE, COREPER i Parlamentu Europejskiego, aż po Wykaz prac legislacyjnych RM, RCL, Sejm, Senat, Prezydenta i Dziennik Ustaw.

## Strona na żywo (GitHub Pages)
- **URL:** `https://promenu123.github.io/NowaLegislacja/`

## Dane źródłowe (100% oficjalne otwarte rejestry)
- **Urząd Publikacji UE (CELLAR SPARQL)** — wszystkie procedury legislacyjne UE 2021–2026, pełne zdarzenia Rady (GR, COREPER, mandaty), PE, Dz.Urz. UE, terminy transpozycji, zgłoszenia Polski (NIM) oraz skargi KE w TSUE (`CC0 / CC BY 4.0`).
- **Komisja Europejska — Have Your Say** — deterministyczne mapowanie `COM(YYYY)NNN` → ID inicjatywy, otwarte konsultacje oraz zgłoszenia polskich organizacji (`Decyzja 2011/833/UE`).
- **Rejestr komitologii KE** — projekty aktów wykonawczych i wyniki głosowań komitetów (`Decyzja 2011/833/UE`).
- **HowTheyVote.eu** — jawne głosowania imienne polskich europosłów w PE ładowane na żywo.
- **KPRM — Wykaz prac legislacyjnych RM** — pełny rejestr projektów rządowych `UC`/`UD`/`UDER`/`RD` (CSV).
- **Sejm RP — API Sejmu i ELI** — wszystkie procesy X kadencji, składy i telefony komisji, wyniki głosowań, załączniki PDF/DOCX oraz powiązania z aktami UE (`art. 4 pr. aut.`).

## Uruchomienie lokalne i aktualizacja danych
```bash
node scripts/fetch-data.mjs   # pobiera świeże dane z oficjalnych API UE i RP
node scripts/build.mjs        # buduje statyczny serwis w ./public/
```

Dane odświeżają się automatycznie co 6 godzin przez GitHub Actions (`.github/workflows/update.yml`).

> Serwis ma charakter wyłącznie informacyjny i nie stanowi porady prawnej. Wiążące są wyłącznie teksty ogłoszone w Dzienniku Urzędowym UE oraz Dzienniku Ustaw RP.
