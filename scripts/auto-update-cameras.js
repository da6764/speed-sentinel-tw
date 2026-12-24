process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const MOI_URL = ['https:', '', 'opdadm.moi.gov.tw', 'api', 'v1', 'no-auth', 'resource', 'api', 'dataset',
  '734469F6-7112-4027-8E4E-1B0B4D5420B4', 'resource', 'A21D7121-2510-4D32-9608-29F069C98515', 'download'].join('/');
const CATALOG_URL = ['https:', '', 'data.gov.tw', 'datasets', 'export', 'csv'].join('/');

function parseDir(dirStr) {
  if (!dirStr) return -1;
  if (dirStr.includes('南向北') || dirStr.includes('北上')) return 0;
  if (dirStr.includes('東北')) return 45;
  if (dirStr.includes('西向東') || dirStr.includes('東行')) return 90;
  if (dirStr.includes('東南')) return 135;
  if (dirStr.includes('北向南') || dirStr.includes('南下')) return 180;
  if (dirStr.includes('西南')) return 225;
  if (dirStr.includes('東向西') || dirStr.includes('西行')) return 270;
  if (dirStr.includes('西北')) return 315;
  return -1;
}

function classify(text) {
  const tags = [];
  if (text.includes('區間')) tags.push('區間測速');
  if (text.includes('行人')) tags.push('未禮讓行人');
  if (text.includes('停車') || text.includes('違停')) tags.push('違規停車偵測');
  if (text.includes('轉彎') || text.includes('標線') || text.includes('雙白線') || text.includes('直行')) tags.push('未依標線轉彎');
  if (text.includes('闖紅燈')) tags.push('闖紅燈照相');
  if (text.includes('噪音') || text.includes('聲音')) tags.push('高噪音車輛照相');

  if (tags.length === 0) {
    if (text.includes('科技執法')) {
      return { category: '路口科技執法', voice: '前方路口設有科技執法，請依標線號誌行駛' };
    }
    return { category: '固定測速', voice: '前方有固定式測速照相' };
  }

  const combined = tags.join('、');
  if (tags.includes('高噪音車輛照相') && tags.length === 1) {
    return { category: '聲音照相', voice: '前方設有高噪音車輛照相偵測，請放低音量' };
  }
  if (tags.includes('違規停車偵測') && tags.length === 1) {
    return { category: '科技執法-違規停車', voice: '前方路段設有違規停車自動偵測，請勿臨停' };
  }
  return {
    category: `科技執法(${combined})`,
    voice: `前方路口科技執法，取締${combined}，請減速慢行`
  };
}

function splitCsvLine(line) {
  const res = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQ = !inQ;
    else if (ch === ',' && !inQ) { res.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  res.push(cur.trim());
  return res;
}

function parseCsvText(text, sourceHint, cameras, seenMap) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return 0;
  const headers = splitCsvLine(lines[0]);
  const latIdx = headers.findIndex(h => /lat|緯度|Y座標|座標Y/i.test(h));
  const lngIdx = headers.findIndex(h => /lon|lng|經度|X座標|座標X/i.test(h));
  const speedIdx = headers.findIndex(h => /speed|limit|速限|限速/i.test(h));
  const dirIdx = headers.findIndex(h => /dir|方向/i.test(h));
  const cityIdx = headers.findIndex(h => /city|縣市/i.test(h));
  const addrIdx = headers.findIndex(h => /addr|地點|位置|路段|路口/i.test(h));

  if (latIdx === -1 || lngIdx === -1) return 0;

  let added = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const lat = parseFloat(cols[latIdx]);
    const lng = parseFloat(cols[lngIdx]);
    if (isNaN(lat) || isNaN(lng) || lat < 21.5 || lat > 26.5 || lng < 118 || lng > 122.5) continue;

    const rawLine = `${sourceHint} ${cols.join(' ')}`;
    const speed = speedIdx !== -1 ? (parseInt(cols[speedIdx]) || 50) : 50;
    const heading = dirIdx !== -1 ? parseDir(cols[dirIdx]) : -1;
    const { category, voice } = classify(rawLine);

    const key = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
    if (seenMap.has(key)) {
      const existing = seenMap.get(key);
      if (!existing.category.includes(category) && category !== '固定測速') {
        existing.category = `${existing.category} + ${category}`;
        existing.voiceAlert = voice;
      }
      continue;
    }

    const item = {
      id: `cam_${cameras.length + 1}`,
      city: cityIdx !== -1 ? cols[cityIdx] : '',
      address: addrIdx !== -1 ? cols[addrIdx] : '',
      lat,
      lng,
      speedLimit: speed,
      heading,
      category,
      voiceAlert: speed && category.includes('測速') ? `${voice}，限速 ${speed} 公里` : voice
    };
    seenMap.set(key, item);
    cameras.push(item);
    added++;
  }
  return added;
}

