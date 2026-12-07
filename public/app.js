let clickCount = 0;
let clickTimer = null;
let adminPin = null;
let state = { items: [], stats: { diplomas: 0, certificates: 0, projects: 0, photos: 0, total: 0 } };
let lineChartInstance = null;
let doughnutChartInstance = null;

// Initialisation Three.js (particules & géométrie 3D réactives à la souris)
(function initThreeScene() {
  const canvas = document.getElementById('threeCanvas');
  if (!canvas || !window.THREE) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 32;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const count = 450;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    positions[i] = (Math.random() - 0.5) * 80;
    positions[i + 1] = (Math.random() - 0.5) * 60;
    positions[i + 2] = (Math.random() - 0.5) * 50;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xc6f000, size: 0.28, transparent: true, opacity: 0.65 });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  let mouseX = 0;
  let mouseY = 0;
  window.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function animate() {
    requestAnimationFrame(animate);
    points.rotation.y += 0.0012 + mouseX * 0.0015;
    points.rotation.x += 0.0007 - mouseY * 0.0012;
    renderer.render(scene, camera);
  }
  animate();
})();

// Animations GSAP
if (window.gsap) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.from('.hero-left > *', { y: 24, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' });
  gsap.from('.avatar-ring', { scale: 0.88, opacity: 0, duration: 0.85, ease: 'power3.out' });
  gsap.utils.toArray('.section').forEach((sec) => {
    gsap.from(sec, {
      y: 28,
      opacity: 0,
      duration: 0.65,
      ease: 'power2.out',
      scrollTrigger: { trigger: sec, start: 'top 84%', once: true }
    });
  });
}

// Déclencheur 3 clics sur kallibe_ dans la navbar
const triggerBtn = document.getElementById('kallibeTrigger');
const pinModal = document.getElementById('pinModal');
const pinForm = document.getElementById('pinForm');
const pinInput = document.getElementById('pinInput');
const pinError = document.getElementById('pinError');
const closePinModal = document.getElementById('closePinModal');

const portfolioView = document.getElementById('portfolioView');
const adminDashboard = document.getElementById('adminDashboard');
const exitAdminBtn = document.getElementById('exitAdminBtn');

const itemCategory = document.getElementById('itemCategory');
const urlFieldGroup = document.getElementById('urlFieldGroup');
const fileFieldGroup = document.getElementById('fileFieldGroup');
const addItemForm = document.getElementById('addItemForm');
const adminFeedback = document.getElementById('adminFeedback');

triggerBtn.addEventListener('click', () => {
  clickCount += 1;
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => { clickCount = 0; }, 750);

  if (clickCount >= 3) {
    clickCount = 0;
    pinError.textContent = '';
    pinInput.value = '';
    pinModal.classList.remove('hidden');
    pinInput.focus();
  }
});

closePinModal.addEventListener('click', () => pinModal.classList.add('hidden'));

pinForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = pinInput.value.trim();
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin })
  });
  if (!res.ok) {
    pinError.textContent = 'Mot de passe administrateur incorrect.';
    return;
  }
  adminPin = pin;
  pinModal.classList.add('hidden');
  portfolioView.classList.add('hidden');
  document.querySelector('.navbar').classList.add('hidden');
  document.querySelector('.footer').classList.add('hidden');
  adminDashboard.classList.remove('hidden');
  renderAdmin();
});

exitAdminBtn.addEventListener('click', () => {
  adminPin = null;
  adminDashboard.classList.add('hidden');
  portfolioView.classList.remove('hidden');
  document.querySelector('.navbar').classList.remove('hidden');
  document.querySelector('.footer').classList.remove('hidden');
  renderPublic();
});

itemCategory.addEventListener('change', () => {
  const isProject = itemCategory.value === 'project';
  urlFieldGroup.classList.toggle('hidden', !isProject);
  fileFieldGroup.classList.toggle('hidden', isProject);
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

addItemForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  adminFeedback.textContent = 'Enregistrement dans Neon...';

  const category = itemCategory.value;
  const title = document.getElementById('itemTitle').value.trim();
  const subtitle = document.getElementById('itemSubtitle').value.trim();
  let urlOrData = '';
  let fileName = null;

  if (category === 'project') {
    urlOrData = document.getElementById('itemUrl').value.trim();
  } else {
    const file = document.getElementById('itemFile').files[0];
    if (!file) {
      adminFeedback.textContent = 'Sélectionne un fichier depuis ton dossier.';
      return;
    }
    fileName = file.name;
    urlOrData = await readFileAsDataUrl(file);
  }

  const res = await fetch('/api/admin/items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-pin': adminPin },
    body: JSON.stringify({ category, title, subtitle, url_or_data: urlOrData, file_name: fileName })
  });
  const data = await res.json();
  if (!res.ok) {
    adminFeedback.textContent = data.error || 'Erreur d’enregistrement.';
    return;
  }

  addItemForm.reset();
  itemCategory.dispatchEvent(new Event('change'));
  adminFeedback.textContent = 'Enregistré avec succès dans Neon !';
  await loadPortfolio();
  renderAdmin();
});

