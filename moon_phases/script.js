/* ============================================================
   月球观测台 — 真实月相运行模型
   天文算法: Jean Meeus《Astronomical Algorithms》低精度级数(误差 < 0.3°)
   渲染: three.js (地球视角 / 太空视角)
   ============================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   1. 天文引擎
   ============================================================ */
const RAD = Math.PI / 180;
const SYNODIC = 29.530588;              // 平均朔望月(天)
const MEAN_DIST = 384400;               // 平均地月距离 km
const MOON_RADIUS_KM = 1737.4;

const norm360 = d => ((d % 360) + 360) % 360;
const sind = d => Math.sin(d * RAD);
const cosd = d => Math.cos(d * RAD);

const toJulian = ms => ms / 86400000 + 2440587.5;

/** 太阳几何黄经(度) */
function sunLongitude(T) {
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sind(M)
        + (0.019993 - 0.000101 * T) * sind(2 * M)
        + 0.000289 * sind(3 * M);
    return norm360(L0 + C);
}

/** 月球黄经/黄纬(度)与地月距离(km) — 主项级数 */
function moonPosition(T) {
    const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
    const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
    const M = 357.5291092 + 35999.0502909 * T;
    const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
    const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T;

    const lon = Lp
        + 6.288774 * sind(Mp) + 1.274027 * sind(2 * D - Mp) + 0.658314 * sind(2 * D)
        + 0.213618 * sind(2 * Mp) - 0.185116 * sind(M) - 0.114332 * sind(2 * F)
        + 0.058793 * sind(2 * D - 2 * Mp) + 0.057066 * sind(2 * D - M - Mp)
        + 0.053322 * sind(2 * D + Mp) + 0.045758 * sind(2 * D - M)
        - 0.040923 * sind(M - Mp) - 0.034720 * sind(D) - 0.030383 * sind(M + Mp);

    const lat = 5.128122 * sind(F) + 0.280602 * sind(Mp + F)
        + 0.277693 * sind(Mp - F) + 0.173237 * sind(2 * D - F);

    const dist = 385000.56
        - 20905.355 * cosd(Mp) - 3699.111 * cosd(2 * D - Mp)
        - 2955.968 * cosd(2 * D) - 569.925 * cosd(2 * Mp);

    return { lon: norm360(lon), lat, dist };
}

/** 黄道坐标 → 赤道坐标(弧度) */
function eclToEqu(lonDeg, latDeg, T) {
    const eps = (23.439291 - 0.0130042 * T) * RAD;
    const lon = lonDeg * RAD, lat = latDeg * RAD;
    const ra = Math.atan2(Math.sin(lon) * Math.cos(eps) - Math.tan(lat) * Math.sin(eps), Math.cos(lon));
    const dec = Math.asin(Math.sin(lat) * Math.cos(eps) + Math.cos(lat) * Math.sin(eps) * Math.sin(lon));
    return { ra, dec };
}

/** 某时刻的完整月相状态 */
function moonState(ms) {
    const T = (toJulian(ms) - 2451545.0) / 36525;
    const sunLon = sunLongitude(T);
    const moon = moonPosition(T);

    // 地心角距(日月张角) ψ
    const cosPsi = cosd(moon.lat) * cosd(moon.lon - sunLon);
    const psi = Math.acos(Math.min(1, Math.max(-1, cosPsi))) / RAD;
    const phaseAngle = 180 - psi;                       // 相位角 i:0=满月, 180=新月
    const illum = (1 + cosd(phaseAngle)) / 2;           // 照亮比例
    const elong = norm360(moon.lon - sunLon);           // 距角 0..360(0 新月,180 满月)
    const waxing = elong < 180;

    // 亮缘位置角 χ(自天球北向东量)
    const s = eclToEqu(sunLon, 0, T);
    const m = eclToEqu(moon.lon, moon.lat, T);
    const dRa = s.ra - m.ra;
    const chi = Math.atan2(
        Math.cos(s.dec) * Math.sin(dRa),
        Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(dRa)
    );

    // 视直径(角分)
    const appDia = 2 * Math.asin(MOON_RADIUS_KM / moon.dist) / RAD * 60;

    return { sunLon, moonLon: moon.lon, moonLat: moon.lat, dist: moon.dist, phaseAngle, illum, elong, waxing, chi, appDia };
}

