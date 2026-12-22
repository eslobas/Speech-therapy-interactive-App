const DAILY_GOAL = 3; // missões por dia
const GOALS = { daily: DAILY_GOAL, weekly: DAILY_GOAL * 7 };

// Percentagem mínima do objetivo -> estrelas
const STARS = [[90, 5], [75, 4], [60, 3], [40, 2]];

const starsFor = (rate) => {
  if (rate <= 0) return 0;
  return STARS.find(([min]) => rate >= min)?.[1] ?? 1;
};

const periodStart = (period, now = new Date()) => {
  if (!GOALS[period]) return new Date(0); // desde sempre
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === 'weekly') start.setDate(start.getDate() - 6); // hoje + 6 dias anteriores
  return start;
};

/** Ordena por missões concluídas e, em caso de empate, por pontuação média. */
const rankPatients = (patients, period) => {
  const goal = GOALS[period];
  return [...patients]
    .sort((a, b) => b.completedMissions - a.completedMissions || b.avgScore - a.avgScore)
    .map((patient, index) => {
      // Sem período não há objetivo com que comparar
      const completionRate = goal ? Math.min((patient.completedMissions / goal) * 100, 100) : null;
      return {
        ...patient,
        rank: index + 1,
        completionRate,
        stars: completionRate === null ? null : starsFor(completionRate)
      };
    });
};

module.exports = { rankPatients, periodStart };
