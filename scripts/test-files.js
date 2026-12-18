'use strict';
// Self-test for main/files.js: resume text extraction (.docx, .pdf, .txt) and .docx export.
// Usage: node scripts/test-files.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const files = require('../main/files');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jq-files-'));
  try {
    const resume = {
      name: 'Jordan Lee', contact: 'jordan@example.com · Columbus, OH', summary: 'Analyst.',
      skills: ['SQL', 'Excel'], experience: [{ title: 'Intern', org: 'Acme', dates: '2025', bullets: ['Built a dashboard'] }],
      education: ['B.S. Statistics, 2025'], extras: [],
    };
    const docx = await files.buildDocx({ kind: 'resume', data: resume });
    fs.writeFileSync(path.join(dir, 'r.docx'), docx);
    const t1 = await files.extractResumeText(path.join(dir, 'r.docx'));
    assert(t1.includes('Jordan Lee') && t1.includes('Built a dashboard'));
    console.log('  ok  .docx export + extraction round trip');

    const cover = await files.buildDocx({ kind: 'cover', data: { greeting: 'Dear team,', paragraphs: ['One.', 'Two.'], signoff: 'Best,\nJordan' } });
    assert(cover.length > 1000);
    console.log('  ok  cover letter .docx export');

    await assert.rejects(files.buildDocx({ kind: 'resume', data: { name: 5 } }));
    await assert.rejects(files.buildDocx({ kind: 'other', data: {} }));
    console.log('  ok  malformed documents rejected');

    // pdf-parse ships sample PDFs; use one as a real-world PDF.
    const samplePdf = path.join(__dirname, '..', 'node_modules', 'pdf-parse', 'test', 'data', '01-valid.pdf');
    if (fs.existsSync(samplePdf)) {
      const t2 = await files.extractResumeText(samplePdf);
      assert(t2.includes('Trace-based Just-in-Time'), `pdf text was: ${t2.slice(0, 200)}`);
      console.log('  ok  .pdf extraction');
    } else {
      console.log('  --  .pdf extraction skipped (sample PDF not found)');
    }

    fs.writeFileSync(path.join(dir, 'r.txt'), 'Plain text resume for Jordan Lee with enough words to pass the check.');
    assert((await files.extractResumeText(path.join(dir, 'r.txt'))).startsWith('Plain text'));
    fs.writeFileSync(path.join(dir, 'r.exe'), 'x');
    await assert.rejects(files.extractResumeText(path.join(dir, 'r.exe')), /docx or \.pdf/);
    console.log('  ok  .txt extraction, other types rejected');

    assert.strictEqual(files.safeFileName('Brightwater: Labs/Resume?.docx', 'Resume'), 'Brightwater Labs Resume.docx');
    assert.strictEqual(files.safeFileName('', 'Resume'), 'Resume.docx');
    console.log('  ok  safe file names');
    console.log('\nfile checks passed.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error('FAILED:', e);
  process.exit(1);
});