const elongAt = ms => moonState(ms).elong;

/** 求 from 之后(dir=+1)或之前(dir=-1)距角首次到达 targetDeg 的时刻 */
function findPhaseTime(fromMs, targetDeg, dir = 1) {
    const signedDiff = ms => (((elongAt(ms) - targetDeg) % 360) + 540) % 360 - 180;
    const step = dir * 0.2 * 86400000;                  // 0.2 天步进
    let t0 = fromMs, d0 = signedDiff(t0);
    for (let i = 0; i < 160; i++) {
        const t1 = t0 + step, d1 = signedDiff(t1);
        const crossed = dir > 0 ? (d0 < 0 && d1 >= 0) : (d0 > 0 && d1 <= 0);
        if (crossed && Math.abs(d0) < 90 && Math.abs(d1) < 90) {
            let lo = Math.min(t0, t1), hi = Math.max(t0, t1);
            for (let k = 0; k < 40; k++) {
                const mid = (lo + hi) / 2;
                (signedDiff(mid) < 0) ? lo = mid : hi = mid;
            }
            return (lo + hi) / 2;
        }
        t0 = t1; d0 = d1;
    }
    return fromMs + dir * targetDeg / 360 * SYNODIC * 86400000; // 兜底
}

/* ============================================================
   2. 场景
   ============================================================ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');
const MOON_TEX_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/textures/planets/moon_1024.jpg';
const EARTH_TEX_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/textures/planets/earth_atmos_2048.jpg';

/** 纹理加载失败时的程序化月面(灰底 + 噪点 + 环形山) */
function proceduralMoonTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#8f8f92'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 26000; i++) {
        const v = 110 + Math.random() * 70 | 0;
        g.fillStyle = `rgba(${v},${v},${v + 4},0.25)`;
        g.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
    }
    for (let i = 0; i < 90; i++) {                       // 环形山
        const x = Math.random() * 1024, y = Math.random() * 512, r = 3 + Math.random() * 22;
        const grad = g.createRadialGradient(x, y, r * 0.3, x, y, r);
        grad.addColorStop(0, 'rgba(70,70,74,0.55)');
        grad.addColorStop(0.75, 'rgba(120,120,124,0.15)');
        grad.addColorStop(1, 'rgba(190,190,195,0.5)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 7; i++) {                        // 月海
        const x = Math.random() * 1024, y = 120 + Math.random() * 270, r = 40 + Math.random() * 80;
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, 'rgba(78,78,86,0.5)');
        grad.addColorStop(1, 'rgba(78,78,86,0)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function loadTex(url, fallback) {
    return new Promise(resolve => {
        texLoader.load(url,
            t => { t.colorSpace = THREE.SRGBColorSpace; resolve(t); },
            undefined,
            () => resolve(fallback ? fallback() : null));
    });
}

function makeStars(scene, radius, count) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        pos[i * 3] = radius * s * Math.cos(th);
        pos[i * 3 + 1] = radius * u;
        pos[i * 3 + 2] = radius * s * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xdce3f2, size: radius / 260, sizeAttenuation: true, transparent: true, opacity: 0.85 });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    return pts;
}

function textSprite(text, color = '#DCE3F2') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.font = '44px "ZCOOL QingKe HuangYou","Noto Sans SC",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 8;
    g.fillStyle = color;
    g.fillText(text, 128, 48);
    const t = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    sp.scale.set(2.6, 0.975, 1);
    return sp;
}

function glowSprite(inner, outer, size) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(size, size, 1);
    return sp;
}

