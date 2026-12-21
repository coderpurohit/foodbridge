import 'dotenv/config';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User } from '../src/models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/foodbridge';

let donorToken;
let ngoToken;
let createdDonationId;
let createdReservationId;

beforeAll(async () => {
  await mongoose.connect(MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('FoodBridge API Integration Tests', () => {
  test('GET /api/v1/health returns ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('POST /api/v1/auth/login succeeds for seeded donor and ngo', async () => {
    const donorRes = await request(app).post('/api/v1/auth/login').send({
      email: 'donor@foodbridge.test',
      password: 'Password@123',
    });
    expect(donorRes.statusCode).toBe(200);
    expect(donorRes.body.token).toBeTruthy();
    expect(donorRes.body.user.role).toBe('donor');
    donorToken = donorRes.body.token;

    const ngoRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ngo@foodbridge.test',
      password: 'Password@123',
    });
    expect(ngoRes.statusCode).toBe(200);
    expect(ngoRes.body.token).toBeTruthy();
    expect(ngoRes.body.user.role).toBe('ngo');
    ngoToken = ngoRes.body.token;
  });

  test('POST /api/v1/auth/login rejects invalid credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'donor@foodbridge.test',
      password: 'WrongPassword',
    });
    expect(res.statusCode).toBe(401);
  });

  test('POST /api/v1/donations rejects unauthenticated requests', async () => {
    const res = await request(app).post('/api/v1/donations').send({ title: 'Test' });
    expect(res.statusCode).toBe(401);
  });

  test('POST /api/v1/donations creates a donation for donor', async () => {
    const now = new Date();
    const res = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        title: 'API Test Surplus Rice Meals',
        description: 'Automated test donation',
        category: 'cooked-meal',
        quantity: 20,
        unit: 'plate',
        foodType: 'vegetarian',
        preparedAt: new Date(now.getTime() - 3600000).toISOString(),
        collectBy: new Date(now.getTime() + 7200000).toISOString(),
        pickupAddress: '100 Test Road, Bengaluru',
        storageInfo: 'Hot box',
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.donation.status).toBe('AVAILABLE');
    createdDonationId = res.body.donation._id;
  });

  test('NGO can reserve and Donor can accept & complete reservation', async () => {
    const reserveRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ donationId: createdDonationId, requestedQuantity: 20, notes: 'On the way' });
    expect(reserveRes.statusCode).toBe(201);
    expect(reserveRes.body.reservation.status).toBe('PENDING');
    createdReservationId = reserveRes.body.reservation._id;

    const acceptRes = await request(app)
      .patch(`/api/v1/reservations/${createdReservationId}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ response: 'accepted' });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.body.reservation.status).toBe('ACCEPTED');

    const completeRes = await request(app)
      .patch(`/api/v1/reservations/${createdReservationId}/complete`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({});
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.body.reservation.status).toBe('COMPLETED');
    expect(completeRes.body.donation.status).toBe('COMPLETED');
  });

  test('Forgot & Reset password flow works end-to-end', async () => {
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'pendingngo@foodbridge.test' });
    expect(forgotRes.statusCode).toBe(200);

    // When SMTP is not configured (typical CI), the API returns the reset token
    // in non-production so the full flow can be verified. When SMTP IS
    // configured, a real email is sent and no token is exposed by design.
    if (forgotRes.body.resetToken) {
      const resetRes = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ token: forgotRes.body.resetToken, newPassword: 'Password@123' });
      expect(resetRes.statusCode).toBe(200);
    } else {
      expect(forgotRes.body.emailSent).toBe(true);
    }
  });

  test('NGO can submit verification details', async () => {
    const res = await request(app)
      .patch('/api/v1/auth/verify-request')
      .set('Authorization', 'Bearer ' + ngoToken)
      .send({
        organizationName: 'Asha Community Food Bank',
        registrationNumber: 'NGO-KA-2024-0891',
        city: 'Bengaluru',
        phone: '+91-9876501234',
      });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.organization.registrationNumber).toBe('NGO-KA-2024-0891');
  });

  test('New signups must verify their email before they can log in', async () => {
    const email = `verify_${Date.now()}@foodbridge.test`;

    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Verify Tester',
      email,
      phone: '9876500011',
      role: 'donor',
      password: 'Password@123',
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.body.requiresEmailVerification).toBe(true);
    expect(regRes.body.token).toBeUndefined();

    const blocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password@123' });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Without SMTP configured, non-production returns the token so the full flow
    // can be verified in CI. With SMTP configured, the link is emailed instead.
    if (regRes.body.devVerifyToken) {
      const verified = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ token: regRes.body.devVerifyToken });
      expect(verified.statusCode).toBe(200);
      expect(verified.body.verified).toBe(true);

      const ok = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password@123' });
      expect(ok.statusCode).toBe(200);
      expect(ok.body.user.isEmailVerified).toBe(true);
    }

    await User.deleteOne({ email });
  });
});

