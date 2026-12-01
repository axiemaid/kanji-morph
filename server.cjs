const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { exec } = require('child_process');

const app = express();
const PORT = 3067;
const ROOT = __dirname;
const OUTPUT = path.join(ROOT, 'output');
const INBOX = path.join(ROOT, 'inbox');
fs.mkdirSync(OUTPUT, { recursive: true });
fs.mkdirSync(INBOX, { recursive: true });

app.use(express.json());
app.use(express.static(path.join(ROOT, 'static')));
app.use('/img', express.static(OUTPUT));
const upload = multer({ dest: INBOX });

app.get('/api/results', (req, res) => {
  const results = [];
  if (fs.existsSync(OUTPUT)) {
    for (const f of fs.readdirSync(OUTPUT)) {
      if (f.endsWith('-morph.json')) {
        try { results.push({ name: f.replace('-morph.json',''), ...JSON.parse(fs.readFileSync(path.join(OUTPUT, f), 'utf8')) }); }
        catch (e) {}
      }
    }
  }
  res.json(results);
});

app.post('/api/analyze', upload.single('image'), (req, res) => {
  if (!req.file) return res.json({ error: 'No file' });
  const name = req.file.filename;
  const inPath = req.file.path;
  const outPath = path.join(OUTPUT, name + '-morph.json');
  const cropPath = path.join(OUTPUT, name + '-crop.png');

  exec(`python3 morph.py "${inPath}" --output "${outPath}"`, { cwd: ROOT, timeout: 30000 }, (err, stdout, stderr) => {
    if (err) return res.json({ error: err.message, output: stdout });
    // Also save the kanji crop image
    exec(`python3 -c "import cv2; img=cv2.imread('${inPath}'); cv2.imwrite('${cropPath}', img[420:780,420:780])"`, { cwd: ROOT }, () => {
      res.json({
        output: stdout,
        morphUrl: `/img/${name}-morph.json`,
        cropUrl: `/img/${name}-crop.png`,
      });
    });
  });
});

app.post('/api/upload', upload.array('images', 20), (req, res) => {
  const results = [];
  let done = 0;
  const files = req.files;
  if (!files.length) return res.json({ results });

  files.forEach(f => {
    const name = f.filename;
    const inPath = f.path;
    const outPath = path.join(OUTPUT, name + '-morph.json');

    exec(`python3 morph.py "${inPath}" --output "${outPath}"`, { cwd: ROOT, timeout: 30000 }, (err, stdout) => {
      done++;
      results.push({ name: f.originalname, success: !err, output: stdout });
      if (done === files.length) res.json({ results });
    });
  });
});

app.get('/api/compare', (req, res) => {
  // Load all morph results and compute pairwise NCC
  const results = {};
  if (fs.existsSync(OUTPUT)) {
    for (const f of fs.readdirSync(OUTPUT)) {
      if (f.endsWith('-morph.json')) {
        try {
          const d = JSON.parse(fs.readFileSync(path.join(OUTPUT, f), 'utf8'));
          results[f.replace('-morph.json','')] = d;
        } catch (e) {}
      }
    }
  }

  const names = Object.keys(results);
  const pairs = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = results[names[i]];
      const b = results[names[j]];
      const huA = a.hu_moments || [];
      const huB = b.hu_moments || [];
      let huDist = 0;
      for (let k = 0; k < Math.min(huA.length, huB.length); k++) {
        huDist += Math.pow(huA[k] - huB[k], 2);
      }
      huDist = Math.sqrt(huDist);
      pairs.push({ a: names[i], b: names[j], hu_distance: huDist, ncc: null });
    }
  }
  pairs.sort((a, b) => (a.hu_distance || 0) - (b.hu_distance || 0));
  res.json({ pairs, count: names.length });
});

app.listen(PORT, () => console.log(`Kanji Morphology: http://localhost:${PORT}`));