/* ---------- 地球视角 ---------- */
const earthScene = new THREE.Scene();
const earthCam = new THREE.PerspectiveCamera(45, 1, 0.1, 1200);
earthCam.position.set(0, 0, 5.8);
makeStars(earthScene, 500, 2200);

const moonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2, 128, 128), moonMat);
moonMesh.rotation.y = -Math.PI / 2;                     // 正面朝向镜头
earthScene.add(moonMesh);

const sunLight = new THREE.DirectionalLight(0xfff6e8, 3.0);
earthScene.add(sunLight);
earthScene.add(new THREE.AmbientLight(0x334066, 0.55)); // 地照(地球反射给月亮的微光)

/* ---------- 太空视角 ---------- */
const spaceScene = new THREE.Scene();
const spaceCam = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
spaceCam.position.set(-6, 15, 23);                      // 从侧后上方看,太阳在画面右侧
makeStars(spaceScene, 420, 2200);

const SUN_DIR = new THREE.Vector3(1, 0, 0);             // 太空视角中太阳固定在 +x
const ORBIT_R = 6.8;

const earthMat = new THREE.MeshStandardMaterial({ color: 0x5b7fbf, roughness: 0.85 });
const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1.35, 96, 96), earthMat);
const earthTilt = new THREE.Group();
earthTilt.rotation.z = -23.4 * RAD;
earthTilt.add(earthMesh);
spaceScene.add(earthTilt);

const moonMat2 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
const moonMesh2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 64), moonMat2);
const orbitPlane = new THREE.Group();
orbitPlane.rotation.x = 5.14 * RAD;                     // 白道对黄道的倾角
orbitPlane.add(moonMesh2);
spaceScene.add(orbitPlane);

// 轨道线
{
    const pts = [];
    for (let i = 0; i <= 128; i++) {
        const a = i / 128 * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * ORBIT_R, 0, Math.sin(a) * ORBIT_R));
    }
    const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x8c96b0, transparent: true, opacity: 0.35 })
    );
    orbitPlane.add(line);
}

// ---------- 太阳:本体 + 光晕 + 标签 ----------
const SUN_X = 26;                                       // 太阳在画面里的位置(真实距离远得多,这里示意)
const sunLight2 = new THREE.DirectionalLight(0xfff6e8, 3.2);
sunLight2.position.copy(SUN_DIR).multiplyScalar(60);
spaceScene.add(sunLight2);
spaceScene.add(new THREE.AmbientLight(0x28304a, 0.6));

const sunBody = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 48, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff3d0 })
);
sunBody.position.set(SUN_X, 0, 0);
spaceScene.add(sunBody);
const sunSprite = glowSprite('rgba(255,250,230,0.95)', 'rgba(255,196,90,0.5)', 15);
sunSprite.position.set(SUN_X, 0, 0);
spaceScene.add(sunSprite);
const sunLabel = textSprite('☀ 太阳', '#EFC878');
sunLabel.position.set(SUN_X, 3.6, 0);
sunLabel.scale.set(4.2, 1.6, 1);
spaceScene.add(sunLabel);

// ---------- 阳光光路:平行光线 + 箭头 + 流动光子 ----------
const rayMat = new THREE.LineBasicMaterial({ color: 0xefc878, transparent: true, opacity: 0.3 });
const arrowConeGeo = new THREE.ConeGeometry(0.22, 0.7, 12);
const arrowMat = new THREE.MeshBasicMaterial({ color: 0xefc878, transparent: true, opacity: 0.75 });
for (const z of [-7.6, -3.8, 3.8, 7.6]) {               // 平行光:太阳光到达地月系时近乎平行
    const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(SUN_X - 3, 0, z), new THREE.Vector3(2.2, 0, z)]),
        rayMat
    );
    spaceScene.add(line);
    const cone = new THREE.Mesh(arrowConeGeo, arrowMat);
    cone.position.set(2.2, 0, z);
    cone.rotation.z = Math.PI / 2;                      // 指向 -x(照向地月系)
    spaceScene.add(cone);
}
const rayLabel = textSprite('阳 光', '#EFC878');
rayLabel.position.set(13, 1.4, -7.6);
rayLabel.scale.set(3.2, 1.2, 1);
spaceScene.add(rayLabel);

