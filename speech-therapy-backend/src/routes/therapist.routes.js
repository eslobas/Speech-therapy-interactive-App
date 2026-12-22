const express = require('express');
const router = express.Router();
const therapistController = require('../controllers/therapist.controller');
const auth = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../utils/http');
const validate = require('../middlewares/validate.middleware');
const role = require('../middlewares/role.middleware');

// Gestão de pacientes
router.get('/patients', auth, role('therapist', 'admin'), asyncHandler(therapistController.getPatients));
router.get('/patients/:patientId/progress', auth, role('therapist', 'admin'), asyncHandler(therapistController.getPatientDetailedProgress));
router.put('/patients/notes', auth, role('therapist', 'admin'), validate.notes, asyncHandler(therapistController.addPatientNotes));
router.put('/patients/goals', auth, role('therapist', 'admin'), validate.goals, asyncHandler(therapistController.setTherapyGoals));

module.exports = router;
