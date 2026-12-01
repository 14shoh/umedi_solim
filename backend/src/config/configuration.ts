import { join } from 'path';

export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3001', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '3306', 10),
    username: process.env.DB_USERNAME ?? 'umedi',
    password: process.env.DB_PASSWORD ?? 'umedi_pass',
    database: process.env.DB_DATABASE ?? 'umedi_solim',
    synchronize: (process.env.DB_SYNCHRONIZE ?? 'true') === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-secret',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  },
  business: {
    returningPatientDiscountDays: parseInt(
      process.env.RETURNING_PATIENT_DISCOUNT_DAYS ?? '10',
      10,
    ),
    returningPatientDiscountPercent: parseInt(
      process.env.RETURNING_PATIENT_DISCOUNT_PERCENT ?? '50',
      10,
    ),
  },
  tts: {
    modelDir: process.env.TTS_MODEL_DIR ?? join(process.cwd(), 'models', 'tts-tgk'),
    lengthScale: parseFloat(process.env.TTS_LENGTH_SCALE ?? '1.25'),
  },
  seed: {
    superAdminEmail: process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@clinic.local',
    superAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'Admin123!',
  },
});
