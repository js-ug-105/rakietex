# Symulacja Układu Słonecznego 3D (NASA JPL Horizons)

Interaktywna wizualizacja 3D Układu Słonecznego zasilana rzeczywistymi danymi efemerydalnymi z **NASA JPL Horizons API**. Projekt wykorzystuje rozdzieloną architekturę klient–serwer (React + Vite + Three.js po stronie klienta oraz Node.js + Express po stronie serwera).

---

## Architektura projektu

Projekt jest zorganizowany jako monorepo z wykorzystaniem `npm workspaces` i podzielony na dwa niezależne moduły:

    solar-system/
    ├── package.json              # Konfiguracja workspaces i skryptów głównych
    ├── README.md                 # Dokumentacja projektu
    ├── server/                   # Backend REST API (Node.js + Express)
    │   └── src/
    │       ├── server.js         # Konfiguracja Express, CORS, Helmet i obsługa błędów
    │       ├── routes/           # Routing REST (/api/v1/planets)
    │       ├── controllers/      # Walidacja parametrów daty i formowanie odpowiedzi
    │       └── services/         # Integracja z NASA JPL Horizons, kolejkowanie i cache
    └── client/                   # Frontend 3D (React + Vite + Three.js)
        └── src/
            ├── App.jsx           # Zarządzanie stanem aplikacji i synchronizacja z API
            ├── services/         # Klient HTTP komunikujący się z backendem
            ├── components/       # Interfejs użytkownika (TopBar, ProfileWindow, SolarCanvas)
            └── three/            # Silnik renderowania 3D i fizyki orbitalnej (niezależny od Reacta)

### Kluczowe decyzje architektoniczne
1. **Separacja silnika 3D od warstwy UI:** Logika Three.js (`createScene.js`) jest odizolowana od cyklu życia komponentów Reacta i komunikuje się wyłącznie przez jawne metody (`setOptions`, `setPlanets`, `dispose`).
2. **Warstwa pośrednicząca (Backend Proxy):** Aplikacja kliencka nie odpytuje bezpośrednio serwerów NASA — komunikuje się z lokalnym API Express, które agreguje, parsuje i buforuje dane.
3. **Inicjalizacja po pobraniu pełnego zestawu danych:** Scena 3D (`SolarCanvas`) jest montowana dopiero po otrzymaniu kompletu wektorów dla wszystkich 8 planet (`isReady`), a symulacja startuje w stanie **zapauzowanym**, prezentując dokładne położenie planet na dany dzień przed rozpoczęciem ruchu.

---

## Wprowadzone zmiany i usprawnienia

### 1. Odporna komunikacja z NASA JPL Horizons API (`server/src/services/horizons.service.js`)
* **Eliminacja błędów `503 Service Unavailable`:** Zastąpiono równoległe uderzenia (`Promise.all`) sekwencyjnym pobieraniem danych z kontrolowanym odstępem czasowym (`150 ms`) oraz nagłówkiem `User-Agent`, co zapobiega odrzucaniu zapytań przez systemy ograniczania ruchu (rate-limiting) NASA.
* **Mechanizm ponawiania (Exponential Backoff):** W przypadku chwilowego przeciążenia serwerów JPL (`HTTP 503` lub `429`), backend automatycznie ponawia zapytanie z wykładniczo rosnącym opóźnieniem (`800 ms`, `1.6 s`, `3.2 s`, `6.4 s`).
* **Poprawny zakres dat (`START_TIME` / `STOP_TIME`):** Ujednolicono format daty do `YYYY-MM-DD` z krokiem `1 d` i oknem czasowym `+1 dzień`, eliminując błędy zakresu efemeryd w Horizons.
* **Buforowanie w pamięci (In-Memory Cache):** Pobrane współrzędne są przechowywane w pamięci serwera przez **1 godzinę**, co przyspiesza kolejne ładowania strony i odciąża zewnętrzne API.
* **Czyste dane bez przybliżeń:** Zrezygnowano z lokalnych tablic przybliżonych elementów Keplera na rzecz w 100% rzeczywistych wektorów stanu z JPL Horizons (`ICRF / Ecliptic`, jednostki `AU` oraz `AU/day`).