function downloadToText(url, tmpName) {
  try {
    const tmpFile = path.join('data', tmpName);
    execSync(`curl -k -L -s --max-time 20 -A "Mozilla/5.0" "${url}" -o "${tmpFile}"`);
    if (!fs.existsSync(tmpFile)) return '';
    const buf = fs.readFileSync(tmpFile);
    fs.unlinkSync(tmpFile);
    if (buf.length < 50) return '';
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('\ufffd')) text = new TextDecoder('big5').decode(buf);
    return text;
  } catch (e) {
    return '';
  }
}

async function main() {
  console.log('正在載入既有全國資料庫並同步更新最新點位...');
  const cameras = [];
  const seenMap = new Map();
  const dbPath = path.join('data', 'speed_cameras.json');

  // 0. 先保留既有資料庫點位（防止政府某個主機深夜限流導致資料變少）
  if (fs.existsSync(dbPath)) {
    try {
      const oldData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      if (Array.isArray(oldData.cameras)) {
        for (const c of oldData.cameras) {
          const key = `${Number(c.lat).toFixed(4)}_${Number(c.lng).toFixed(4)}`;
          if (!seenMap.has(key)) {
            seenMap.set(key, c);
            cameras.push(c);
          }
        }
      }
    } catch (e) {}
  }
  console.log(`- 既有底庫保留：${cameras.length} 處`);

  // 1. 抓內政部警政署全國測速與執法總表
  const moiText = downloadToText(MOI_URL, '_tmp_moi.csv');
  const moiAdded = parseCsvText(moiText, '警政署測速', cameras, seenMap);
  console.log(`- 警政署總表新增：${moiAdded} 處`);

  // 2. 掃描全台 22 縣市與環保局獨立公開資料集（科技執法、違停、聲音/噪音照相）
  const catalogText = downloadToText(CATALOG_URL, '_tmp_catalog.csv');
  const extraDatasets = [];

  if (catalogText) {
    const cLines = catalogText.split(/\r?\n/).filter(l => l.trim());
    const cHeaders = splitCsvLine(cLines[0]);
    const titleIdx = cHeaders.findIndex(h => /資料集名稱|title/i.test(h));
    const urlIdx = cHeaders.findIndex(h => /資料下載網址|download/i.test(h));
    const fmtIdx = cHeaders.findIndex(h => /檔案格式|format/i.test(h));

    if (titleIdx !== -1 && urlIdx !== -1) {
      for (let i = 1; i < cLines.length; i++) {
        const cols = splitCsvLine(cLines[i]);
        const title = cols[titleIdx] || '';
        const fmt = fmtIdx !== -1 ? (cols[fmtIdx] || '') : '';
        const rawUrls = (cols[urlIdx] || '').split(/[\s,;]+/).filter(u => u.startsWith('http'));

        const isTarget = /(科技執法|違規停車.*偵測|聲音照相|噪音照相)/.test(title) && !/(件數|統計|預算|採購)/.test(title);
        if (isTarget && rawUrls.length > 0 && (!fmt || fmt.toUpperCase().includes('CSV'))) {
          extraDatasets.push({ title, url: rawUrls[0] });
        }
      }
    }
  }

  let extraAdded = 0;
  for (let i = 0; i < extraDatasets.length; i++) {
    const ds = extraDatasets[i];
    const csvText = downloadToText(ds.url, `_tmp_ds_${i}.csv`);
    if (csvText) {
      extraAdded += parseCsvText(csvText, ds.title, cameras, seenMap);
    }
  }

  if (cameras.length > 0) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const output = { version: today, total: cameras.length, updatedAt: new Date().toISOString(), cameras };
    fs.writeFileSync(dbPath, JSON.stringify(output, null, 2), 'utf8');
    console.log(`✅ 全部合併完成！全國總計 ${cameras.length} 處執法照相（本次新併入各縣市科技執法/違停/噪音共 ${extraAdded} 處）！`);
  }
}

main();
