import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend();
        else if (this.onload) this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (this.onloadend) this.onloadend();
        else if (this.onload) this.onload({ target: this });
      });
    }
  };
}

const OUT_DIR = path.resolve('public/assets/models');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Clean old models from previous prototype
for (const file of fs.readdirSync(OUT_DIR)) {
  if (file.endsWith('.glb')) fs.unlinkSync(path.join(OUT_DIR, file));
}

function exportGLB(root, filename) {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      root,
      (result) => {
        const outPath = path.join(OUT_DIR, filename);
        const buf = Buffer.from(result);
        fs.writeFileSync(outPath, buf);
        console.log(`Generated ${filename} (${(buf.length / 1024).toFixed(2)} KB)`);
        resolve(buf.length);
      },
      (err) => reject(err),
      { binary: true, onlyVisible: true }
    );
  });
}

const darkSteel = new THREE.MeshStandardMaterial({ name: 'DarkSteel', color: 0x262d36, roughness: 0.45, metalness: 0.72 });
const paintedSteel = new THREE.MeshStandardMaterial({ name: 'PaintedSteel', color: 0x3b4754, roughness: 0.5, metalness: 0.5 });
const brassTrim = new THREE.MeshStandardMaterial({ name: 'HazardAmber', color: 0xc27824, roughness: 0.4, metalness: 0.45 });
const glassMat = new THREE.MeshStandardMaterial({ name: 'CapsuleGlass', color: 0x8cc8e8, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.38 });
const glowCyan = new THREE.MeshStandardMaterial({ name: 'GlowCyan', color: 0x102836, emissive: 0x38bdf8, emissiveIntensity: 1.5, roughness: 0.2 });
const glowAmber = new THREE.MeshStandardMaterial({ name: 'GlowAmber', color: 0x331c0a, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.2 });

// 1. Industrial Security Terminal Console
function buildTerminal() {
  const root = new THREE.Group();
  root.name = 'TerminalRoot';

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.65), darkSteel);
  plinth.position.y = 0.475;
  root.add(plinth);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.42), paintedSteel);
  neck.position.set(0, 1.08, -0.05);
  neck.rotation.x = -0.2;
  root.add(neck);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.1), darkSteel);
  bezel.position.set(0, 1.38, 0.04);
  bezel.rotation.x = -0.35;
  root.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.4), glowCyan);
  screen.name = 'TerminalScreen';
  screen.position.set(0, 1.39, 0.095);
  screen.rotation.x = -0.35;
  root.add(screen);

  return root;
}

// 2. Temporal Stasis / Chrono-Capsule Pod (key environmental storytelling prop)
function buildCapsulePod() {
  const root = new THREE.Group();
  root.name = 'CapsulePodRoot';

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.32, 14), darkSteel);
  base.position.y = 0.16;
  root.add(base);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 0.34, 14), darkSteel);
  cap.position.y = 2.25;
  root.add(cap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.8, 14), glassMat);
  glass.position.y = 1.22;
  root.add(glass);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.55, 10), glowCyan);
  core.name = 'CapsuleCore';
  core.position.y = 1.22;
  root.add(core);

  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.12), paintedSteel);
    strut.position.set(Math.cos(angle) * 0.54, 1.22, Math.sin(angle) * 0.54);
    strut.rotation.y = -angle;
    root.add(strut);
  }

  return root;
}

// 3. Heavy Industrial Turbine / Generator Unit
function buildTurbine() {
  const root = new THREE.Group();
  root.name = 'TurbineRoot';

  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 3.8), darkSteel);
  skid.position.y = 0.175;
  root.add(skid);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.8, 16), paintedSteel);
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, 1.35, 0);
  root.add(drum);

  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 3.1, 12), brassTrim);
  rotor.name = 'TurbineRotor';
  rotor.rotation.x = Math.PI / 2;
  rotor.position.set(0, 1.35, 0);
  root.add(rotor);

  const coilA = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 8, 20), glowAmber);
  coilA.name = 'TurbineCoil';
  coilA.position.set(0, 1.35, -0.75);
  root.add(coilA);

  const coilB = coilA.clone();
  coilB.position.z = 0.75;
  root.add(coilB);

  return root;
}

// 4. Industrial Door Frame & Bulkhead
function buildBulkheadFrame() {
  const root = new THREE.Group();
  root.name = 'BulkheadFrameRoot';

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 0.65), darkSteel);
  postL.position.set(-1.55, 1.6, 0);
  root.add(postL);

  const postR = postL.clone();
  postR.position.x = 1.55;
  root.add(postR);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.48, 0.72), paintedSteel);
  lintel.position.set(0, 3.1, 0);
  root.add(lintel);

  const statusBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.76), glowAmber);
  statusBar.name = 'DoorStatusBar';
  statusBar.position.set(0, 3.12, 0);
  root.add(statusBar);

  return root;
}

await exportGLB(buildTerminal(), 'terminal.glb');
await exportGLB(buildCapsulePod(), 'capsule.glb');
await exportGLB(buildTurbine(), 'turbine.glb');
await exportGLB(buildBulkheadFrame(), 'bulkhead.glb');
