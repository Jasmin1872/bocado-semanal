import mongoose from 'mongoose';
import app from '../src/app.js';

let connection;
async function connect() {
  if (mongoose.connection.readyState === 1) return;
  if (!connection) connection = mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB_NAME || 'BocadoSemanal', serverSelectionTimeoutMS: 10000 }).catch(error => { connection = undefined; throw error; });
  await connection;
}

function unavailable(res, message) {
  res.statusCode = 503;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ message }));
}

export default async function handler(req, res) {
  if (!process.env.MONGODB_URI || !process.env.DOCUMENT_ENCRYPTION_KEY || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || /^(changeme|TU_CLAVE_SECRETA_SEGURA)$/i.test(process.env.JWT_SECRET)) {
    return unavailable(res, 'La API no está configurada.');
  }
  try {
    await connect();
    const url = new URL(req.url, 'http://localhost');
    const route = url.searchParams.get('__bocado_route');
    if (route !== null) {
      url.searchParams.delete('__bocado_route');
      req.url = '/api/' + route + (url.searchParams.size ? '?' + url.searchParams.toString() : '');
    }
    return app(req, res);
  } catch {
    return unavailable(res, 'No fue posible conectar con la base de datos.');
  }
}
