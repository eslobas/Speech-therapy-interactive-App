const { body, validationResult } = require('express-validator');

// Corre as regras e responde 400 com a primeira falha
const validate = (...rules) => [
  ...rules,
  (req, res, next) => {
    const [first] = validationResult(req).array();
    if (first) return res.status(400).json({ error: first.msg });
    next();
  }
];

// isString() também impede que se injetem operadores Mongo, ex.: {"$ne": null}
const email = body('email').isString().bail().trim().toLowerCase().isEmail().withMessage('Email inválido');
const name = body('name').isString().bail().trim().notEmpty().withMessage('Nome obrigatório');
const newPassword = body('password').isString().bail().isLength({ min: 8 })
  .withMessage('A password precisa de pelo menos 8 caracteres');
const patientId = body('patientId').isMongoId().withMessage('Paciente inválido');
const missionId = body('missionId').isMongoId().withMessage('Missão inválida');

module.exports = {
  registerTherapist: validate(email, name, newPassword),
  registerPatient: validate(
    email, name, newPassword,
    body('age').optional().isInt({ min: 0, max: 100 }).withMessage('Idade inválida').toInt(),
    body('therapistCode').isString().bail().trim().toUpperCase().notEmpty()
      .withMessage('Código do terapeuta obrigatório')
  ),
  login: validate(email, body('password').isString().notEmpty().withMessage('Password obrigatória')),
  notes: validate(patientId, body('notes').isString().withMessage('Notas inválidas')),
  goals: validate(patientId, body('goals').isArray().withMessage('Objetivos inválidos')),
  startMission: validate(missionId),
  submitMission: validate(
    missionId,
    body('score').isFloat({ min: 0, max: 100 }).withMessage('Pontuação entre 0 e 100').toFloat(),
    body('timeSpent').optional().isFloat({ min: 0 }).withMessage('Tempo inválido').toFloat()
  ),
  scheduleMission: validate(
    missionId,
    body('date').isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Data inválida (AAAA-MM-DD)'),
    body('patientIds').optional().isArray().withMessage('Pacientes inválidos'),
    body('patientIds.*').isMongoId().withMessage('Paciente inválido')
  )
};
