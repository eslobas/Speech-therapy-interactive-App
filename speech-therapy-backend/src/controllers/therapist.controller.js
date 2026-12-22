const TherapistPatient = require('../models/TherapistPatient.model');
const PatientProgress = require('../models/PatientProgress.model');
const { HttpError } = require('../utils/http');

// Listar pacientes do terapeuta
exports.getPatients = async (req, res) => {
  const relations = await TherapistPatient.find({ therapist: req.userId, isActive: true }).populate('patient');

  res.json(relations
    .filter((r) => r.patient) // ignora relações cuja conta já não existe
    .map((r) => ({
      ...r.patient.toObject(),
      therapistNotes: r.notes,
      therapyGoals: r.therapyGoals,
      nextSession: r.nextSession
    })));
};

const updateRelation = async (therapist, patient, changes) => {
  const relation = await TherapistPatient.findOneAndUpdate(
    { therapist, patient }, changes, { returnDocument: 'after', runValidators: true }
  );
  if (!relation) throw new HttpError(404, 'Relação não encontrada');
  return relation;
};

exports.addPatientNotes = async (req, res) => {
  res.json(await updateRelation(req.userId, req.body.patientId, { notes: req.body.notes }));
};

exports.setTherapyGoals = async (req, res) => {
  res.json(await updateRelation(req.userId, req.body.patientId, { therapyGoals: req.body.goals }));
};

// Média de pontuação por som treinado
const statsBySound = (progress) => {
  const stats = {};
  for (const { mission, score } of progress) {
    for (const sound of mission?.targetSounds ?? []) {
      stats[sound] ??= { attempts: 0, totalScore: 0 };
      stats[sound].attempts += 1;
      stats[sound].totalScore += score;
    }
  }
  for (const s of Object.values(stats)) s.avgScore = s.totalScore / s.attempts;
  return stats;
};

// Obter progresso detalhado de um paciente
exports.getPatientDetailedProgress = async (req, res) => {
  const { patientId } = req.params;
  const relation = await TherapistPatient.findOne({ therapist: req.userId, patient: patientId }).populate('patient');
  if (!relation) throw new HttpError(403, 'Acesso não autorizado');

  const progress = await PatientProgress.find({ patient: patientId })
    .populate('mission').sort({ completedAt: -1 });

  res.json({
    progress,
    soundStats: statsBySound(progress),
    patientInfo: relation.patient,
    therapyGoals: relation.therapyGoals
  });
};
