import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'prisma/config';

// Configuracion de los comandos de Prisma (generate, db push, migrate...). La API en ejecucion NO la usa: su conexion
// se arma en src/prisma/pg-adapter.ts.

// Prisma 7 ya no carga los .env. Mismo orden que ConfigModule; nunca pisa una variable ya definida.
for (const name of ['.env.local', '.env']) {
  const file = join(__dirname, name);
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Vacia si no existe: `prisma generate` corre en el CI, Render y Vercel sin base de datos.
    url: process.env.DIRECT_URL ?? '',
    // Solo la usa el control de migraciones del CI.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
