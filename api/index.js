'use strict';
/* Vercel entry point: hands each request to the normal SkillBridge server.
   Vercel's disk is read-only apart from the temp folder and is not shared or kept between instances, so this suits a demo only.
   Set SIGNING_KEY_PEM in the project settings so every instance signs with the same key. */
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

if (!process.env.DEMO) process.env.DEMO = '1';                    // keep the one-click demo on, although NODE_ENV is production

const { createApp } = require('../server');

const dataDir = process.env.DATA_DIR || path.join(os.tmpdir(), 'skillbridge');
fs.mkdirSync(dataDir, { recursive: true });
/* roles and tasks are read from the repo by server.js; only the database and key go in dataDir */
const app = createApp({ dataDir, sampleCourse: process.env.SAMPLE_COURSE !== '0' });

module.exports = (req, res) => { app.server.emit('request', req, res); };
