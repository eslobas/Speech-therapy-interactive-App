class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Encaminha os erros dos controllers assíncronos para o errorHandler
const asyncHandler = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ error: 'Dados inválidos' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Erro no servidor' : err.message });
};

module.exports = { HttpError, asyncHandler, errorHandler };
