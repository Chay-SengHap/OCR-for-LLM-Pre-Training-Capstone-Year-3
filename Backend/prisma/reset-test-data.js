import prisma from '../config/prisma.js';

async function resetTestData() {
  console.log('--- Starting Database Reset ---');

  const result = await prisma['$transaction'](async (tx) => {
    // 1. Delete all annotation edit history
    const historyDeleted = await tx.annotationHistory.deleteMany({});
    console.log(`Deleted ${historyDeleted.count} annotation history records.`);

    // 2. Delete all assignments
    const assignmentsDeleted = await tx.assignment.deleteMany({});
    console.log(`Deleted ${assignmentsDeleted.count} assignments.`);

    // 3. Reset all annotations to initial PENDING state
    const annotationsUpdated = await tx.annotation.updateMany({
      data: {
        status: 'PENDING',
        correctedContent: null,
        correctedAt: null,
        userId: null,
      },
    });
    console.log(`Reset ${annotationsUpdated.count} annotations to PENDING.`);

    return {
      historyDeleted: historyDeleted.count,
      assignmentsDeleted: assignmentsDeleted.count,
      annotationsUpdated: annotationsUpdated.count,
    };
  });

  console.log('\n--- Final Verification ---');
  const users = await prisma.user.count();
  const images = await prisma.image.count();
  const assignments = await prisma.assignment.count();
  const history = await prisma.annotationHistory.count();
  const statusCounts = await prisma.annotation.groupBy({
    by: ['status'],
    _count: true,
  });
  const nonNullContent = await prisma.annotation.count({
    where: { correctedContent: { not: null } },
  });
  const nonNullUsers = await prisma.annotation.count({
    where: { userId: { not: null } },
  });

  console.log({
    users,
    images,
    assignments,
    history,
    statusCounts,
    nonNullContent,
    nonNullUsers,
  });

  console.log('\nDatabase cleanup finished successfully!');
}

resetTestData()
  .catch((err) => {
    console.error('Error executing database reset:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma['$disconnect']();
  });
