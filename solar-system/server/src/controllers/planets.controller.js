import {
  PLANETS,
  fetchAllPlanetsCoordinates,
  fetchPlanetCoordinates,
} from '../services/horizons.service.js';

function parseDateParam(dateParam) {
  if (!dateParam) return new Date();
  const parsed = new Date(dateParam);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function getAllPlanets(req, res, next) {
  try {
    const targetDate = parseDateParam(req.query.date);
    if (!targetDate) {
      return res.status(400).json({ error: 'Invalid ISO 8601 date parameter.' });
    }

    const planets = await fetchAllPlanetsCoordinates(targetDate);
    return res.status(200).json({
      meta: {
        timestampUTC: targetDate.toISOString(),
        referenceFrame: 'ICRF / Ecliptic',
        origin: 'Heliocentric (Sun @10)',
        units: { position: 'AU', velocity: 'AU/day' },
      },
      data: planets,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPlanetByName(req, res, next) {
  try {
    const planetKey = req.params.planet.toLowerCase();
    if (!PLANETS[planetKey]) {
      return res.status(404).json({
        error: `Planet '${req.params.planet}' not found.`,
        availablePlanets: Object.keys(PLANETS),
      });
    }

    const targetDate = parseDateParam(req.query.date);
    if (!targetDate) {
      return res.status(400).json({ error: 'Invalid ISO 8601 date parameter.' });
    }

    const planetData = await fetchPlanetCoordinates(planetKey, targetDate);
    return res.status(200).json({
      meta: {
        timestampUTC: targetDate.toISOString(),
        referenceFrame: 'ICRF / Ecliptic',
        origin: 'Heliocentric (Sun @10)',
        units: { position: 'AU', velocity: 'AU/day' },
      },
      data: planetData,
    });
  } catch (err) {
    next(err);
  }
}