### 2. Fizyka orbitalna i matematyka (`client/src/three/createScene.js`)
* **Zmiana integratora z Eulera na Velocity Verlet:** Proste całkowanie Eulera powodowało sztuczny przyrost energii orbitalnej i ucieczkę planet przy wyższych prędkościach symulacji. Zastosowano symplektyczny integrator **Velocity Verlet** 2. rzędu, który zachowuje energię układu i utrzymuje zamknięte, stabilne orbity.
* **Normalizacja kroku czasowego (`MAX_SUBSTEP_DAYS = 0.25`):** Niezależnie od liczby klatek na sekundę (FPS) oraz wybranego mnożnika prędkości (`0.1x – 10x`), krok całkowania jest dzielony na stałe podkroki fizyczne (maksymalnie 6 godzin czasu symulacji na jeden krok). Zapobiega to błędom numerycznym na ciasnych orbitach (szczególnie dla Merkurego).
* **Zabezpieczenie przed skokami zegara i wartościami `NaN`:**
  * Ograniczono maksymalny przyrost czasu klatki (`dt <= 0.05s`) oraz dodano zerowanie delty zegara (`clock.getDelta()`) w momencie odpauzowania symulacji.
  * Wprowadzono rygorystyczną walidację wektorów (`isValidVec3` / `Number.isFinite`) przed aktualizacją pozycji obiektów 3D, co wyeliminowało zapadanie się planet do punktu `(0, 0, 0)` (wnętrza Słońca).
* **Skalowanie nieliniowe odległości:** Zastosowano transformację promienia $r_{\text{wizualne}} = r_{\text{AU}}^{0.55} \cdot 6.5$ z mapowaniem układu współrzędnych JPL `(X, Y, Z)` na układ Three.js `(X, Z, -Y)`, aby zarówno planety wewnętrzne, jak i zewnętrzne (Uran, Neptun) były czytelne w jednym kadrze.

### 3. Renderowanie 3D i UX (`client/src/`)
* **Poprawne cieniowanie brył low-poly:** Dodano wywoływanie `computeVertexNormals()` dla geometrii `IcosahedronGeometry` oraz delikatną emisję własną materiałów (`emissiveIntensity: 0.25`), dzięki czemu planety są prawidłowo oświetlone i widoczne na tle kosmosu.
* **Kontrolowany start symulacji:** Symulacja ładuje wszystkie planety w ich aktualnych pozycjach i domyślnie oczekuje w stanie pauzy (`paused: true`), pozwalając użytkownikowi najpierw obejrzeć układ, a następnie uruchomić ruch przyciskiem **Wznów**.

---

## Wymagania wstępne

* **Node.js** w wersji **18.0 lub nowszej** (wymagane ze względu na natywne `fetch` oraz flagę `--watch`).
* **npm** w wersji **9+**.
* Dostęp do internetu (do pobrania aktualnych wektorów z `ssd.jpl.nasa.gov`).

---

## Instalacja i uruchomienie

1. **Sklonuj repozytorium i przejdź do katalogu projektu:**

       git clone <adres-repozytorium>
       cd solar-system

2. **Zainstaluj zależności dla klienta i serwera (z katalogu głównego):**

       npm install

3. **Uruchom backend oraz frontend w dwóch osobnych terminalach:**

   * **Terminal 1 — Serwer API (`http://localhost:3000`):**

         npm run dev:server

   * **Terminal 2 — Aplikacja kliencka Vite (`http://localhost:5173`):**

         npm run dev:client

4. **Otwórz aplikację w przeglądarce:**
   Wejdź na adres **`http://localhost:5173`**. Po załadowaniu danych kliknij **Wznów** w oknie *Profil układu*, aby uruchomić ruch planet wokół Słońca.

---