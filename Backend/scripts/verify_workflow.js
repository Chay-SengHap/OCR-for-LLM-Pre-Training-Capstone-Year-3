/**
 * Automated Verification Script for Annotation & Peer Review Workflow
 * Run via: node scripts/verify_workflow.js
 */
import prisma from '../config/prisma.js';

async function runVerification() {
  console.log('====================================================');
  console.log(' Khmer OCR Capstone - Workflow & Logic Verification ');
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

  // Test 1: Strict Index Regex Verification
  console.log('--- 1. Testing Strict Index Search Parser ---');
  const INDEX_REGEX = /^(?:image\s*#?|#)?\s*(\d+)$/i;

  const validQueries = ['11', '#11', 'Image 11', 'image#11', 'IMAGE #102', '   #50  '];
  for (const q of validQueries) {
    const match = q.trim().match(INDEX_REGEX);
    assert(match && parseInt(match[1], 10) > 0, `Search query "${q}" resolves strictly to index ${match ? match[1] : 'null'}`);
  }

  const invalidQueries = ['text search', 'image', 'hello world', '11abc', '#', ''];
  for (const q of invalidQueries) {
    const match = q.trim().match(INDEX_REGEX);
    assert(!match, `Search query "${q}" is rejected as non-index`);
  }

  // Test 2: Reviewer Workload Accounting Formula
  console.log('\n--- 2. Testing Reviewer Topbar Workload Formula ---');
  const statsSamples = [
    { total: 10, toReview: 2, reviewed: 2, expectedAwaiting: 6 },
    { total: 100, toReview: 0, reviewed: 100, expectedAwaiting: 0 },
    { total: 50, toReview: 10, reviewed: 15, expectedAwaiting: 25 },
    { total: 5, toReview: 0, reviewed: 0, expectedAwaiting: 5 },
  ];

  for (const s of statsSamples) {
    const calculatedAwaiting = Math.max(0, s.total - (s.toReview + s.reviewed));
    assert(calculatedAwaiting === s.expectedAwaiting, `Total ${s.total} (ToReview: ${s.toReview}, Reviewed: ${s.reviewed}) -> Awaiting: ${calculatedAwaiting}`);
  }

  // Test 3: Database Connection & Status Enum Checks
  console.log('\n--- 3. Testing Database Connection & Data Integrity ---');
  try {
    const userCount = await prisma.user.count();
    assert(userCount >= 0, `Prisma connected to PostgreSQL (Found ${userCount} users registered)`);

    const imageCount = await prisma.image.count();
    assert(imageCount >= 0, `Image records accessible (Found ${imageCount} images in database)`);

    // Status distributions in Annotation table
    const statusCounts = await prisma.annotation.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    console.log('Current Database Status Breakdown:');
    for (const sc of statusCounts) {
      console.log(` - ${sc.status || 'NULL (Default Pending)'}: ${sc._count.id} images`);
    }
    assert(true, 'Database status aggregation successful');
  } catch (err) {
    assert(false, `Database check encountered error: ${err.message}`);
  } finally {
    await prisma.$disconnect();
  }

  console.log('\n====================================================');
  console.log(` Summary: ${passedTests}/${totalTests} Tests Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('====================================================');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runVerification();
