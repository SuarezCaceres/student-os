import { POOL_LIMITS, pgSettings } from './pg-adapter';

const REMOTE = 'postgresql://postgres.ref:cl%40ve@aws-0-us-east-1.pooler.supabase.com:6543/postgres';
const LOCAL = 'postgresql://postgres:clave@127.0.0.1:54329/pruebas';
const CA = '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----';

describe('pgSettings', () => {
  it('fija los limites de espera y el tamano del grupo de conexiones', () => {
    expect(pgSettings(REMOTE).pool).toMatchObject(POOL_LIMITS);
    expect(pgSettings(`${REMOTE}?connection_limit=3`).pool.max).toBe(3);
    expect(pgSettings(`${REMOTE}?connection_limit=abc`).pool.max).toBe(POOL_LIMITS.max);
  });

  it('quita de la URL los parametros de Prisma y conserva usuario, clave, host y base', () => {
    const { pool } = pgSettings(`${REMOTE}?pgbouncer=true&connect_timeout=15&schema=public&application_name=api`);
    expect(pool.connectionString).toBe(`${REMOTE}?application_name=api`);
  });

  describe('SSL', () => {
    it.each(['', '?pgbouncer=true', '?sslmode=prefer', '?sslmode=require', '?sslmode=no-verify', '?sslaccept=accept_invalid_certs'])(
      'una base remota valida siempre el certificado (%s)',
      (query) => {
        const { pool } = pgSettings(`${REMOTE}${query}`, CA);
        expect(pool.ssl).toEqual({ rejectUnauthorized: true, ca: CA });
        // Un `sslmode` en la URL ganaria a la opcion `ssl`.
        expect(pool.connectionString).not.toContain('ssl');
      },
    );

    it('sin certificado propio sigue validando, con las autoridades del sistema', () => {
      expect(pgSettings(REMOTE).pool.ssl).toEqual({ rejectUnauthorized: true });
    });

    it('en la propia maquina no se usa salvo que se pida', () => {
      expect(pgSettings(LOCAL).pool.ssl).toBe(false);
      expect(pgSettings(`${LOCAL}?sslmode=require`).pool.ssl).toEqual({ rejectUnauthorized: true });
      expect(pgSettings(LOCAL, CA).pool.ssl).toEqual({ rejectUnauthorized: true, ca: CA });
    });

    it('solo `sslmode=disable` lo desactiva en una base remota', () => {
      expect(pgSettings(`${REMOTE}?sslmode=disable`).pool.ssl).toBe(false);
    });
  });

  describe('sesion', () => {
    it('la conexion directa trabaja en UTC; a un pooler no se le envian opciones, que puede rechazar', () => {
      expect(pgSettings(LOCAL).pool.options).toBe('-c timezone=UTC');
      expect(pgSettings(`${LOCAL}?schema=public`).pool.options).toBe('-c timezone=UTC');
      expect(pgSettings(REMOTE).pool.options).toBeUndefined();
      expect(pgSettings(`${LOCAL}?pgbouncer=true`).pool.options).toBeUndefined();
    });

    it('un esquema privado llega al adaptador y al search_path del SQL escrito a mano', () => {
      const { schema, pool } = pgSettings(`${LOCAL}?schema=dev_gym`);
      expect(schema).toBe('dev_gym');
      expect(pool.options).toBe('-c timezone=UTC -c search_path="dev_gym"');
    });

    it('un esquema privado a traves de un pooler se rechaza: el SQL a mano acabaria en `public`', () => {
      expect(() => pgSettings(`${REMOTE}?schema=dev_gym`)).toThrow('necesita la conexion directa');
    });

    it('rechaza un nombre de esquema raro sin mostrar la URL', () => {
      expect(() => pgSettings(`${LOCAL}?schema=${encodeURIComponent('a" b')}`)).toThrow('El parametro schema de DATABASE_URL no es valido');
    });
  });
});