// 光子:太阳 → 月球 → 反射向地球(我们看到的月光),太阳 → 地球(白天)
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const photons = [];
if (!REDUCED_MOTION) {
    const mk = () => {
        const s = glowSprite('rgba(255,255,255,1)', 'rgba(255,214,120,0.9)', 0.9);
        spaceScene.add(s);
        return s;
    };
    for (let i = 0; i < 4; i++) photons.push({ sp: mk(), off: i / 4, kind: 'moon' });
    for (let i = 0; i < 2; i++) photons.push({ sp: mk(), off: i / 2, kind: 'earth' });
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
function updatePhotons(nowSec, moonWp) {
    for (const p of photons) {
        const t = (nowSec * 0.22 + p.off) % 1;
        if (p.kind === 'earth') {
            // 直射地球:太阳 → 地球表面
            _v1.set(SUN_X - 3, 0, 0.9);
            _v2.set(1.5, 0, 0.5);
            p.sp.position.lerpVectors(_v1, _v2, t);
        } else if (t < 0.62) {
            // 第一程:太阳来的平行光 → 月球
            _v1.set(SUN_X - 3, moonWp.y, moonWp.z);
            p.sp.position.lerpVectors(_v1, moonWp, t / 0.62);
        } else {
            // 第二程:月球反射 → 地球(这就是我们看到的月光)
            _v2.copy(moonWp).multiplyScalar(1.55 / Math.max(1e-6, moonWp.length())); // 地球表面
            p.sp.position.lerpVectors(moonWp, _v2, (t - 0.62) / 0.38);
        }
    }
}

const earthLabel = textSprite('地球');
earthLabel.position.set(0, 2.5, 0);
spaceScene.add(earthLabel);
const moonLabel = textSprite('月球');
spaceScene.add(moonLabel);

// 地月视线(虚线)
const sightGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(ORBIT_R, 0, 0)]);
const sightLine = new THREE.Line(sightGeo, new THREE.LineDashedMaterial({ color: 0xefc878, dashSize: 0.35, gapSize: 0.22, transparent: true, opacity: 0.6 }));
spaceScene.add(sightLine);

