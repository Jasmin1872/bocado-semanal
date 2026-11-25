import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

const { PORT = 4000, MONGODB_URI, JWT_SECRET, DOCUMENT_ENCRYPTION_KEY } = process.env;
if (!MONGODB_URI || !JWT_SECRET || JWT_SECRET === 'changeme' || !DOCUMENT_ENCRYPTION_KEY) {
  console.error('Faltan las variables de entorno necesarias para iniciar la API.');
  process.exit(1);
}
async function iniciarServidor() {
  try {
    await mongoose.connect(MONGODB_URI, { dbName: process.env.MONGODB_DB_NAME || 'BocadoSemanal', serverSelectionTimeoutMS: 10000 });
    console.log('MongoDB conectado:', mongoose.connection.name);
    app.listen(PORT, () => console.log('API corriendo en el puerto ' + PORT));
  } catch (error) { console.error('Error al conectar con MongoDB:', error.message); process.exit(1); }
}
iniciarServidor();
