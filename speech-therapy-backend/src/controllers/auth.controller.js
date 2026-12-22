const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const TherapistPatient = require('../models/TherapistPatient.model');
const { HttpError } = require('../utils/http');

const generateTherapistCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();

const signToken = (user) => jwt.sign(
  { userId: user._id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

const publicUser = ({ _id, name, email, role, age, avatar, therapistCode }) => ({
  id: _id,
  name,
  email,
  role,
  ...(role === 'therapist' ? { therapistCode } : { age, avatar })
});

const createUser = async ({ password, ...fields }) => {
  if (await User.exists({ email: fields.email })) {
    throw new HttpError(400, 'Email já registado');
  }
  return User.create({ ...fields, password: await bcrypt.hash(password, 10) });
};

exports.registerTherapist = async (req, res) => {
  const { email, password, name } = req.body;
  const therapist = await createUser({
    email, password, name, role: 'therapist', therapistCode: generateTherapistCode()
  });

  res.status(201).json({
    message: 'Terapeuta registado com sucesso',
    token: signToken(therapist),
    user: publicUser(therapist)
  });
};

exports.registerPatient = async (req, res) => {
  const { email, password, name, age, therapistCode } = req.body;

  const therapist = await User.findOne({ role: 'therapist', therapistCode });
  if (!therapist) throw new HttpError(400, 'Código do terapeuta inválido');

  const patient = await createUser({ email, password, name, age, role: 'patient', therapistCode });
  await TherapistPatient.create({ therapist: therapist._id, patient: patient._id, therapistCode });

  res.status(201).json({
    message: 'Paciente registado com sucesso',
    token: signToken(patient),
    user: publicUser(patient)
  });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Credenciais inválidas');
  }

  await User.updateOne({ _id: user._id }, { lastLogin: new Date() });
  res.json({ message: 'Login bem-sucedido', token: signToken(user), user: publicUser(user) });
};

exports.getProfile = async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(404, 'Utilizador não encontrado');
  res.json(user);
};
