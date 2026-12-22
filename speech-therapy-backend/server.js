require('dotenv').config();
const app = require('./app');
const connectDB = require('./src/config/database');

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error('Falta a variável JWT_SECRET (ver .env.example)');
  process.exit(1);
}

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Servidor a correr na porta ${PORT}`));
});
