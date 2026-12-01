const HORIZONS_API_URL = 'https://ssd.jpl.nasa.gov/api/horizons.api';

export const PLANETS = {
  mercury: { id: '199', name: 'Mercury', namePl: 'Merkury' },
  venus:   { id: '299', name: 'Venus',   namePl: 'Wenus' },
  earth:   { id: '399', name: 'Earth',   namePl: 'Ziemia' },
  mars:    { id: '499', name: 'Mars',    namePl: 'Mars' },
  jupiter: { id: '599', name: 'Jupiter', namePl: 'Jowisz' },
  saturn:  { id: '699', name: 'Saturn',  namePl: 'Saturn' },
  uranus:  { id: '799', name: 'Uranus',  namePl: 'Uran' },
  neptune: { id: '899', name: 'Neptune', namePl: 'Neptun' },
};

const cache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function formatHorizonsDate(date) {
  return date.toISOString().slice(0, 10); // 'YYYY-MM-DD'
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseHorizonsVectors(rawText) {
  const soeIndex = rawText.indexOf('$$SOE');
  const eoeIndex = rawText.indexOf('$$EOE');

  if (soeIndex === -1 || eoeIndex === -1) {
    throw new Error('Could not locate ephemeris data block ($$SOE/$$EOE) in Horizons response.');
  }

  const dataBlock = rawText.slice(soeIndex + 5, eoeIndex).trim();
  const firstLine = dataBlock.split('\n')[0];
  const cols = firstLine.split(',').map((col) => col.trim());

  return {
    julianDayTDB: parseFloat(cols[0]),
    calendarDateTDB: cols[1],
    position: {
      x: parseFloat(cols[2]),
      y: parseFloat(cols[3]),
      z: parseFloat(cols[4]),
    },
    velocity: {
      vx: parseFloat(cols[5]),
      vy: parseFloat(cols[6]),
      vz: parseFloat(cols[7]),
    },
  };
}

async function fetchWithRetry(url, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SolarSystemVisualizer/1.0 (educational-project)',
        'Accept': 'application/json',
      },
    });

    if (response.ok) {
      return response;
    }

    if ((response.status === 503 || response.status === 429) && attempt < retries) {
      const delayMs = 800 * Math.pow(2, attempt); // 800ms, 1.6s, 3.2s, 6.4s
      console.warn(`[Horizons] HTTP ${response.status}, retrying in ${delayMs}ms...`);
      await sleep(delayMs);
      continue;
    }

    throw new Error(`Horizons API HTTP error: ${response.status}`);
  }
}

export async function fetchPlanetCoordinates(planetKey, targetDate = new Date()) {
  const key = planetKey.toLowerCase();
  const planet = PLANETS[key];
  if (!planet) return null;

  const startStr = formatHorizonsDate(targetDate);
  const stopDate = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);
  const stopStr = formatHorizonsDate(stopDate);

  const cacheKey = `${planet.id}:${startStr}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const params = new URLSearchParams({
    format: 'json',
    COMMAND: `'${planet.id}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@10'",
    START_TIME: `'${startStr}'`,
    STOP_TIME: `'${stopStr}'`,
    STEP_SIZE: "'1 d'",
    OUT_UNITS: "'AU-D'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    CSV_FORMAT: "'YES'",
  });

  const response = await fetchWithRetry(`${HORIZONS_API_URL}?${params.toString()}`);
  const json = await response.json();

  if (json.error) {
    throw new Error(`Horizons API error for ${planet.name}: ${json.error}`);
  }

  const parsed = parseHorizonsVectors(json.result);
  const result = {
    key,
    id: planet.id,
    name: planet.name,
    namePl: planet.namePl,
    ...parsed,
  };

  cache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
}

export async function fetchAllPlanetsCoordinates(targetDate = new Date()) {
  const keys = Object.keys(PLANETS);
  const results = [];

  for (const key of keys) {
    const data = await fetchPlanetCoordinates(key, targetDate);
    results.push(data);
    await sleep(150);
  }

  return results;
}