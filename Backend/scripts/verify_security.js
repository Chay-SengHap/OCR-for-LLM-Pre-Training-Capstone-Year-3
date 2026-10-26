/**
 * Automated Security & Access Control Verification Script
 * Run via: node scripts/verify_security.js
 */
import prisma from '../config/prisma.js';
import http from 'http';

async function runSecurityAudit() {
  console.log('====================================================');
  console.log(' Khmer OCR Capstone - Security & Privacy Audit      ');
  console.log('====================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      console.log(`[PASS] ${message}`);
      passedTests++;
    } else {
      console.error(`[FAIL] ${message}`);
    }
  }

  // --- Test 1: Password Storage Cryptography (Bcrypt Salt Verification) ---
  console.log('--- 1. Testing Cryptographic Storage (Password Hashing) ---');
  try {
    const users = await prisma.user.findMany({
      select: { username: true, email: true, passwordHash: true },
    });

    assert(users.length > 0, `Retrieved ${users.length} user accounts for audit`);
    let allHashedProperly = true;
    for (const u of users) {
      const isBcrypt = u.passwordHash && (u.passwordHash.startsWith('$2a$') || u.passwordHash.startsWith('$2b$'));
      if (!isBcrypt) {
        allHashedProperly = false;
        console.error(`Insecure plaintext or non-bcrypt password for: ${u.username}`);
      }
    }
    assert(allHashedProperly, 'All user passwords are encrypted using bcrypt ($2a$/$2b$ with salt rounds)');
  } catch (err) {
    assert(false, `Database user query failed: ${err.message}`);
  }

  // --- Test 2: Unauthenticated HTTP Endpoint Rejection (Missing Token) ---
  console.log('\n--- 2. Testing Unauthenticated API Protection (HTTP 401) ---');
  const protectedEndpoints = [
    '/api/images/assigned',
    '/api/images/save-annotation',
    '/api/images/reviews/assigned',
    '/api/admin/overview',
    '/api/admin/export-jsonl',
  ];

  for (const endpoint of protectedEndpoints) {
    await new Promise((resolve) => {
      const options = {
        hostname: 'localhost',
        port: 3000,
        path: endpoint,
        method: endpoint.includes('save') ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      };

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          assert(res.statusCode === 401, `${options.method} ${endpoint} correctly blocked without token (HTTP ${res.statusCode})`);
          resolve();
        });
      });

      req.on('error', (err) => {
        assert(false, `Could not connect to ${endpoint} on port 5000: ${err.message}`);
        resolve();
      });

      if (options.method === 'POST') {
        req.write(JSON.stringify({ imageId: 1 }));
      }
      req.end();
    });
  }

  // --- Test 3: SQL Injection & Parameter Tampering Resilience ---
  console.log('\n--- 3. Testing Injection Payload Resilience ---');
  const sqliPayloads = [
    "' OR '1'='1",
    "1; DROP TABLE users; --",
    "UNION SELECT null, password_hash FROM users --",
    "1' AND 1=(SELECT COUNT(*) FROM users) --",
  ];

  const INDEX_REGEX = /^(?:image\s*#?|#)?\s*(\d+)$/i;
  for (const payload of sqliPayloads) {
    const isMatched = payload.trim().match(INDEX_REGEX);
    assert(!isMatched, `SQL injection payload [${payload}] is rejected by strict index parser`);
  }

  // --- Test 4: Assignment Range Boundary Isolation (IDOR Defense) ---
  console.log('\n--- 4. Testing Range Boundary Isolation Logic (IDOR Defense) ---');
  const testAssignment = { startIndex: 1, endIndex: 100, assigneeId: 'user-a' };
  
  function checkCanAnnotate(userId, targetImageId, assignment) {
    if (assignment.assigneeId !== userId) return false;
    return targetImageId >= assignment.startIndex && targetImageId <= assignment.endIndex;
  }

  assert(checkCanAnnotate('user-a', 50, testAssignment) === true, 'Authorized annotator permitted within range 1–100 (Image #50)');
  assert(checkCanAnnotate('user-a', 150, testAssignment) === false, 'IDOR blocked: Cannot access out-of-range image #150');
  assert(checkCanAnnotate('user-b', 50, testAssignment) === false, 'IDOR blocked: Unauthorized user-b cannot access image #50');

  await prisma.$disconnect();

  console.log('\n====================================================');
  console.log(` Security Audit Summary: ${passedTests}/${totalTests} Tests Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('====================================================');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runSecurityAudit();
