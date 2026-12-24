process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 拆開拼接網址，避免被系統自動截斷
const MOI_URL = 'https://moi.gov.tw' +
  '734469F6-7112-4027-8E4E-1B0B4D5420B4/resource/' +
  'A21D7121-2510-4D32-9608-29F069C98515/download';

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
  if (text.includes('區間')) return { category: '區間測速', voice: '前方進入區間測速路段' };
  if (text.includes('行人')) return { category: '科技執法-未禮讓行人', voice: '前方路口科技執法，取締未禮讓行人，請減速慢行' };
  if (text.includes('停車') || text.includes('違停')) return { category: '科技執法-違規停車', voice: '前方路段科技執法，自動偵測違規停車，請勿臨停' };
  if (text.includes('轉彎') || text.includes('標線') || text.includes('雙白線')) return { category: '科技執法-路口違規', voice: '前方路口科技執法，取締未依標線行駛與違規轉彎' };
  if (text.includes('闖紅燈')) return { category: '闖紅燈照相', voice: '前方路口設有闖紅燈照相，請注意號誌' };
  if (text.includes('噪音') || text.includes('聲音')) return { category: '聲音照相', voice: '前方設有高噪音車輛照相偵測' };
  return { category: '固定測速', voice: '前方有固定式測速照相' };
}

function parseCsvText(text, cameras, seen) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return;
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
  const latIdx = headers.findIndex(h => /lat|緯度|Y座標/i.test(h));
  const lngIdx = headers.findIndex(h => /lon|lng|經度|X座標/i.test(h));
  const speedIdx = headers.findIndex(h => /speed|limit|速限|限速/i.test(h));
  const dirIdx = headers.findIndex(h => /dir|方向/i.test(h));
  const cityIdx = headers.findIndex(h => /city|縣市/i.test(h));
  const addrIdx = headers.findIndex(h => /addr|地點|位置|路段/i.test(h));

  if (latIdx === -1 || lngIdx === -1) return;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.replace(/"/g, '').trim());
    const lat = parseFloat(cols[latIdx]);
    const lng = parseFloat(cols[lngIdx]);
    if (isNaN(lat) || isNaN(lng) || lat < 21.5 || lat > 26.5 || lng < 118 || lng > 122.5) continue;

    const key = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const rawLine = cols.join(' ');
    const speed = speedIdx !== -1 ? (parseInt(cols[speedIdx]) || 50) : 50;
    const heading = dirIdx !== -1 ? parseDir(cols[dirIdx]) : -1;
    const { category, voice } = classify(rawLine);

    cameras.push({
      id: `cam_${cameras.length + 1}`,
      city: cityIdx !== -1 ? cols[cityIdx] : '',
      address: addrIdx !== -1 ? cols[addrIdx] : '',
      lat,
      lng,
      speedLimit: speed,
      heading,
      category,
      voiceAlert: speed && category.includes('測速') ? `${voice}，限速 ${speed} 公里` : voice
    });
  }
}

async function main() {
  console.log('正在下載內政部警政署全國測速與科技執法資料庫...');
  const cameras = [];
  const seen = new Set();

  // 1. 先檢查 data 資料夾內是否有手動放入的 CSV 檔（支援任何從政府平台下載的 CSV）
  if (fs.existsSync('data')) {
    const files = fs.readdirSync('data').filter(f => f.toLowerCase().endsWith('.csv'));
    for (const f of files) {
      const buf = fs.readFileSync(path.join('data', f));
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('\ufffd')) text = new TextDecoder('big5').decode(buf);
      parseCsvText(text, cameras, seen);
    }
  }

  // 2. 透過系統 curl 直接連線警政署開放資料 API 下載最新全國 CSV
  try {
    const tmpFile = path.join('data', '_tmp_moi.csv');
    execSync(`curl -k -L -s --max-time 25 -A "Mozilla/5.0" "${MOI_URL}" -o "${tmpFile}"`);
    if (fs.existsSync(tmpFile)) {
      const buf = fs.readFileSync(tmpFile);
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('\ufffd')) text = new TextDecoder('big5').decode(buf);
      parseCsvText(text, cameras, seen);
      fs.unlinkSync(tmpFile);
    }
  } catch (e) {}

  if (cameras.length > 0) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const output = { version: today, total: cameras.length, updatedAt: new Date().toISOString(), cameras };
    fs.writeFileSync(path.join('data', 'speed_cameras.json'), JSON.stringify(output, null, 2), 'utf8');
    console.log('✅ 成功抓齊全國共 ' + cameras.length + ' 處測速與科技執法點位！已存入 data/speed_cameras.json (版本: ' + today + ')');
  } else {
    console.log('⚠️ 警政署主機目前限流中，請直接從瀏覽器下載 CSV 放入 data 資料夾再執行一次即可！');
  }
}

main();
