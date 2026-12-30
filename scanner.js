// Screenshot scanner: PaddleOCR (PP-OCRv6 tiny) on ONNX Runtime Web. Runs on the phone.
const LIB = 'https://cdn.jsdelivr.net/npm/ppu-paddle-ocr@6.7.0/web/+esm';
const $ = id => document.getElementById(id);
let service, field = 'sc', words = [], width = 0;

async function engine() {
  if (service) return service;
  const { PaddleOcrService } = await import(LIB);
  const s = new PaddleOcrService({ recognition: { strategy: 'per-box' } });
  await s.initialize();
  return (service = s);
}

const say = t => { $('status').textContent = t; };
const centre = w => [w.box.x + w.box.width / 2, w.box.y + w.box.height / 2];

function fill() {
  // Score: "3 - 1". Colons are skipped so the match clock is not read as a score.
  const score = words.map(w => w.text.match(/^\D*?\b(\d{1,2})\s*[-–—]\s*(\d{1,2})\b\D*$/)).find(Boolean);
  if (score) { $('gf').value = score[1]; $('ga').value = score[2]; }

  // Scorers: names followed by a goal minute, on the left half (your side).
  const goals = {};
  for (const w of words) {
    const m = w.text.match(/^([\p{L}][\p{L} .’'-]+?)\s*((?:\d{1,3}(?:\+\d+)?\s*['’′][\s,]*)+)$/u);
    if (m && centre(w)[0] < width / 2) goals[m[1]] = (goals[m[1]] || 0) + m[2].match(/['’′]/g).length;
  }
  const list = Object.entries(goals).map(([n, c]) => `${n} ${c}`).join(', ');
  if (list) $('sc').value = list;

  // POTM: the closest name to the "Player of the Match" heading.
  const head = words.find(w => /(player|man)\s*of\s*the\s*match|potm|motm/i.test(w.text));
  if (head) {
    const [x, y] = centre(head);
    const dist = w => Math.hypot(centre(w)[0] - x, centre(w)[1] - y);
    const name = words.filter(w => w !== head && /^\p{L}[\p{L} .’'-]{2,}$/u.test(w.text)).sort((a, b) => dist(a) - dist(b))[0];
    if (name) $('potm').value = name.text;
  }
  return [score && 'score', list && 'scorers', head && 'POTM'].filter(Boolean);
}

function chips() {
  $('chips').replaceChildren(...words.map(w => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = w.text;
    b.onclick = () => {
      const input = $(field), many = field === 'sc' || field === 'as';
      input.value = many && input.value ? `${input.value}, ${w.text}` : w.text;
    };
    return b;
  }));
}

$('shot').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.disabled = true;
  try {
    say('Loading the scanner. The first time needs internet.');
    const ocr = await engine();
    say('Reading the screenshot…');
    const img = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    width = canvas.width = img.width; canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
    $('f').reset();
    const result = await ocr.recognize(canvas, { flatten: true });
    words = result.results.map(r => ({ text: r.text.trim(), box: r.box })).filter(w => w.text);
    const found = fill();
    chips();
    say(words.length ? `Filled: ${found.join(', ') || 'nothing automatically'}. Check the form before saving.` : 'No text found. Try a sharper screenshot.');
  } catch (err) {
    console.error(err);
    say(`Scan failed: ${err.message}`);
  }
  e.target.disabled = false;
  e.target.value = '';
};

for (const id of ['opp', 'sc', 'as', 'potm']) $(id).addEventListener('focus', () => {
  field = id;
  $('target').textContent = $(id).parentElement.textContent.trim();
});
$('swap').onclick = () => { [$('gf').value, $('ga').value] = [$('ga').value, $('gf').value]; };
