const express = require('express');
const router = express.Router();
const missionController = require('../controllers/mission.controller');
const auth = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../utils/http');
const validate = require('../middlewares/validate.middleware');
const role = require('../middlewares/role.middleware');

// Rotas públicas de missões
router.get('/', asyncHandler(missionController.getMissions));
router.get('/daily', auth, asyncHandler(missionController.getDailyMissions));

// Rotas protegidas para pacientes
router.post('/start', auth, role('patient'), validate.startMission, asyncHandler(missionController.startMission));
router.post('/submit', auth, role('patient'), validate.submitMission, asyncHandler(missionController.submitMission));

// Rotas para terapeutas
router.post('/', auth, role('therapist', 'admin'), asyncHandler(missionController.createMission));
router.post('/schedule', auth, role('therapist', 'admin'), validate.scheduleMission, asyncHandler(missionController.scheduleDailyMission));

module.exports = router;
