'use strict';
// Resume import (.docx via mammoth, .pdf via pdf-parse, plain text) and .docx export (docx package).

const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
// Require the library file directly: pdf-parse's index.js runs a self-test when it thinks it's the main module.
const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const {
  Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, TabStopType, LevelFormat,
} = require('docx');
const { ResumeSchema, CoverSchema } = require('./schemas');

const MAX_RESUME_BYTES = 15 * 1024 * 1024;
const MAX_TEXT = 60000;

function tidyText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT);
}

/** Extract plain text from a resume file. */
async function extractResumeText(filePath) {
  const stat = fs.statSync(filePath);
  if (stat.size > MAX_RESUME_BYTES) throw new Error('That file is larger than 15 MB. Save a smaller copy and try again.');
  const ext = path.extname(filePath).toLowerCase();
  let text = '';
  if (ext === '.docx') {
    const res = await mammoth.extractRawText({ path: filePath });
    text = res.value;
  } else if (ext === '.pdf') {
    const res = await pdfParse(fs.readFileSync(filePath));
    text = res.text;
  } else if (ext === '.txt' || ext === '.md') {
    text = fs.readFileSync(filePath, 'utf8');
  } else {
    throw new Error('Pick a .docx or .pdf file.');
  }
  text = tidyText(text);
  if (text.length < 40) {
    throw new Error(ext === '.pdf'
      ? "No text could be read from that PDF (it may be a scanned image). Try the .docx version of your resume."
      : 'That file has almost no text in it.');
  }
  return text;
}

// ---------------------------------------------------------------- docx building

const FONT = 'Calibri';

function run(text, opts = {}) {
  return new TextRun({ text: String(text || ''), font: FONT, size: opts.size || 22, bold: !!opts.bold, italics: !!opts.italics, color: opts.color });
}

function heading(text) {
  return new Paragraph({
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '7A8794', space: 2 } },
    children: [run(text.toUpperCase(), { bold: true, size: 22, color: '1F3A5F' })],
  });
}

function bullet(text) {
  return new Paragraph({ numbering: { reference: 'jq-bullets', level: 0 }, spacing: { after: 40 }, children: [run(text)] });
}

const NUMBERING = {
  config: [{
    reference: 'jq-bullets',
    levels: [{
      level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 360, hanging: 260 } } },
    }],
  }],
};

const PAGE = { page: { margin: { top: 1008, bottom: 1008, left: 1080, right: 1080 } } }; // 0.7" / 0.75"

function buildResumeDoc(r) {
  const children = [];
  if (r.name) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [run(r.name, { bold: true, size: 36 })] }));
  }
  if (r.contact) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [run(r.contact, { size: 20, color: '444444' })] }));
  }
  if (r.summary) {
    children.push(heading('Summary'));
    children.push(new Paragraph({ spacing: { after: 60 }, children: [run(r.summary)] }));
  }
  if (r.skills && r.skills.length) {
    children.push(heading('Skills'));
    children.push(new Paragraph({ spacing: { after: 60 }, children: [run(r.skills.join('  \u2022  '))] }));
  }
  if (r.experience && r.experience.length) {
    children.push(heading('Experience'));
    for (const job of r.experience) {
      children.push(new Paragraph({
        spacing: { before: 120, after: 40 },
        tabStops: [{ type: TabStopType.RIGHT, position: 10080 }],
        children: [
          run(job.title, { bold: true }),
          run(job.org ? ` \u2014 ${job.org}` : ''),
          run(job.dates ? `\t${job.dates}` : '', { color: '555555' }),
        ],
      }));
      for (const b of job.bullets || []) children.push(bullet(b));
    }
  }
  if (r.education && r.education.length) {
    children.push(heading('Education'));
    for (const e of r.education) children.push(new Paragraph({ spacing: { after: 40 }, children: [run(e)] }));
  }
  if (r.extras && r.extras.length) {
    children.push(heading('Additional'));
    for (const e of r.extras) children.push(bullet(e));
  }
  return new Document({
    creator: 'Job Quest',
    title: `${r.name || 'Resume'}`,
    numbering: NUMBERING,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: PAGE, children }],
  });
}

function buildCoverDoc(c) {
  const children = [];
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  children.push(new Paragraph({ spacing: { after: 240 }, children: [run(date)] }));
  if (c.greeting) children.push(new Paragraph({ spacing: { after: 200 }, children: [run(c.greeting)] }));
  for (const p of c.paragraphs || []) children.push(new Paragraph({ spacing: { after: 200, line: 300 }, children: [run(p)] }));
  const lines = String(c.signoff || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
  lines.forEach((line, i) => children.push(new Paragraph({ spacing: { before: i === 0 ? 120 : 0, after: i === 0 ? 360 : 0 }, children: [run(line)] })));
  return new Document({
    creator: 'Job Quest',
    title: 'Cover letter',
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children }],
  });
}

/** Validate a renderer-supplied document and build a .docx Buffer. */
async function buildDocx(doc) {
  if (!doc || typeof doc !== 'object') throw new Error('Nothing to save.');
  if (doc.kind === 'resume') {
    const r = ResumeSchema.safeParse(doc.data);
    if (!r.success) throw new Error('The resume draft is incomplete.');
    return Packer.toBuffer(buildResumeDoc(r.data));
  }
  if (doc.kind === 'cover') {
    const c = CoverSchema.safeParse(doc.data);
    if (!c.success) throw new Error('The cover letter draft is incomplete.');
    return Packer.toBuffer(buildCoverDoc(c.data));
  }
  throw new Error('Unknown document type.');
}

function safeFileName(name, fallback) {
  const base = String(name || '')
    .replace(/\.docx$/i, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .replace(/[. ]+$/, '');
  return `${base || fallback}.docx`;
}

module.exports = { extractResumeText, buildDocx, safeFileName, tidyText };