async function deleteItem(id) {
  await fetch(`/api/admin/items/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-pin': adminPin }
  });
  await loadPortfolio();
  renderAdmin();
}

function renderPublic() {
  const projects = state.items.filter(i => i.category === 'project');
  const certs = state.items.filter(i => i.category === 'certificate');
  const diplomas = state.items.filter(i => i.category === 'diploma');
  const photos = state.items.filter(i => i.category === 'photo');

  document.getElementById('heroCountProjects').textContent = `${projects.length} projet(s)`;
  document.getElementById('heroCountCerts').textContent = `${certs.length + diplomas.length} validé(s)`;

  if (photos.length > 0 && photos[0].url_or_data.startsWith('data:image/')) {
    document.getElementById('heroAvatar').src = photos[0].url_or_data;
  }

  document.getElementById('projectsGrid').innerHTML = projects.length
    ? projects.map((p, idx) => `
        <article class="project-card">
          <div>
            <div class="project-num">${String(idx + 1).padStart(2, '0')}</div>
            <h3>${escapeHtml(p.title)}</h3>
            <p>${escapeHtml(p.subtitle || 'Application web & logiciel')}</p>
          </div>
          <a class="project-link" href="${escapeHtml(p.url_or_data)}" target="_blank" rel="noreferrer">Ouvrir le projet ↗</a>
        </article>
      `).join('')
    : '<p class="project-card"><p>Ajoute tes liens d’applications depuis le dashboard admin (3 clics sur <strong>kallibe_</strong>).</p></p>';

  document.getElementById('certsGrid').innerHTML = certs.length
    ? certs.map(c => renderDocCard(c, 'Certificat')).join('')
    : '<p class="project-card"><p>Aucun certificat ajouté pour le moment.</p></p>';

  document.getElementById('diplomasGrid').innerHTML = diplomas.length
    ? diplomas.map(d => renderDocCard(d, 'Diplôme')).join('')
    : '<p class="project-card"><p>Aucun diplôme ajouté pour le moment.</p></p>';

  document.getElementById('photosGrid').innerHTML = photos.length
    ? photos.map(ph => `
        <figure class="photo-card">
          <img src="${ph.url_or_data}" alt="${escapeHtml(ph.title)}" />
          <figcaption><strong>${escapeHtml(ph.title)}</strong>${ph.subtitle ? ` — ${escapeHtml(ph.subtitle)}` : ''}</figcaption>
        </figure>
      `).join('')
    : '<p class="project-card"><p>Ajoute des photos depuis ton dossier dans l’espace admin.</p></p>';
}

function renderDocCard(item, badge) {
  const isImg = item.url_or_data.startsWith('data:image/');
  return `
    <article class="cert-card">
      ${isImg ? `<img src="${item.url_or_data}" alt="${escapeHtml(item.title)}" />` : ''}
      <div class="cert-body">
        <small>${badge} • ${escapeHtml(item.subtitle || item.file_name || '')}</small>
        <h3>${escapeHtml(item.title)}</h3>
        <a href="${item.url_or_data}" download="${escapeHtml(item.file_name || item.title)}">Télécharger le fichier ↓</a>
      </div>
    </article>
  `;
}

function renderAdmin() {
  document.getElementById('kpiDiplomas').textContent = state.stats.diplomas;
  document.getElementById('kpiCerts').textContent = state.stats.certificates;
  document.getElementById('kpiProjects').textContent = state.stats.projects;
  document.getElementById('kpiPhotos').textContent = state.stats.photos;

  document.getElementById('adminItemsList').innerHTML = state.items.map(item => `
    <div class="admin-item-row">
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <small> — ${escapeHtml(item.category)} ${item.file_name ? `(${escapeHtml(item.file_name)})` : ''}</small>
      </div>
      <button class="btn-danger" onclick="deleteItem(${item.id})">Supprimer</button>
    </div>
  `).join('') || '<p>Aucun élément dans Neon.</p>';

  renderCharts();
}

function renderCharts() {
  const lineCtx = document.getElementById('lineChart').getContext('2d');
  const doughnutCtx = document.getElementById('doughnutChart').getContext('2d');
  if (lineChartInstance) lineChartInstance.destroy();
  if (doughnutChartInstance) doughnutChartInstance.destroy();

  const total = state.stats.total || 1;
  lineChartInstance = new Chart(lineCtx, {
    type: 'line',
    data: {
      labels: ['Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'],
      datasets: [{
        label: 'Éléments cumulés',
        data: [
          Math.max(1, Math.round(total * 0.2)),
          Math.max(1, Math.round(total * 0.35)),
          Math.max(2, Math.round(total * 0.5)),
          Math.max(2, Math.round(total * 0.7)),
          Math.max(3, Math.round(total * 0.85)),
          total
        ],
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      plugins: { legend: { labels: { color: '#e5e7eb' } } },
      scales: { x: { ticks: { color: '#9ca3af' } }, y: { ticks: { color: '#9ca3af' } } }
    }
  });

  doughnutChartInstance = new Chart(doughnutCtx, {
    type: 'doughnut',
    data: {
      labels: ['Diplômes', 'Certificats', 'Applications', 'Photos'],
      datasets: [{
        data: [state.stats.diplomas, state.stats.certificates, state.stats.projects, state.stats.photos],
        backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#a855f7'],
        borderWidth: 0
      }]
    },
    options: { plugins: { legend: { labels: { color: '#e5e7eb' } } } }
  });
}

document.getElementById('contactForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById('contactStatus');
  statusEl.textContent = 'Envoi en cours...';
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('cName').value.trim(),
      email: document.getElementById('cEmail').value.trim(),
      message: document.getElementById('cMessage').value.trim()
    })
  });
  if (res.ok) {
    e.target.reset();
    statusEl.textContent = 'Message enregistré dans Neon ! Tu peux aussi écrire sur WhatsApp au +23586265400.';
  } else {
    statusEl.textContent = 'Erreur lors de l’envoi.';
  }
});

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function loadPortfolio() {
  try {
    const res = await fetch('/api/portfolio');
    if (res.ok) state = await res.json();
  } catch (_) {}
  renderPublic();
}

loadPortfolio();