const controls = new OrbitControls(spaceCam, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 4;
controls.maxDistance = 70;
controls.target.set(6, 0, 0);                           // 视线中心放在地球与太阳之间,两者都看得见
controls.enabled = false;

/* ---------- 纹理装载 ---------- */
const loadingEl = document.getElementById('canvasLoading');
Promise.all([
    loadTex(MOON_TEX_URL, proceduralMoonTexture),
    loadTex(EARTH_TEX_URL, null)
]).then(([moonTex, earthTex]) => {
    moonMat.map = moonTex;
    moonMat.bumpMap = moonTex;
    moonMat.bumpScale = 0.035;
    moonMat.color.set(0xffffff);
    moonMat.needsUpdate = true;
    moonMat2.map = moonTex;
    moonMat2.bumpMap = moonTex;
    moonMat2.bumpScale = 0.02;
    moonMat2.needsUpdate = true;
    if (earthTex) { earthMat.map = earthTex; earthMat.color.set(0xffffff); earthMat.needsUpdate = true; }
    loadingEl.classList.add('done');
});
setTimeout(() => loadingEl.classList.add('done'), 8000);

/* ============================================================
   3. 时间引擎与状态
   ============================================================ */
const state = {
    simTime: Date.now(),        // 模拟时刻(ms)
    speed: 1,                   // 模拟秒 / 真实秒
    view: 'earth',              // earth | space
    lastNew: 0,                 // 本次朔望月起点
    nextNew: 0,
    dragging: false
};

function refreshLunation() {
    if (state.simTime > state.lastNew && state.simTime < state.nextNew) return;
    state.lastNew = findPhaseTime(state.simTime, 0, -1);
    state.nextNew = findPhaseTime(state.lastNew + 86400000, 0, +1);
}

/* ============================================================
   4. UI
   ============================================================ */
const $ = id => document.getElementById(id);
const PHASES = [
    { deg: 0, name: '新月', emoji: '🌑', days: '初一', desc: '月亮站在太阳和地球中间,亮面完全背对我们' },
    { deg: 45, name: '娥眉月', emoji: '🌒', days: '初三 ~ 初六', desc: '傍晚西边天空一弯细细的金钩' },
    { deg: 90, name: '上弦月', emoji: '🌓', days: '初七、初八', desc: '右半边亮,黄昏时挂在头顶' },
    { deg: 135, name: '盈凸月', emoji: '🌔', days: '十一 ~ 十三', desc: '一天比一天胖,快要变圆啦' },
    { deg: 180, name: '满月', emoji: '🌕', days: '十五、十六', desc: '亮面正对地球,整夜可见的大圆盘' },
    { deg: 225, name: '亏凸月', emoji: '🌖', days: '十八 ~ 二十', desc: '慢慢消瘦,升起的时间越来越晚' },
    { deg: 270, name: '下弦月', emoji: '🌗', days: '廿二、廿三', desc: '左半边亮,后半夜才升起来' },
    { deg: 315, name: '残月', emoji: '🌘', days: '廿五 ~ 廿八', desc: '黎明前东方最后一弯月牙' }
];

function phaseOf(elong) {
    const idx = Math.round(elong / 45) % 8;
    return PHASES[idx];
}

function lunarDayName(age) {
    const d = Math.min(30, Math.floor(age) + 1);
    const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    if (d <= 10) return '初' + digits[d];
    if (d < 20) return '十' + digits[d - 10];
    if (d === 20) return '二十';
    if (d < 30) return '廿' + digits[d - 20];
    return '三十';
}

/** 数值生成月相 SVG(k=照亮比, waxing=盈) */
function svgMoon(k, waxing, size) {
    const r = size / 2 - 1, c = size / 2, n = 40;
    const lit = waxing ? 1 : -1;                        // 盈月右亮,亏月左亮
    let pts = [];
    for (let i = 0; i <= n; i++) {                      // 亮缘(外圈)
        const a = -Math.PI / 2 + (i / n) * Math.PI;
        pts.push([c + lit * r * Math.cos(a), c + r * Math.sin(a)]);
    }
    const term = 2 * k - 1;
    for (let i = n; i >= 0; i--) {                      // 明暗界线
        const a = -Math.PI / 2 + (i / n) * Math.PI;
        pts.push([c + lit * term * r * Math.cos(a), c + r * Math.sin(a)]);
    }
    const path = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';
    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
        <circle cx="${c}" cy="${c}" r="${r}" fill="#1B2237" stroke="#39435F" stroke-width="1"/>
        <path d="${path}" fill="#E8E4D8"/>
    </svg>`;
}

/* 月相卡片 */
function buildPhaseCards() {
    const wrap = $('phaseCards');
    wrap.innerHTML = PHASES.map((p, i) => {
        const k = (1 - cosd(p.deg)) / 2;
        return `<button class="phase-card" data-deg="${p.deg}" title="穿越到${p.name}">
            ${svgMoon(k, p.deg <= 180, 72)}
            <span class="p-name">${p.emoji} ${p.name}</span>
            <span class="p-day">农历${p.days}</span>
        </button>`;
    }).join('');
    wrap.querySelectorAll('.phase-card').forEach(btn => {
        btn.addEventListener('click', () => {
            jumpTo(findPhaseTime(state.simTime, +btn.dataset.deg, +1));
        });
    });
}

/* 月历 */
let calCursor = new Date();
function buildCalendar() {
    const y = calCursor.getFullYear(), m = calCursor.getMonth();
    $('calTitle').textContent = `${y} 年 ${m + 1} 月`;
    const first = new Date(y, m, 1);
    const days = new Date(y, m + 1, 0).getDate();
    const today = new Date();

    // 找出本月的四个主相事件日
    const tags = {};
    let t = new Date(y, m, 1).getTime() - 2 * 86400000;
    const end = new Date(y, m + 1, 1).getTime();
    for (const [deg, label] of [[0, '朔'], [90, '上弦'], [180, '望'], [270, '下弦']]) {
        let tt = t;
        for (let i = 0; i < 3; i++) {
            tt = findPhaseTime(tt, deg, +1);
            const d = new Date(tt);
            if (d.getFullYear() === y && d.getMonth() === m) tags[d.getDate()] = label;
            if (tt >= end) break;
            tt += 86400000;
        }
    }

    let html = ['日', '一', '二', '三', '四', '五', '六'].map(d => `<div class="cal-dow">${d}</div>`).join('');
    html += '<div class="cal-day empty"></div>'.repeat(first.getDay());
    for (let d = 1; d <= days; d++) {
        const when = new Date(y, m, d, 20, 0).getTime();   // 当晚 8 点
        const st = moonState(when);
        const isToday = (y === today.getFullYear() && m === today.getMonth() && d === today.getDate());
        html += `<button class="cal-day${isToday ? ' today' : ''}" data-t="${when}" title="${y}-${m + 1}-${d} 晚上的月亮">
            <span class="d-num">${d}</span>
            ${svgMoon(st.illum, st.waxing, 26)}
            ${tags[d] ? `<span class="d-tag">${tags[d]}</span>` : ''}
        </button>`;
    }
    $('calendarGrid').innerHTML = html;
    $('calendarGrid').querySelectorAll('.cal-day[data-t]').forEach(btn => {
        btn.addEventListener('click', () => jumpTo(+btn.dataset.t));
    });
}

function jumpTo(ms) {
    state.simTime = ms;
    refreshLunation();
    updateHud(true);
    document.querySelector('.observatory').scrollIntoView({ behavior: 'smooth' });
}

/* HUD 刷新 */
const fmtDate = ms => {
    const d = new Date(ms);
    const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())} 周${wd}`;
};

let lastHud = 0;
function updateHud(force) {
    const now = performance.now();
    if (!force && now - lastHud < 200) return;
    lastHud = now;

    const st = moonState(state.simTime);
    const age = (state.simTime - state.lastNew) / 86400000;
    const phase = phaseOf(st.elong);

    $('phaseName').textContent = `${phase.emoji} ${phase.name}`;
    $('lunarDate').textContent = `农历(近似) ${lunarDayName(age)} · ${phase.desc}`;
    $('illumPct').textContent = (st.illum * 100).toFixed(1);
    $('moonAge').textContent = age.toFixed(1);
    $('moonDist').textContent = Math.round(st.dist).toLocaleString();
    $('moonDia').textContent = st.appDia.toFixed(1);
    $('waxWane').textContent = st.elong < 2 || st.elong > 358 ? '朔' :
        Math.abs(st.elong - 180) < 2 ? '望' : (st.waxing ? '盈 ↑ 变圆中' : '亏 ↓ 变瘦中');
    $('simDate').textContent = fmtDate(state.simTime);

    if (!state.dragging) {
        const frac = (state.simTime - state.lastNew) / (state.nextNew - state.lastNew);
        $('lunationSlider').value = Math.round(frac * 1000);
    }
    // 高亮当前月相卡片
    const idx = Math.round(st.elong / 45) % 8;
    document.querySelectorAll('.phase-card').forEach((c, i) => c.classList.toggle('current', i === idx));
    return st;
}

/* ============================================================
   5. 渲染循环
   ============================================================ */
function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w * renderer.getPixelRatio() || canvas.height !== h * renderer.getPixelRatio()) {
        renderer.setSize(w, h, false);
        earthCam.aspect = w / h; earthCam.updateProjectionMatrix();
        spaceCam.aspect = w / h; spaceCam.updateProjectionMatrix();
    }
}

