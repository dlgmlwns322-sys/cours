const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = __dirname;
const OLD_NAMES = ['머니페이스', 'money-pace', 'moneypace'];

const COLORS = `#33333380 #C94444 #C944441F #25C087 #1058BA #1B78E6 #559FF2 #8FC3FA #9CBCF5
#FFFFFF #FFFFFF0D #FFFFFF0F #FFFFFF12 #FFFFFF14 #FFFFFF17 #FFFFFF1F #FFFFFF24 #FFFFFF26 #FFFFFF29 #FFFFFF2E #FFFFFF30 #FFFFFF33 #FFFFFF3D #FFFFFF40 #FFFFFF47 #FFFFFF4D #FFFFFF59 #FFFFFF73 #FFFFFF8C #FFFFFF99 #FFFFFFD6 #FFFFFFEB
#3B7DD80D #3B7DD81F #0B1F3A #0B1F3A1F #0B1F3A33 #0B1F3A3D #0B1F3A47 #0B1F3A4D #0B1F3A73 #0B1F3AA6 #0B1F3AB3 #1B4F9633
#FFFFFF66 #FFFFFFA6 #FFFFFFC7 #FFFFFFD9 #FFFFFFF2 #D3E5FB #D3E5FB00 #D3E5FB99 #8DBBF5 #2F7BE0 #2F7BE04D #1763C4
#E8DFF6 #E8DFF600 #E8DFF699 #BBA8EA #7A63CB #7A63CB4D #FBE0D8 #FBE0D800 #FBE0D899 #F4AD9E #E0665C #E0665C4D #FCE7C6 #FCE7C600 #FCE7C699 #F6BC6E #E56E2B #E56E2B4D
#0B101E #0B101E00 #0B101E99 #F27878 #F2787833 #3D5490 #8FACEB #8FACEB33 #29324DF2 #1E2640EB #050A1880 #00000066
#D9F5F3 #FFECDF #F5E7FF #EBEEF2 #FFE9F1 #F3EBE5 #FFE8E8 #E1EEFF #E9EAFF #DEF5E8 #FCF2DB #F0F2F5
#2A5362 #58484A #4C4271 #404A61 #584460 #4A4751 #584354 #334A71 #3D4571 #305255 #555044 #475065
#4ECFC5 #FFA768 #CE90FF #A1AFC3 #FF95BD #C7A186 #FF9191 #70AFFF #959BFF #63CE95 #F3C354 #BAC3D1`.split(/\s/);

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const local = () => ({ index: read('index.html'), manifest: read('manifest.json') });
const ver = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
const codeVer = (f) => crypto.createHash('sha1').update(read(f).replace(/\r/g, '')).digest('hex').slice(0, 8);
const bump = (text) => text.replace(/(icon-\d+\.png)(\?v=[\w-]*)?/g, (_, f) => `${f}?v=${ver(f)}`)
  .replace(/(<script src=")([\w/.-]+\.js)(\?v=[\w-]*)?/g, (_, a, f) => `${a}${f}?v=${codeVer(f)}`);

function want(files) {
  const m = JSON.parse(files.manifest);
  const index = bump(files.index)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${m.name}</title>`)
    .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, (_, a) => a + m.short_name);
  return { index, manifest: bump(files.manifest) };
}

function problems(files) {
  const w = want(files);
  const out = ['index', 'manifest'].filter((k) => w[k] !== files[k]).map((k) => `${k}: 이름이나 아이콘, 코드 파일 버전이 실제 파일과 다름 — node brand.js 로 맞춤`);
  const abs = [...(files.index + files.manifest).matchAll(/(?:href|src|start_url|scope)"?\s*[:=]\s*"(\/[^"]*)"/g)].map((x) => x[1]);
  if (abs.length) out.push(`절대 경로 ${abs.join(', ')} — 저장소 이름이 바뀌면 깨짐, 상대 경로로`);
  const bad = [...new Set([...files.index.matchAll(/(?<!&)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgb|hsl)a?\([^)]*\)/gi)].map((x) => x[0]))].filter((c) => !COLORS.includes(c.toUpperCase()));
  if (bad.length) out.push(`UI 기준에 없는 색 ${bad.join(', ')} — 볼트 20_개인_AI앱/코스/UI_기준.md 의 색으로, 기준을 바꿀 때만 COLORS 도 같이`);
  return out;
}

function gitGrep(dir, extra = []) {
  try {
    return execFileSync('git', ['-c', 'core.quotepath=false', 'grep', '--untracked', '-lIi', '-E', OLD_NAMES.join('|'), '--', '.', ...extra], { cwd: dir, encoding: 'utf8' })
      .split('\n').filter(Boolean).map((f) => path.join(dir, f));
  } catch (e) {
    if (e.status === 1) return [];
    throw e;
  }
}

function oldNames() {
  const vault = path.dirname(root);
  const hits = gitGrep(root, [':!brand.js']);
  if (fs.existsSync(path.join(vault, '.git'))) hits.push(...gitGrep(vault));
  const projects = path.join(os.homedir(), '.claude', 'projects');
  const re = new RegExp(OLD_NAMES.join('|'), 'i');
  for (const d of fs.existsSync(projects) ? fs.readdirSync(projects) : []) {
    const mem = path.join(projects, d, 'memory');
    for (const f of fs.existsSync(mem) ? fs.readdirSync(mem) : []) {
      const p = path.join(mem, f);
      if (f.endsWith('.md') && re.test(fs.readFileSync(p, 'utf8'))) hits.push(p);
    }
  }
  return hits;
}

function siteBase() {
  const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).trim();
  const m = remote.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/);
  if (!m) throw new Error(`RULE origin 이 GitHub 주소가 아님: ${remote}`);
  return `https://${m[1].toLowerCase()}.github.io/${m[2]}/`;
}

async function live(tries = 18) {
  const base = siteBase(), w = want(local());
  const get = async (f) => {
    const r = await fetch(`${base}${f}${f.includes('?') ? '&' : '?'}t=${Date.now()}`);
    if (!r.ok) throw new Error(`TECH ${base}${f} ${r.status}`);
    return r.text();
  };
  for (let i = 1; ; i++) {
    const site = { index: await get('index.html'), manifest: await get('manifest.json') };
    const diff = ['index', 'manifest'].filter((k) => site[k].replace(/\r/g, '') !== w[k].replace(/\r/g, ''));
    if (!diff.length) break;
    if (i >= tries) throw new Error(`TECH ${base} 배포본이 로컬과 다름(${diff.join(', ')}) — push 했는지, Pages 빌드가 끝났는지 확인`);
    await new Promise((r) => setTimeout(r, 10000));
  }
  const icons = [...new Set(JSON.parse(w.manifest).icons.map((i) => i.src))];
  for (const src of icons) await get(src);
  return `${base} 배포 확인: 이름 ${JSON.parse(w.manifest).short_name}, 아이콘 ${icons.join(', ')}`;
}

module.exports = { OLD_NAMES, want, problems, oldNames, live };

if (require.main === module) {
  const arg = process.argv[2];
  (async () => {
    if (arg === '--check') {
      const p = problems(local());
      if (p.length) throw new Error('RULE ' + p.join(' / '));
      console.log('이름, 아이콘 버전, 경로 맞음');
    } else if (arg === '--old') {
      const hits = oldNames();
      if (hits.length) throw new Error(`RULE 옛 이름(${OLD_NAMES.join(', ')}) ${hits.length}곳:\n${hits.join('\n')}`);
      console.log(`옛 이름 0건(앱 저장소, 볼트, 메모리)`);
    } else if (arg === '--live') {
      console.log(await live());
    } else if (!arg) {
      const before = local(), after = want(before);
      fs.writeFileSync(path.join(root, 'index.html'), after.index);
      fs.writeFileSync(path.join(root, 'manifest.json'), after.manifest);
      const changed = ['index', 'manifest'].filter((k) => before[k] !== after[k]);
      console.log(changed.length ? `맞춤: ${changed.join(', ')}` : '바꿀 것 없음');
    } else {
      throw new Error(`RULE 모르는 옵션 ${arg} — 없음(맞추기), --check, --old, --live`);
    }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
