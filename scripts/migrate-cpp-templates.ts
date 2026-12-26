import './load-env';
import { prisma } from '../lib/prisma';
import { standardizeCppStarterCode } from '../lib/cppTemplate';

async function main() {
  const templates = await prisma.codeTemplate.findMany({
    where: { language: { equals: 'cpp', mode: 'insensitive' } },
    select: { id: true, code: true },
  });

  let updated = 0;
  for (const tmpl of templates) {
    const nextCode = standardizeCppStarterCode(tmpl.code);
    if (nextCode !== tmpl.code) {
      await prisma.codeTemplate.update({
        where: { id: tmpl.id },
        data: { code: nextCode },
      });
      updated += 1;
    }
  }

  console.log(`Standardized ${updated} of ${templates.length} C++ CodeTemplate records.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