let lastFrame = performance.now();
function tick() {
    requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;

    state.simTime += dt * state.speed * 1000;
    refreshLunation();
    const st = updateHud(false) || moonState(state.simTime);

    resize();

    if (state.view === 'earth') {
        // 光照方向:由相位角 i 与亮缘位置角 χ 决定(屏幕上方≈北,左≈东)
        const i = st.phaseAngle * RAD;
        const sd = new THREE.Vector3(
            -Math.sin(st.chi) * Math.sin(i),
            Math.cos(st.chi) * Math.sin(i),
            Math.cos(i)
        );
        sunLight.position.copy(sd).multiplyScalar(20);
        // 视直径随真实地月距离变化
        earthCam.position.z = 5.8 * (st.dist / MEAN_DIST);
        renderer.render(earthScene, earthCam);
    } else {
        // 月球在轨道上的位置:相对太阳方向的距角(从北极上方看逆时针)
        const a = st.elong * RAD;
        moonMesh2.position.set(Math.cos(a) * ORBIT_R, 0, -Math.sin(a) * ORBIT_R);
        moonMesh2.lookAt(0, 0, 0);                       // 潮汐锁定:正面永远朝地球
        moonMesh2.rotateY(Math.PI / 2);
        const wp = new THREE.Vector3();
        moonMesh2.getWorldPosition(wp);
        moonLabel.position.set(wp.x, wp.y + 1.15, wp.z);
        sightLine.geometry.setFromPoints([new THREE.Vector3(0, 0, 0), wp]);
        sightLine.computeLineDistances();
        updatePhotons(now / 1000, wp);
        // 地球自转(按模拟时刻的 UTC 时角)
        const dayFrac = ((state.simTime / 86400000) % 1 + 1) % 1;
        earthMesh.rotation.y = dayFrac * Math.PI * 2;
        controls.update();
        renderer.render(spaceScene, spaceCam);
    }
}

