import { Router } from 'express';
import { getAllPlanets, getPlanetByName } from '../controllers/planets.controller.js';

const router = Router();

router.get('/', getAllPlanets);
router.get('/:planet', getPlanetByName);

export default router;