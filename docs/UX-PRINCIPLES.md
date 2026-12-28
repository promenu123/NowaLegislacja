# Signa — Stały Standard UX i Projektowania Interfejsu (Desktop Web)

Dokument stanowi trwałą specyfikację UX dla całej platformy **Signa** (*Radar Regulacji Unii Europejskiej i Polski*) — obowiązuje przy obecnych i wszystkich przyszłych modyfikacjach. Opracowano go na podstawie badań i wytycznych: Nielsen Norman Group (*Web UX Study Guide*), Elementor (*17 Web Design Principles*), Hostinger (*Web Design Best Practices*), Shopify (*UX Design Basics & Best Practices*) oraz nowoczesnych technik fluid grid (Lovable), z wyraźnym ukierunkowaniem na **desktop web** (`1280px–1600px`, bez projektowania pod mobile-first kosztem czytelności na dużym ekranie).

---

## 10 nienaruszalnych zasad UX Signa

### 1. Od ogółu do szczegółu (Progressive Disclosure & Odwrócona Piramida)
- Każdy widok otwiera się **jednym jasnym celem i skondensowanym podsumowaniem**, a szczegóły odsłania dopiero po kliknięciu (zakładki, rozwijane sekcje `<details>`, wejście w kartę sprawy, przycisk *Pokaż więcej*).
- **Test 5 sekund (NN/g):** nowy użytkownik po otwarciu dowolnej podstrony musi w 5 sekund wiedzieć: *gdzie jestem*, *co tu sprawdzę* i *co mam kliknąć jako pierwsze*.
- Sygnały redakcyjne na listach i radarach są domyślnie **1-wierszowymi rozwijanymi paskami** (tytuł + data + obszar), a nie blokami tekstu zasłaniającymi treść nad linią zgięcia (*above the fold*).

### 2. Ograniczenie liczby wyborów (Prawo Hicka i Prawo Millera)
- **Globalna nawigacja:** maksymalnie **5 głównych pozycji** w górnym pasku (`Start`, `Przemysł`, `Cyber`, `Wyszukiwarka`, `Terminy`) + przycisk `Obserwowane` po prawej. Widoki pomocnicze (`Konsultacje KE`, `Opóźnienia i TSUE`, `Źródła i RODO`) są dostępne z kontekstowych linków, paska podzakładek oraz uporządkowanej stopki.
- **Jedno główne CTA na widok:** dokładnie jeden przycisk z pełnym wypełnieniem (`.btn.dark`) w nagłówku lub sekcji. Akcje drugorzędne używają stylu obrysowego (`.btn`) lub linku tekstowego.
- **Porcjowanie (Chunking):** długie listy pokazują domyślnie maksymalnie 12–25 pozycji z przyciskiem doładowania kolejnych.

### 3. Dyscyplina kolorystyczna 60 / 30 / 10 (Paleta Kobalt & Cyjan)
- **60% spokojne tło:** jasny łupek (`--surface-page: #F8FAFC`) budujący oddech i kontrast dla kart.
- **30% czyste powierzchnie:** biel (`--surface-card: #FFFFFF`) z cienkimi liniami podziału (`1px solid var(--border-subtle)`). **Zakaz zagnieżdżania kart w kartach** (max 1 poziom kontenera).
- **10% akcent i semantyka:** **Kobalt (`--brand-primary: #1E3A8A`)** dla CTA, aktywnych filtrów, nagłówków i akcentów PDF; **Cyjan (`--brand-accent: #0284C7`)** dla aktywnego sygnału, linków i hover; **czerwień (`--signal-critical: #DC2626`)** wyłącznie dla sygnałów krytycznych i przekroczonych terminów; **bursztyn (`--signal-warning: #D97706`)** dla terminów < 30 dni; **zieleń (`--signal-ok: #059669`)** dla aktów obowiązujących/przyjętych.

