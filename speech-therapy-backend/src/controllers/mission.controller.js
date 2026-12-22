const Mission = require('../models/Mission.model');
const DailyMission = require('../models/DailyMission.model');
const PatientProgress = require('../models/PatientProgress.model');
const TherapistPatient = require('../models/TherapistPatient.model');
const { HttpError } = require('../utils/http');

const PASSING_SCORE = 70;

// Um dia de calendário é guardado como meia-noite UTC, seja qual for o fuso do servidor
const calendarDay = (date = new Date()) =>
  new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

const list = (value) => String(value).split(',');

// Criar nova missão (para terapeutas/admins)
exports.createMission = async (req, res) => {
  res.status(201).json(await Mission.create({ ...req.body, createdBy: req.userId }));
};

// Listar missões disponíveis
exports.getMissions = async (req, res) => {
  const { difficulty, sounds, vowels, type, age } = req.query;
  const filter = { isActive: true };

  if (difficulty) filter.difficulty = Number(difficulty);
  if (type) filter.type = String(type);
  if (sounds) filter.targetSounds = { $in: list(sounds) };
  if (vowels) filter.targetVowels = { $in: list(vowels) };
  if (age) {
    // Sem limite definido, a missão serve para qualquer idade
    filter.$and = [
      { $or: [{ 'ageRange.min': { $exists: false } }, { 'ageRange.min': { $lte: Number(age) } }] },
      { $or: [{ 'ageRange.max': { $exists: false } }, { 'ageRange.max': { $gte: Number(age) } }] }
    ];
  }

  res.json(await Mission.find(filter));
};

// Obter missões do dia para um paciente
exports.getDailyMissions = async (req, res) => {
  res.json(await DailyMission.find({
    date: calendarDay(),
    $or: [{ assignedTo: req.userId }, { assignedTo: { $size: 0 } }] // próprias + gerais
  }).populate('mission').sort({ order: 1 }));
};

// Programar missão diária (terapeuta)
exports.scheduleDailyMission = async (req, res) => {
  const { date, missionId, patientIds = [], isMandatory } = req.body;

  if (!(await Mission.exists({ _id: missionId }))) throw new HttpError(404, 'Missão não encontrada');

  if (req.userRole === 'therapist') {
    const ids = [...new Set(patientIds)];
    const own = await TherapistPatient.countDocuments({ therapist: req.userId, patient: { $in: ids } });
    if (own !== ids.length) throw new HttpError(403, 'Só pode programar missões para os seus pacientes');
  }

  res.status(201).json(await DailyMission.create({
    date: new Date(date), // 'AAAA-MM-DD' é lido como meia-noite UTC
    mission: missionId,
    assignedTo: patientIds,
    isMandatory
  }));
};

// Iniciar uma missão (ou uma nova tentativa)
exports.startMission = async (req, res) => {
  const { missionId, dailyMissionId } = req.body;
  const mission = await Mission.findById(missionId);
  if (!mission) throw new HttpError(404, 'Missão não encontrada');

  const progress = await PatientProgress.findOneAndUpdate(
    { patient: req.userId, mission: missionId },
    { status: 'in_progress', ...(dailyMissionId && { dailyMission: dailyMissionId }) },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  );

  const { status, attempts, bestScore } = progress;
  res.json({ mission, progress: { status, attempts, bestScore } });
};

// Submeter resultado da missão
exports.submitMission = async (req, res) => {
  const { missionId, score, timeSpent, details } = req.body;

  const progress = await PatientProgress.findOne({ patient: req.userId, mission: missionId });
  if (!progress) throw new HttpError(404, 'Progresso não encontrado');

  const completed = score >= PASSING_SCORE;
  progress.set({
    status: completed ? 'completed' : 'failed',
    score,
    timeSpent,
    details,
    attempts: progress.attempts + 1, // uma tentativa = uma submissão
    bestScore: Math.max(progress.bestScore, score)
  });
  if (completed) progress.completedAt = new Date();
  await progress.save();

  res.json({ message: 'Missão submetida com sucesso', progress });
};
