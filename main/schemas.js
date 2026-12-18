'use strict';
// Zod schemas for Claude's structured outputs. Also used to validate documents
// the renderer asks us to turn into .docx files.
// Note: structured outputs don't support numeric/length constraints, so ranges are
// enforced in code after parsing rather than in the schema.

const { z } = require('zod');

const JobSchema = z.object({
  title: z.string().describe('Job title exactly as posted'),
  company: z.string().describe('Hiring company'),
  location: z.string().describe('City, state, or "Remote (US)"'),
  url: z.string().describe('Direct https link to the posting'),
  salary: z.string().describe('Salary or pay range as listed, or empty string'),
  summary: z.string().describe('One or two sentences on the role'),
  posted: z.string().describe('When it was posted, e.g. "3 days ago" or "2026-12-10", or empty string'),
  match: z.number().describe('0-100 fit against the search settings'),
  why: z.string().describe('One short line on why it fits (or what does not)'),
});

const JobsSchema = z.object({
  jobs: z.array(JobSchema).describe('Up to 10 real, currently open postings'),
});

const ExperienceSchema = z.object({
  title: z.string(),
  org: z.string(),
  dates: z.string(),
  bullets: z.array(z.string()),
});

const ResumeSchema = z.object({
  name: z.string(),
  contact: z.string().describe('One line: email · phone · city · links, exactly as in the resume'),
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(ExperienceSchema),
  education: z.array(z.string()).describe('One line per entry, e.g. "B.S. Biology, Ohio State University, 2019"'),
  extras: z.array(z.string()).describe('Certifications, projects, volunteering, languages: one line each'),
});

const CoverSchema = z.object({
  greeting: z.string().describe('e.g. "Dear Hiring Team,"'),
  paragraphs: z.array(z.string()),
  signoff: z.string().describe('Closing and name on separate lines, e.g. "Sincerely,\\nJordan Lee"'),
});

module.exports = { z, JobSchema, JobsSchema, ResumeSchema, CoverSchema };