/* ============================================================
   6. 事件绑定
   ============================================================ */
function setView(v) {
    state.view = v;
    $('btnEarthView').classList.toggle('active', v === 'earth');
    $('btnSpaceView').classList.toggle('active', v === 'space');
    $('btnEarthView').setAttribute('aria-selected', v === 'earth');
    $('btnSpaceView').setAttribute('aria-selected', v === 'space');
    $('spaceHint').hidden = v !== 'space';
    controls.enabled = v === 'space';
}
$('btnEarthView').addEventListener('click', () => setView('earth'));
$('btnSpaceView').addEventListener('click', () => setView('space'));

document.querySelectorAll('.chip.speed').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.chip.speed').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.speed = +btn.dataset.speed;
    });
});

document.querySelectorAll('.chip.jump').forEach(btn => {
    btn.addEventListener('click', () => {
        jumpTo(findPhaseTime(state.simTime + 3600000, +btn.dataset.phase, +1));
    });
});

$('btnToday').addEventListener('click', () => {
    state.simTime = Date.now();
    refreshLunation();
    updateHud(true);
});

$('datePick').addEventListener('change', e => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split('-').map(Number);
    jumpTo(new Date(y, m - 1, d, 20, 0).getTime());
});

const slider = $('lunationSlider');
slider.addEventListener('input', () => {
    state.dragging = true;
    const frac = +slider.value / 1000;
    state.simTime = state.lastNew + frac * (state.nextNew - state.lastNew);
    updateHud(true);
});
slider.addEventListener('change', () => { state.dragging = false; });

$('calPrev').addEventListener('click', () => { calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1); buildCalendar(); });
$('calNext').addEventListener('click', () => { calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1); buildCalendar(); });

/* ============================================================
   启动
   ============================================================ */
refreshLunation();
buildPhaseCards();
buildCalendar();
updateHud(true);
resize();
tick();
