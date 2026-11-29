import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import fs from 'fs';
import { serverTimestamp, Timestamp } from 'firebase/firestore';

const ADMIN_EMAIL = 'sabirismayil01@gmail.com';

async function runTests() {
  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: 'patrul-qeyd-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const adminCtx = testEnv.authenticatedContext('admin-uid', {
    email: ADMIN_EMAIL,
    email_verified: true,
  });
  const spoofedAdminCtx = testEnv.authenticatedContext('spoof-uid', {
    email: ADMIN_EMAIL,
    email_verified: false,
  });
  const otherUserCtx = testEnv.authenticatedContext('other-uid', {
    email: 'other@example.com',
    email_verified: true,
  });
  const anonCtx = testEnv.unauthenticatedContext();

  const validSavedLocation = {
    id: 'loc-1',
    label: 'Azadlıq 116',
    area: 'Azadlıq 116',
    building: 'mənzil 120',
    entranceOrCode: '1-ci blok',
    note: 'Samsung servis binası',
    usageCount: 0,
    lastUsedAt: 1700000000000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Dirty Dozen Tests
  await assertFails(anonCtx.firestore().collection('savedLocations').doc('loc-1').set(validSavedLocation));
  await assertFails(otherUserCtx.firestore().collection('savedLocations').doc('loc-1').set(validSavedLocation));
  await assertFails(spoofedAdminCtx.firestore().collection('savedLocations').doc('loc-1').set(validSavedLocation));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, isRoot: true }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, id: 'loc-2' }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, area: 'x'.repeat(300) }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, phones: [12345] }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, coordinates: { lat: 999, lng: 49.8 } }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').set({ ...validSavedLocation, createdAt: Timestamp.fromMillis(1577836800000) }));

  // Admin succeed & viewer read succeed
  await assertSucceeds(adminCtx.firestore().collection('savedLocations').doc('loc-1').set(validSavedLocation));
  await assertSucceeds(anonCtx.firestore().collection('savedLocations').doc('loc-1').get());
  await assertFails(otherUserCtx.firestore().collection('savedLocations').doc('loc-1').delete());
  await assertFails(otherUserCtx.firestore().collection('savedLocations').doc('loc-1').update({ area: 'Hack' }));
  await assertFails(adminCtx.firestore().collection('savedLocations').doc('loc-1').update({ id: 'loc-99', updatedAt: serverTimestamp() }));

  await testEnv.cleanup();
}

void runTests;
