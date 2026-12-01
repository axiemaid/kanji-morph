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

  exec(`python3 morph.py "${inPath}" --output "${outPath}"`, { cwd: ROOT, timeout: 30000 }, (err, stdout) => {
    if (err) return res.json({ error: err.message, output: stdout });
    // Save kanji crop
    exec(`python3 -c "import cv2; cv2.imwrite('${cropPath}', cv2.imread('${inPath}')[420:780,420:780])"`, { cwd: ROOT }, () => {
      res.json({ output: stdout, cropUrl: `/img/${name}-crop.png` });
    });
  });
});

app.post('/api/upload', upload.array('images', 20), (req, res) => {
  const files = req.files;
  if (!files.length) return res.json({ results: [] });
  let done = 0;
  const results = [];

  files.forEach(f => {
    const name = f.filename;
    const inPath = f.path;
    const outPath = path.join(OUTPUT, name + '-morph.json');
    const cropPath = path.join(OUTPUT, name + '-crop.png');

    const cmd = `python3 morph.py "${inPath}" --output "${outPath}" && python3 -c "import cv2; cv2.imwrite('${cropPath}', cv2.imread('${inPath}')[420:780,420:780])"`;
    exec(cmd, { cwd: ROOT, timeout: 30000 }, (err, stdout) => {
      done++;
      results.push({ name: f.originalname, success: !err, output: stdout });
      if (done === files.length) res.json({ results });
    });
  });
});

app.get('/api/compare', (req, res) => {
  exec(`python3 compare.py "${OUTPUT}"`, { cwd: ROOT, timeout: 30000 }, (err, stdout) => {
    if (err) { res.json({ pairs: [], count: 0 }); return; }
    try { res.json(JSON.parse(stdout.trim())); }
    catch (e) { res.json({ pairs: [], count: 0 }); }
  });
});

app.listen(PORT, () => console.log(`Kanji Morphology: http://localhost:${PORT}`));
