const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const auth = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../utils/http');
const validate = require('../middlewares/validate.middleware');

router.post('/therapist/register', validate.registerTherapist, asyncHandler(authController.registerTherapist));
router.post('/patient/register', validate.registerPatient, asyncHandler(authController.registerPatient));
router.post('/login', validate.login, asyncHandler(authController.login));
router.get('/profile', auth, asyncHandler(authController.getProfile));

module.exports = router;
