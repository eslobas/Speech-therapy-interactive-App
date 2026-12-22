const PatientProgress = require('../models/PatientProgress.model');
const TherapistPatient = require('../models/TherapistPatient.model');
const { rankPatients, periodStart } = require('../service/ranking.service');

// Obter progresso do paciente
exports.getPatientProgress = async (req, res) => {
  const progress = await PatientProgress.find({ patient: req.userId })
    .populate('mission').sort({ createdAt: -1 });

  const count = (status) => progress.filter((p) => p.status === status).length;
  const totalScore = progress.reduce((sum, p) => sum + p.score, 0);

  res.json({
    progress,
    stats: {
      totalMissions: progress.length,
      completed: count('completed'),
      inProgress: count('in_progress'),
      totalScore,
      avgScore: progress.length ? totalScore / progress.length : 0
    }
  });
};

// Obter ranking diário/semanal
exports.getRanking = async (req, res) => {
  const { period = 'daily' } = req.query;

  const totals = await PatientProgress.aggregate([
    { $match: { status: 'completed', completedAt: { $gte: periodStart(period) } } },
    {
      $group: {
        _id: '$patient',
        completedMissions: { $sum: 1 },
        avgScore: { $avg: '$score' },
        totalTime: { $sum: '$timeSpent' },
        lastCompletion: { $max: '$completedAt' }
      }
    },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'patientInfo' } },
    { $unwind: '$patientInfo' },
    {
      $project: {
        patientId: '$_id',
        name: '$patientInfo.name',
        completedMissions: 1,
        avgScore: { $round: ['$avgScore', 2] },
        totalTime: 1,
        lastCompletion: 1
      }
    }
  ]);

  res.json(rankPatients(totals, period));
};

// Obter estatísticas do terapeuta sobre os seus pacientes
exports.getTherapistStats = async (req, res) => {
  const patientIds = await TherapistPatient.distinct('patient', { therapist: req.userId });

  const stats = await PatientProgress.aggregate([
    { $match: { patient: { $in: patientIds } } },
    {
      $group: {
        _id: '$patient',
        totalMissions: { $sum: 1 },
        completedMissions: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        avgScore: { $avg: '$score' },
        totalPracticeTime: { $sum: '$timeSpent' }
      }
    }
  ]);

  res.json(stats.map((s) => ({ ...s, completionRate: (s.completedMissions / s.totalMissions) * 100 })));
};
