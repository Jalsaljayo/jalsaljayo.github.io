#!/usr/bin/env node
/**
 * [선택 실행] 메이드보카 (MadeVoca) 외부 CDN 완전 내장화 & SHA-384 SRI 자동 적용 도구
 * - PC(Node.js 18+)에서 1회 실행하면 @supabase/supabase-js@2.49.1 원본을 내려받아
 *   ./vendor/supabase-2.49.1.min.js 로 저장하고, index.html · delete-account.html · sw.js 를
 *   외부 CDN 없이 100% 자체 도메인('self') + SHA-384 무결성(SRI) 검증 모드로 자동 전환합니다.
 *
 * [실행 방법]
 *   node selfhost-supabase.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

const SUPABASE_CDN_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.js';
const LOCAL_REL_PATH = './vendor/supabase-2.49.1.min.js';

function fetchBytes(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        resolve(fetchBytes(nextUrl));
        return;
      }
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode} from ${url}`));
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

const buf = await fetchBytes(SUPABASE_CDN_URL);
if (buf.length < 20000) {
  throw new Error('다운로드된 supabase-js 파일 크기가 비정상적으로 작습니다.');
}

fs.mkdirSync(path.resolve('vendor'), { recursive: true });
fs.writeFileSync(path.resolve('vendor/supabase-2.49.1.min.js'), buf);

const sri = 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
const newTag = `<script src="${LOCAL_REL_PATH}" integrity="${sri}" crossorigin="anonymous"></script>`;

for (const htmlFile of ['index.html', 'delete-account.html']) {
  if (!fs.existsSync(htmlFile)) continue;
  let txt = fs.readFileSync(htmlFile, 'utf8');
  txt = txt.replace(
    /<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2\.49\.1"[^>]*><\/script>/g,
    newTag
  );
  fs.writeFileSync(htmlFile, txt, 'utf8');
}

if (fs.existsSync('sw.js')) {
  let sw = fs.readFileSync('sw.js', 'utf8');
  if (!sw.includes(LOCAL_REL_PATH)) {
    sw = sw.replace("'./index.html',", `'./index.html',\n  '${LOCAL_REL_PATH}',`);
    fs.writeFileSync('sw.js', sw, 'utf8');
  }
}

console.log(`[완료] ${LOCAL_REL_PATH} 저장 (${(buf.length / 1024).toFixed(1)} KB)`);
console.log(`[SRI ] ${sri}`);
console.log(`[적용] index.html, delete-account.html, sw.js 가 100% 로컬 셀프호스팅 + SRI 모드로 전환되었습니다!`);
