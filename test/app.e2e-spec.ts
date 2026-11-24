import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('LabTrack NestJS + TypeORM + MySQL E2E Suite', () => {
  let app: INestApplication;
  let baseUrl: string;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    await app.listen(0);
    const address = app.getHttpServer().address();
    const port = typeof address === 'string' ? 3000 : address.port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /health should confirm server uptime and active MySQL connection', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe('ok');
    expect(body.database).toBe('connected');
  });

  it('GET /auth/me without Bearer token should return 401 Unauthorized', async () => {
    const res = await fetch(`${baseUrl}/auth/me`);
    expect(res.status).toBe(401);
  });

  it('POST /auth/login should authenticate seeded admin and issue JWT', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@labtrack.edu',
        password: 'Password123!',
      }),
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.accessToken).toBeDefined();
    expect(body.user.role).toBe('ADMIN');
    expect(body.user.passwordHash).toBeUndefined();
    adminToken = body.accessToken;
  });

  it('GET /appointments/summary with admin JWT should return MySQL aggregate metrics', async () => {
    const res = await fetch(`${baseUrl}/appointments/summary`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(typeof body.laboratories.total).toBe('number');
    expect(typeof body.equipment.total).toBe('number');
    expect(typeof body.appointments.total).toBe('number');
  });
});
