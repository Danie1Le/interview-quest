// 3D low-poly office. Classic script (works from file://); three.js comes from the CDN
// through the importmap in index.html. If it can't load, the canvas becomes a message.
// game.js sends {level, sdWeeksDone, categoriesDone, trophies, timerRunning} via 'iq:update'.
(function () {
  const canvas = document.getElementById("office");
  if (!canvas) return;
  const wrap = canvas.parentElement;
  let snap = window.IQ_SNAPSHOT || { level: 1, sdWeeksDone: 0, categoriesDone: 0, trophies: 0, timerRunning: false };
  let apply = null;
  window.addEventListener("iq:update", (e) => { snap = e.detail; if (apply) apply(snap); });

  function fail(why, err) {
    console.warn("[office]", err);
    const msg = document.createElement("div");
    msg.className = "office-fallback";
    msg.textContent = "🏢 3D office unavailable (" + why + "). Your progress still works.";
    canvas.replaceWith(msg);
  }

  Promise.all([import("three"), import("three/addons/controls/OrbitControls.js")]).then(
    ([THREE, m]) => {
      try { apply = build(THREE, m.OrbitControls); apply(snap); } catch (e) { fail("WebGL not available", e); }
    },
    (e) => fail("offline: three.js could not load", e)
  );

  function build(THREE, OrbitControls) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x15121f);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(6.6, 5.4, 6.8);
    const viewDir = camera.position.clone().sub(new THREE.Vector3(0, 1.4, 0)).normalize();
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 1.4, 0);
    Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 5, maxDistance: 30,
      minPolarAngle: 0.45, maxPolarAngle: 1.4, minAzimuthAngle: 0.1, maxAzimuthAngle: Math.PI / 2 - 0.1 });
    controls.update();

    scene.add(new THREE.HemisphereLight(0xffe2bd, 0x2a2238, 1.6));
    const sun = new THREE.DirectionalLight(0xffd29a, 1.4);
    sun.position.set(6, 10, 7);
    scene.add(sun);

    // ---- helpers ----
    const mats = {};
    const mat = (c, glow) => mats[c + "|" + (glow || 0)] || (mats[c + "|" + (glow || 0)] = new THREE.MeshStandardMaterial(
      { color: c, roughness: 0.85, flatShading: true, emissive: glow ? c : 0, emissiveIntensity: glow || 0 }));
    const put = (parent, geo, m, x, y, z) => {
      const mesh = new THREE.Mesh(geo, typeof m === "number" ? mat(m) : m);
      mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    };
    const box = (p, w, h, d, c, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
    const cyl = (p, rt, rb, h, c, x, y, z, seg) => put(p, new THREE.CylinderGeometry(rt, rb, h, seg || 8), c, x, y, z);
    const glow = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, flatShading: true });
    const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; };
    const L = []; // L[n] = group shown from level n
    const lv = (n) => (L[n] = group(scene));
    let seedN = 7;
    const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);

    // 1: room, desk, chair, laptop, character
    let g = lv(1);
    box(g, 8.4, 0.2, 8.4, 0x6b4f3a, 0, -0.1, 0);
    box(g, 8.4, 4.6, 0.2, 0x3b3352, 0, 2.3, -4.2);
    box(g, 0.2, 4.6, 8.4, 0x453b60, -4.2, 2.3, 0);
    box(g, 3.2, 0.12, 1.3, 0xa0703f, 0, 1.0, -3.2);
    for (const [x, z] of [[-1.5, -2.65], [1.5, -2.65], [-1.5, -3.75], [1.5, -3.75]]) box(g, 0.1, 0.95, 0.1, 0x6e4b2a, x, 0.47, z);
    box(g, 0.85, 0.1, 0.8, 0x2d2a3e, 0, 0.62, -1.8);
    box(g, 0.85, 0.9, 0.1, 0x2d2a3e, 0, 1.15, -1.38);
    cyl(g, 0.05, 0.05, 0.6, 0x222222, 0, 0.3, -1.8);
    cyl(g, 0.4, 0.4, 0.05, 0x222222, 0, 0.03, -1.8);
    box(g, 0.8, 0.04, 0.55, 0x9aa0aa, 0, 1.08, -3.05);
    const screenMat = glow(0x4a8cff, 0.5);
    const lap = box(g, 0.8, 0.5, 0.03, screenMat, 0, 1.33, -3.33);
    lap.rotation.x = -0.15;
    // character, facing the desk (-z)
    const me = group(g, 0, 0, 0);
    box(me, 0.6, 0.7, 0.35, 0x4f7cff, 0, 1.02, -1.75);
    const head = box(me, 0.38, 0.38, 0.38, 0xf1c27d, 0, 1.6, -1.8);
    box(head, 0.42, 0.12, 0.42, 0x3b2a20, 0, 0.21, 0.02);
    box(me, 0.5, 0.18, 0.6, 0x2b2b44, 0, 0.75, -2.05);
    box(me, 0.5, 0.6, 0.18, 0x2b2b44, 0, 0.4, -2.35);
    const arms = [-0.38, 0.38].map((x) => {
      const pivot = group(me, x, 1.28, -1.75);
      box(pivot, 0.14, 0.9, 0.14, 0x4f7cff, 0, -0.45, 0);
      pivot.rotation.x = 1.4;
      return pivot;
    });

    // 2: desk lamp
    g = lv(2);
    cyl(g, 0.15, 0.18, 0.05, 0x333333, 1.4, 1.09, -3.45);
    box(g, 0.04, 0.6, 0.04, 0x333333, 1.4, 1.4, -3.45);
    const shade = put(g, new THREE.ConeGeometry(0.2, 0.25, 8, 1, true), 0xffa94d, 1.3, 1.68, -3.35);
    shade.material = shade.material.clone(); shade.material.side = THREE.DoubleSide;
    shade.rotation.x = 0.4;
    put(g, new THREE.SphereGeometry(0.07, 6, 4), glow(0xffe0a0, 2), 1.3, 1.62, -3.33);
    const lampLight = new THREE.PointLight(0xffb36b, 4, 5, 1.5);
    lampLight.position.set(1.2, 1.55, -3.1); g.add(lampLight);

    // 3: coffee mug + steam
    g = lv(3);
    cyl(g, 0.09, 0.08, 0.18, 0xe85d5d, 0.9, 1.15, -2.9);
    box(g, 0.04, 0.1, 0.04, 0xe85d5d, 1.01, 1.15, -2.9);
    const steam = [0, 1, 2].map((i) => {
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
      return box(g, 0.06, 0.06, 0.06, m, 0.9, 1.3 + i * 0.15, -2.9);
    });

    // 4: plant
    g = lv(4);
    cyl(g, 0.35, 0.28, 0.6, 0xc0673a, 3.4, 0.3, -3.4);
    const leaves = group(g, 3.4, 0.6, -3.4);
    [[0, 0.5, 0, 0x3fa34d], [0.15, 0.85, 0.1, 0x52b85e], [-0.1, 1.15, -0.05, 0x6ccf6f]].forEach(([x, y, z, c]) =>
      put(leaves, new THREE.ConeGeometry(0.45 - y * 0.15, 0.7, 6), c, x, y, z));

    // 5: second monitor
    g = lv(5);
    cyl(g, 0.18, 0.2, 0.04, 0x222222, -0.9, 1.08, -3.55);
    box(g, 0.06, 0.4, 0.06, 0x222222, -0.9, 1.28, -3.6);
    box(g, 1.2, 0.72, 0.06, 0x1a1a22, -0.9, 1.75, -3.62);
    box(g, 1.1, 0.62, 0.02, glow(0x58d68d, 0.45), -0.9, 1.75, -3.58);

    // 6: whiteboard, one sticky note per SD week done
    g = lv(6);
    box(g, 2.2, 1.3, 0.06, 0x9a9aa8, 2.1, 2.4, -4.07);
    box(g, 2.05, 1.15, 0.07, 0xf4f4f0, 2.1, 2.4, -4.06);
    const notes = group(g);
    const NOTE_C = [0xffd166, 0xef476f, 0x06d6a0, 0x118ab2, 0xc77dff, 0xff9f1c];

    // 7: bookshelf, one book per completed category in the current phase
    g = lv(7);
    for (const z of [-1.6, 0]) box(g, 0.5, 2.2, 0.06, 0x7a5230, -3.85, 1.1, z);
    for (const y of [0.05, 0.75, 1.45, 2.15]) box(g, 0.5, 0.05, 1.6, 0x7a5230, -3.85, y, -0.8);
    const books = group(g);

    // 8: rug + poster
    g = lv(8);
    box(g, 3.6, 0.02, 2.8, 0x7a3b5c, 0.3, 0.01, -1.3);
    box(g, 3.2, 0.025, 0.25, 0xd9a441, 0.3, 0.01, -1.3);
    box(g, 0.95, 1.25, 0.03, 0x2ec4b6, -2.2, 2.8, -4.09);
    box(g, 0.7, 0.45, 0.03, 0xffbf69, -2.2, 3.0, -4.07);
    box(g, 0.7, 0.2, 0.03, 0x15121f, -2.2, 2.45, -4.07);

    // 9: server rack with blinking LEDs
    g = lv(9);
    box(g, 0.8, 2.0, 0.8, 0x22252e, -3.5, 1.0, -3.5);
    const leds = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) {
      const m = glow([0x3ddc97, 0x4cc9f0, 0xffb347][(r + c) % 3], 1.5);
      leds.push(box(g, 0.08, 0.05, 0.02, m, -3.72 + c * 0.14, 0.4 + r * 0.24, -3.09));
    }

    // 10: window with night skyline
    g = lv(10);
    box(g, 0.06, 1.5, 2.0, 0xd9d2c5, -4.09, 2.2, 1.9);
    box(g, 0.07, 1.35, 1.85, glow(0x0d1633, 0.6), -4.08, 2.2, 1.9);
    put(g, new THREE.SphereGeometry(0.1, 8, 6), glow(0xfff2c0, 1.2), -4.03, 2.65, 2.5);
    for (let i = 0; i < 7; i++) {
      const h = 0.25 + rnd() * 0.6, z = 1.1 + i * 0.25;
      box(g, 0.02, h, 0.2, 0x1a1f3a, -4.04, 1.53 + h / 2, z);
      for (let k = 0; k < 3; k++) if (rnd() > 0.4) box(g, 0.02, 0.04, 0.04, glow(0xffd166, 1.2), -4.02, 1.6 + rnd() * (h - 0.1), z - 0.05 + rnd() * 0.1);
    }

    // 11: bean bag
    g = lv(11);
    put(g, new THREE.SphereGeometry(0.75, 7, 5), 0xff8c42, 2.4, 0.35, 1.6).scale.set(1, 0.55, 1);

    // 12: neon "</>" sign
    g = lv(12);
    const neon = glow(0xff4fd8, 1.6);
    [[-0.55, 0.13, 0.6], [-0.55, -0.13, -0.6], [0, 0, -0.35], [0.55, 0.13, -0.6], [0.55, -0.13, 0.6]].forEach(([x, y, r], i) => {
      const b = box(g, 0.05, i === 2 ? 0.7 : 0.35, 0.04, neon, x, 3.35 + y, -4.06);
      b.rotation.z = r;
    });
    const neonLight = new THREE.PointLight(0xff4fd8, 3, 4, 1.5);
    neonLight.position.set(0, 3.3, -3.6); g.add(neonLight);

    // 13: trophy shelf
    g = lv(13);
    box(g, 2.2, 0.06, 0.35, 0x8a5a33, 2.1, 3.15, -3.95);
    const trophies = group(g);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc94d, metalness: 0.6, roughness: 0.35, flatShading: true, emissive: 0x553300 });

    // 14: cat with a wagging tail
    g = lv(14);
    const cat = group(g, 1.7, 0, -0.1);
    box(cat, 0.5, 0.28, 0.26, 0xe08a3c, 0, 0.2, 0);
    box(cat, 0.24, 0.22, 0.22, 0xe08a3c, 0.32, 0.38, 0);
    for (const z of [-0.07, 0.07]) put(cat, new THREE.ConeGeometry(0.05, 0.1, 4), 0xe08a3c, 0.32, 0.53, z);
    for (const [x, z] of [[-0.18, -0.08], [-0.18, 0.08], [0.18, -0.08], [0.18, 0.08]]) box(cat, 0.07, 0.12, 0.07, 0xe08a3c, x, 0.06, z);
    const tail = group(cat, -0.25, 0.25, 0);
    box(tail, 0.06, 0.4, 0.06, 0xc4702a, 0, 0.18, 0);

    // 15: glowing offer letter (+ confetti on unlock)
    g = lv(15);
    const letter = group(g, 1.0, 2.25, -2.7);
    box(letter, 0.6, 0.4, 0.03, glow(0xfff3c4, 0.9), 0, 0, 0);
    box(letter, 0.12, 0.12, 0.035, glow(0xe63946, 0.8), 0, -0.05, 0.005);
    const letterLight = new THREE.PointLight(0xffd36b, 3, 3, 1.5);
    letter.add(letterLight);

    let confetti = [];
    function burst() {
      if (reduce) return;
      for (let i = 0; i < 120; i++) {
        const b = box(scene, 0.06, 0.02, 0.04, mat(NOTE_C[i % NOTE_C.length], 0.4), 1.0, 2.25, -2.7);
        b.userData.v = new THREE.Vector3((rnd() - 0.5) * 4, 2 + rnd() * 3, (rnd() - 0.3) * 4);
        confetti.push(b);
      }
      setTimeout(() => { confetti.forEach((b) => { scene.remove(b); b.geometry.dispose(); }); confetti = []; }, 3500);
    }

    // ---- counts that change with progress ----
    function refill(parent, n, make) {
      while (parent.children.length) { const c = parent.children[0]; parent.remove(c); if (c.geometry) c.geometry.dispose(); }
      for (let i = 0; i < n; i++) make(i);
    }
    let prevLevel = null, typing = false, counts = "";
    function update(s) {
      L.forEach((grp, n) => { if (grp) grp.visible = s.level >= n; });
      typing = !!s.timerRunning;
      const key = [s.sdWeeksDone, s.categoriesDone, s.trophies].join();
      if (key !== counts) {
        counts = key;
        refill(notes, Math.min(s.sdWeeksDone, 6), (i) =>
          box(notes, 0.45, 0.35, 0.02, NOTE_C[i], 1.45 + (i % 3) * 0.65, 2.65 - Math.floor(i / 3) * 0.5, -4.01).rotation.z = (i % 2 ? 0.05 : -0.05));
        refill(books, Math.min(s.categoriesDone, 18), (i) =>
          box(books, 0.38, 0.5, 0.18, new THREE.Color().setHSL(i / 18, 0.6, 0.55).getHex(), -3.85, [0.08, 0.78, 1.48][Math.floor(i / 6)] + 0.27, -1.45 + (i % 6) * 0.25));
        refill(trophies, Math.min(s.trophies, 9), (i) => {
          const x = 1.2 + i * 0.22;
          box(trophies, 0.12, 0.05, 0.12, 0x5a4a3a, x, 3.205, -3.95);
          put(trophies, new THREE.CylinderGeometry(0.075, 0.035, 0.14, 8), gold, x, 3.3, -3.95);
        });
      }
      if (prevLevel !== null && s.level >= 15 && prevLevel < 15) burst();
      prevLevel = s.level;
    }

    // ---- loop ----
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
      const move = !reduce;
      arms.forEach((a, i) => { a.rotation.x = 1.4 + (typing && move ? Math.sin(t * 18 + i * Math.PI) * 0.12 : 0); });
      screenMat.emissiveIntensity = typing ? 0.9 : 0.4;
      if (move) {
        head.rotation.y = typing ? Math.sin(t * 2) * 0.08 : Math.sin(t * 0.5) * 0.3;
        me.position.y = Math.sin(t * 1.5) * 0.01;
        steam.forEach((p, i) => {
          const k = (t * 0.4 + i / 3) % 1;
          p.position.y = 1.3 + k * 0.5; p.material.opacity = 0.5 * (1 - k); p.rotation.y = k * 3;
        });
        leaves.rotation.z = Math.sin(t * 0.8) * 0.03;
        if (Math.random() < 0.08) { const l = leds[(Math.random() * leds.length) | 0]; l.material.emissiveIntensity = l.material.emissiveIntensity > 0.5 ? 0.1 : 1.5; }
        neon.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.3;
        tail.rotation.x = Math.sin(t * 2.5) * 0.5;
        letter.position.y = 2.25 + Math.sin(t * 1.2) * 0.06; letter.rotation.y = Math.sin(t * 0.6) * 0.4;
      }
      for (const b of confetti) {
        b.userData.v.y -= 9.8 * dt;
        b.position.addScaledVector(b.userData.v, dt);
        b.rotation.x += dt * 8; b.rotation.y += dt * 5;
      }
      controls.update();
      renderer.render(scene, camera);
    });

    function resize() {
      const w = wrap.clientWidth || 1, h = wrap.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // dolly along the current view direction until the room (bounding radius ~5.6) fits both axes
      const half = Math.min(Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), (camera.fov * Math.PI) / 360);
      const dir = camera.position.clone().sub(controls.target);
      if (!dir.lengthSq()) dir.copy(viewDir);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), 5.6 / Math.sin(half));
      controls.update();
    }
    new ResizeObserver(resize).observe(wrap);
    resize();
    return update;
  }
})();