### 4. Typografia, skala i długość wiersza
- Dwie spójne rodziny fontów hostowane lokalnie: **Nunito** (tekst i nagłówki) + **IBM Plex Mono** (daty, sygnatury, liczby tabelaryczne).
- Maksymalnie **3 rozmiary tekstu** w obrębie jednego komponentu (tytuł, tekst podstawowy `15–15.5px`, metadane `12.5px`).
- **Optymalna długość wiersza:** opisy, podtytuły i akapity mają ograniczoną szerokość (`max-width: 56ch–68ch`), aby zapobiec zmęczeniu wzroku na szerokich monitorach.

### 5. Skanowalność: Wzorce F, Z i „Pierwsze 2 słowa” (NN/g)
- **Strona startowa (`#/`):** czysty wzorzec Z (logo → nawigacja → jedno zdanie + wyszukiwarka → dwa równe wejścia sektorowe).
- **Radary, wyszukiwarka i listy:** wzorzec F i jednolity panel listowy (`.list-panel`) z liniami podziału zamiast luźnych „pływających kafelków”. Każdy wiersz ma maksymalnie **2 czytelne linie**: 1) zwięzły tytuł z front-loaded kluczowymi słowami, 2) jedną spokojną linię metadanych (`data · sygnatura · status`).

### 6. Prawo Wspólnego Regionu i Światło (Whitespace)
- Powiązane kontrolki (np. 5 filtrów wyszukiwarki albo 4 statystyki na karcie sprawy) tworzą **jeden spójny pasek/kontener** (`.meta-strip`, `.filter-panel`), zamiast rozrzucać osobne ramki po stronie.
- **Makro-światło** oddziela sekcje (`44px–64px`), a **mikro-światło** daje oddech wierszom (`14px–18px` paddingu pionowego).

### 7. Orientacja użytkownika (Prawo Jakoba i Breadcrumbs)
- Logo zawsze w lewym górnym rogu, klikalne do `#/`.
- **Okruszki nawigacyjne (`Breadcrumbs`)** na każdej podstronie wewnętrznej (`Start › Radar: Przemysł`, `Start › Wyszukiwarka › 2022/0396/COD`), żeby użytkownik zawsze wiedział, gdzie jest i jak wrócić poziom wyżej.
- Zakładki wewnątrz stron używają czytelnego stylu **podkreślonego paska** (`.utabs`), a nie mylących guzików przypominających filtry.

### 8. Wyraźne sygnalizatory i uczciwe etykiety linków („A Link is a Promise”)
- Rozróżnienie **przycisk** (akcja: zapisz, obserwuj, pobierz `.ics`, drukuj PDF) vs **link** (przejście do widoku lub rejestru zewnętrznego).
- Brak pustych etykiet typu *„Dowiedz się więcej”* czy *„Kliknij tutaj”* — każdy link wprost mówi, dokąd prowadzi (np. *„Otwórz w EUR-Lex ↗”*, *„Zobacz zaległe dyrektywy →”*).
- Brak powtarzania tych samych przycisków/widgetów w nagłówku i w pasku bocznym tego samego widoku.

### 9. Ergonomia formularzy i dostępność (WCAG / A11y)
- Każde pole formularza ma **widoczną etykietę `<label>` nad polem** — placeholder nigdy nie zastępuje etykiety (NN/g).
- Wyraźny stan `:focus-visible` dla nawigacji klawiaturą, zachowany wysoki kontrast tekstu (min. WCAG AA) oraz skrót `/` aktywujący wyszukiwarkę.

### 10. Optymalizacja pod Desktop Web (bez rozpraszania treści)
- Układ projektowany pod ekrany komputerowe (`max-width: 1120px` główna siatka robocza, `max-width: 900px` widoki tekstowe i Brief PDF) z płynną siatką CSS Grid.
- Nad linią zgięcia (`1440×900`) użytkownik zawsze widzi kluczową akcję lub realną listę spraw — nigdy samych nagłówków i banerów.
