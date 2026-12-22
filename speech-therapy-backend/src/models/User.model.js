const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    select: false // o hash só sai da BD quando o login o pede
  },
  name: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['patient', 'therapist', 'admin'],
    default: 'patient'
  },
  age: {
    type: Number,
    min: 0,
    max: 100
  },
  // Terapeuta: o seu código de convite. Paciente: o código com que se registou.
  therapistCode: {
    type: String,
    required: function() { return this.role !== 'admin'; }
  },
  avatar: {
    type: String,
    default: 'default-avatar.png'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

userSchema.index(
  { therapistCode: 1 },
  { unique: true, partialFilterExpression: { role: 'therapist' } }
);

module.exports = mongoose.model('User', userSchema);
