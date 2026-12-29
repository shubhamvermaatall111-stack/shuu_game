import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_LEVELS } from '../src/game/levels';
import { renderUniquenessReportMarkdown } from '../src/game/validation/levelUniqueness';

const out = resolve(process.cwd(), 'PROJECT_CHAOS_LEVEL_REPORT.md');
writeFileSync(out, renderUniquenessReportMarkdown(ALL_LEVELS), 'utf8');
console.log(`Wrote ${out}`);
