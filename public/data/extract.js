// public/data/extract.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const htmlPath = path.resolve(
  __dirname,
  '../../../bahan simulasi genangan/dashboard_simulasi_genangan_rtd_sermo2021.html'
);
const outputPath = path.resolve(__dirname, 'rtd-sermo-data.json');

const html = fs.readFileSync(htmlPath, 'utf8');

function extractJsVar(source, varName) {
  const regex = new RegExp(`(?:const|let|var)\\s+${varName}\\s*=`);
  const match = regex.exec(source);
  if (!match) return null;

  let start = match.index + match[0].length;
  while (start < source.length && /\s/.test(source[start])) start++;

  const openChar = source[start];
  const closeChar = openChar === '{' ? '}' : openChar === '[' ? ']' : null;
  if (!closeChar) return null;

  let depth = 0;
  let inString = false;
  let stringChar = '';
  let end = -1;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    const prev = source[i - 1];

    if (inString) {
      if (ch === stringChar && prev !== '\\') inString = false;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inString = true;
      stringChar = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === -1) return null;
  const literal = source.slice(start, end + 1);
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(`res = ${literal};`, sandbox);
  return sandbox.res;
}

const dataX = extractJsVar(html, 'X');
if (!dataX) {
  console.error('Variabel X tidak ditemukan.');
  process.exit(1);
}

// Cek apakah ada variabel kontur terpisah di HTML (C, CONTOUR, CONTOURS, KONTUR, G)
for (const candidate of ['C', 'CONTOUR', 'CONTOURS', 'KONTUR', 'GEO_CONTOUR']) {
  const extra = extractJsVar(html, candidate);
  if (extra) {
    dataX.extraContours = extra;
    console.log(`Ditemukan variabel tambahan: ${candidate}`);
    break;
  }
}

fs.writeFileSync(outputPath, JSON.stringify(dataX));
console.log('Selesai! Key yang tersedia di JSON:', Object.keys(dataX));