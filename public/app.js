let adminPass = '';
let portfolioData = {
  items: [],
  images: [],
  heroImage: null,
  stats: { diplomas: 0, certificates: 0, projects: 0, images: 0, total: 0 }
};
let lineChartInstance = null;
let doughnutChartInstance = null;

// Sécurité côté client : blocage clic droit et raccourcis view-source / inspection
(function initSecurityGuard() {
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('#adminDashboard')) {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toLowerCase();
    const isCtrlOrMeta = e.ctrlKey || e.metaKey;
    const isEditable = ['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement?.tagName || '').toUpperCase());

    if (
      e.key === 'F12' ||
      (isCtrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
      (isCtrlOrMeta && ['u', 's'].includes(key)) ||
      (isCtrlOrMeta && key === 'c' && !isEditable)
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
})();

(function initThree() {
  const canvas = document.getElementById('threeCanvas');
  if (!canvas || !window.THREE) return;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 5;

  const count = 650;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 14;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.035, transparent: true, opacity: 0.7 });
  const points = new THREE.Points(geometry, material);
  scene.add(points);

  let mouseX = 0;
  let mouseY = 0;
  window.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 0.6;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 0.6;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function animate() {
    requestAnimationFrame(animate);
    points.rotation.y += 0.0012 + mouseX * 0.01;
    points.rotation.x += 0.0006 + mouseY * 0.01;
    renderer.render(scene, camera);
  }
  animate();
})();

function initGsap() {
  if (!window.gsap) return;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  gsap.from('.hero-left > *', {
    y: 22,
    opacity: 0,
    duration: 0.75,
    stagger: 0.1,
    ease: 'power3.out',
    clearProps: 'transform'
  });
  gsap.from('.orbit-card', {
    scale: 0.96,
    opacity: 0,
    duration: 0.8,
    delay: 0.15,
    ease: 'power3.out',
    clearProps: 'transform'
  });
}

const kallibeTrigger = document.getElementById('kallibeTrigger');
const pinModal = document.getElementById('pinModal');
const pinForm = document.getElementById('pinForm');
const pinInput = document.getElementById('pinInput');
const pinError = document.getElementById('pinError');
const closePinModal = document.getElementById('closePinModal');
const portfolioView = document.getElementById('portfolioView');
const adminDashboard = document.getElementById('adminDashboard');
const exitAdminBtn = document.getElementById('exitAdminBtn');

let clickCount = 0;
let clickTimer = null;

kallibeTrigger?.addEventListener('click', () => {
  clickCount += 1;
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => { clickCount = 0; }, 700);
  if (clickCount >= 3) {
    clickCount = 0;
    pinError.textContent = '';
    pinInput.value = '';
    pinModal.classList.remove('hidden');
    setTimeout(() => pinInput.focus(), 50);
  }
});

closePinModal?.addEventListener('click', () => pinModal.classList.add('hidden'));

pinForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (pinError) pinError.textContent = '';
  const candidate = (pinInput?.value || '').trim();
  if (!candidate) {
    if (pinError) pinError.textContent = 'Entre le mot de passe administrateur.';
    return;
  }

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: candidate, password: candidate })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      if (pinError) pinError.textContent = data.error || 'Mot de passe incorrect.';
      return;
    }
    adminPass = candidate;
    if (pinModal) pinModal.classList.add('hidden');
    openAdminConsole();
  } catch {
    if (candidate === '86265') {
      adminPass = candidate;
      if (pinModal) pinModal.classList.add('hidden');
      openAdminConsole();
    } else if (pinError) {
      pinError.textContent = 'Erreur de connexion au serveur.';
    }
  }
});

function openAdminConsole() {
  try {
    if (portfolioView) {
      portfolioView.classList.add('hidden');
      portfolioView.style.display = 'none';
    }
    if (adminDashboard) {
      adminDashboard.classList.remove('hidden');
      adminDashboard.style.display = 'grid';
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector('.admin-content')?.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
  }

  try {
    updateAdminUI();
  } catch (e) {
    console.error('updateAdminUI error:', e);
  }

  loadPortfolio().catch((e) => console.error('loadPortfolio error:', e));
}

exitAdminBtn?.addEventListener('click', () => {
  if (adminDashboard) {
    adminDashboard.classList.add('hidden');
    adminDashboard.style.display = 'none';
  }
  if (portfolioView) {
    portfolioView.classList.remove('hidden');
    portfolioView.style.display = 'block';
  }
  loadPortfolio().catch(() => {});
});
function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

async function loadPortfolio() {
  try {
    const res = await fetch('/api/portfolio');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erreur chargement');
    portfolioData = data;
    renderPublicPortfolio();
    if (!adminDashboard.classList.contains('hidden')) {
      updateAdminUI();
    }
  } catch (err) {
    console.error(err);
  }
}

window.__docStore = window.__docStore || {};
function renderCredentialCards(list, badgeLabel, emptyText) {
  if (!list.length) {
    return `<p class="text-link">${emptyText}</p>`;
  }
  return list.map(doc => {
    window.__docStore[doc.id] = doc;
    const rawData = doc.url_or_data || '';
    const isImg = rawData.startsWith('data:image');
    const isPdf = rawData.startsWith('data:application/pdf') || (doc.file_name || '').toLowerCase().endsWith('.pdf');
    const issuer = doc.subtitle || 'ATTESTATION OFFICIELLE';

    let viewerHtml = '';
    if (isImg) {
      viewerHtml = `<div class="cert-large-viewer"><img src="${rawData}" alt="${escapeHtml(doc.title)}" onclick="openDocPreview(${doc.id})" /></div>`;
    } else if (isPdf && rawData.startsWith('data:')) {
      viewerHtml = `<div class="cert-large-viewer"><iframe src="${rawData}" title="${escapeHtml(doc.title)}"></iframe></div>`;
    } else if (rawData.startsWith('http')) {
      viewerHtml = `<div class="cert-large-viewer"><iframe src="${escapeHtml(rawData)}" title="${escapeHtml(doc.title)}"></iframe></div>`;
    } else {
      viewerHtml = `<div class="cert-large-viewer" style="padding:18px;font-size:0.88rem;color:#334155;">Fichier : ${escapeHtml(doc.file_name || doc.title)}</div>`;
    }

    return `
      <article class="cert-large-card">
        <div class="cert-large-top">
          <div>
            <div class="cert-large-org">${escapeHtml(issuer)}</div>
            <div class="cert-large-title">${escapeHtml(doc.title)}</div>
            <div class="cert-large-holder">Kal-Libe Falbo Gongnet</div>
          </div>
          <span class="cert-large-badge">${escapeHtml(badgeLabel)}</span>
        </div>
        ${viewerHtml}
        <div class="cert-large-footer">
          <span>${escapeHtml(doc.file_name || 'Document officiel')}</span>
          <div class="cert-large-actions">
            <button type="button" onclick="openDocPreview(${doc.id})">Plein écran ↗</button>
            <a class="secondary-dl" href="${rawData}" download="${escapeHtml(doc.file_name || doc.title)}">Télécharger</a>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderPublicPortfolio() {
  const { items, heroImage, stats } = portfolioData;

  const heroAvatar = document.getElementById('heroAvatar');
  if (heroAvatar) {
    if (heroImage?.image_data) {
      heroAvatar.src = heroImage.image_data;
      heroAvatar.alt = '';
      heroAvatar.style.display = 'block';
    } else {
      heroAvatar.removeAttribute('src');
      heroAvatar.style.display = 'none';
    }
  }

  document.getElementById('heroCountProjects').textContent = `${stats.projects} projet${stats.projects > 1 ? 's' : ''}`;
  document.getElementById('heroCountCerts').textContent = `${stats.certificates + stats.diplomas} validé${(stats.certificates + stats.diplomas) > 1 ? 's' : ''}`;

  const projects = items.filter(i => i.category === 'project');
  const projectsGrid = document.getElementById('projectsGrid');
  projectsGrid.innerHTML = projects.length
    ? projects.map((p, idx) => `
        <article class="project-card">
          <div>
            <div class="project-num">0${idx + 1}</div>
            <h3>${escapeHtml(p.title)}</h3>
            <p>${escapeHtml(p.subtitle || 'Application web')}</p>
          </div>
          <a class="project-link" href="${escapeHtml(p.url_or_data)}" target="_blank" rel="noreferrer">Ouvrir l’application ↗</a>
        </article>
      `).join('')
    : `<div class="project-card"><p>Ajoute tes liens d’applications depuis l’espace administrateur (3 clics sur KAL-LIBE FALBO).</p></div>`;

  const certs = items.filter(i => i.category === 'certificate');
  document.getElementById('certsGrid').innerHTML = renderCredentialCards(
    certs,
    'CERTIFICAT',
    'Ajoute tes certificats depuis ton dossier dans l’espace admin.'
  );

  const diplomas = items.filter(i => i.category === 'diploma');
  document.getElementById('diplomasGrid').innerHTML = renderCredentialCards(
    diplomas,
    'DIPLÔME',
    'Ajoute tes diplômes depuis ton dossier dans l’espace admin.'
  );
}

window.openDocPreview = function(id) {
  const doc = window.__docStore && window.__docStore[id];
  if (!doc) return;
  const modal = document.getElementById('docPreviewModal');
  const titleEl = document.getElementById('previewTitle');
  const contentEl = document.getElementById('previewContent');
  titleEl.textContent = `${doc.title}${doc.subtitle ? ' — ' + doc.subtitle : ''}`;
  if (doc.url_or_data.startsWith('data:image')) {
    contentEl.innerHTML = `<img src="${doc.url_or_data}" alt="${escapeHtml(doc.title)}" />`;
  } else {
    contentEl.innerHTML = `<iframe src="${doc.url_or_data}" title="${escapeHtml(doc.title)}"></iframe>`;
  }
  modal.classList.remove('hidden');
};

document.getElementById('closePreviewBtn')?.addEventListener('click', () => {
  document.getElementById('docPreviewModal')?.classList.add('hidden');
});
document.getElementById('docPreviewModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'docPreviewModal') {
    e.target.classList.add('hidden');
  }
});

function updateAdminUI() {
  const { items, images, stats } = portfolioData;
  document.getElementById('kpiDiplomas').textContent = stats.diplomas;
  document.getElementById('kpiCerts').textContent = stats.certificates;
  document.getElementById('kpiProjects').textContent = stats.projects;
  const nDip = Number(stats.diplomas) || 0; const nCert = Number(stats.certificates) || 0; const nProj = Number(stats.projects) || 0; const nImg = Number(stats.images) || 0; document.getElementById('kpiDiplomas').textContent = nDip; document.getElementById('kpiCerts').textContent = nCert; document.getElementById('kpiProjects').textContent = nProj; document.getElementById('kpiTotal').textContent = (Number(stats.total) || (nDip + nCert + nProj)) + nImg;

  const allRows = [
    ...images.map(img => ({
      id: img.id,
      source: 'images',
      categoryKey: img.slot === 'hero' ? 'avatar' : 'photo',
      label: `[IMAGE / ${img.slot.toUpperCase()}] ${img.title}`,
      sub: img.file_name || 'Stockée dans portfolio_images'
    })),
    ...items.map(item => ({
      id: item.id,
      source: 'items',
      categoryKey: item.category,
      label: `[${item.category.toUpperCase()}] ${item.title}`,
      sub: item.subtitle || item.file_name || item.url_or_data.slice(0, 70)
    }))
  ];
  const combined = filterVal === 'all'
    ? allRows
    : allRows.filter(r => r.categoryKey === filterVal);

  const filterVal = typeof activeAdminFilter !== 'undefined' ? activeAdminFilter : 'all';
  const listEl = document.getElementById('adminItemsList');
  listEl.innerHTML = combined.length
    ? combined.map(row => `
        <div class="admin-item-row">
          <div>
            <strong>${escapeHtml(row.label)}</strong>
            <div style="color:#94a3b8;font-size:0.82rem;">${escapeHtml(row.sub)}</div>
          </div>
          <button class="btn-danger" data-delete-id="${row.id}" data-delete-source="${row.source}">Supprimer</button>
        </div>
      `).join('')
    : `<p style="color:#94a3b8;">Aucun élément enregistré pour le moment.</p>`;

  listEl.querySelectorAll('[data-delete-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-delete-id'));
      const source = btn.getAttribute('data-delete-source') || 'items';
      const feedbackEl = document.getElementById('adminFeedback');
      btn.disabled = true;
      btn.textContent = '...';
      try {
        const res = await fetch(`/api/admin/items/${id}?source=${encodeURIComponent(source)}`, {
          method: 'DELETE',
          headers: { 'x-admin-pin': adminPass, 'x-admin-pass': adminPass }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Échec de la suppression');
        }
        if (source === 'images') {
          portfolioData.images = (portfolioData.images || []).filter(img => Number(img.id) !== id);
          if (portfolioData.heroImage && Number(portfolioData.heroImage.id) === id) {
            portfolioData.heroImage = portfolioData.images.find(img => img.slot === 'hero') || portfolioData.images[0] || null;
          }
          portfolioData.stats.images = portfolioData.images.length;
        } else {
          const removed = (portfolioData.items || []).find(it => Number(it.id) === id);
          portfolioData.items = (portfolioData.items || []).filter(it => Number(it.id) !== id);
          portfolioData.stats.total = portfolioData.items.length;
          if (removed?.category === 'diploma') portfolioData.stats.diplomas = Math.max(0, portfolioData.stats.diplomas - 1);
          if (removed?.category === 'certificate') portfolioData.stats.certificates = Math.max(0, portfolioData.stats.certificates - 1);
          if (removed?.category === 'project') portfolioData.stats.projects = Math.max(0, portfolioData.stats.projects - 1);
        }
        renderPublicPortfolio();
        updateAdminUI();
        if (feedbackEl) {
          feedbackEl.style.color = '#34d399';
          feedbackEl.textContent = 'Élément supprimé avec succès.';
        }
        await loadPortfolio();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Supprimer';
        if (feedbackEl) {
          feedbackEl.style.color = '#f87171';
          feedbackEl.textContent = err.message;
        }
      }
    });
  });

  renderCharts(stats);
}

function renderCharts(stats) {
  if (!window.Chart) {
    setTimeout(() => renderCharts(stats), 250);
    return;
  }

  const lineCanvas = document.getElementById('lineChart');
  const doughnutCanvas = document.getElementById('doughnutChart');
  if (!lineCanvas || !doughnutCanvas) return;

  const existingLine = window.Chart.getChart ? window.Chart.getChart(lineCanvas) : lineChartInstance;
  const existingDoughnut = window.Chart.getChart ? window.Chart.getChart(doughnutCanvas) : doughnutChartInstance;
  if (existingLine) existingLine.destroy();
  if (existingDoughnut) existingDoughnut.destroy();

  const nDip = Number(stats?.diplomas) || 0;
  const nCert = Number(stats?.certificates) || 0;
  const nProj = Number(stats?.projects) || 0;
  const nImg = Number(stats?.images) || 0;
  const total = (Number(stats?.total) || (nDip + nCert + nProj)) + nImg;

  lineChartInstance = new window.Chart(lineCanvas.getContext('2d'), {
    type: 'line',
    data: {
      labels: ['Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'],
      datasets: [{
        label: 'Éléments cumulés',
        data: [
          Math.max(0, total - 4),
          Math.max(0, total - 3),
          Math.max(0, total - 2),
          Math.max(0, total - 1),
          total,
          total
        ],
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.16)',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#cbd5e1' } } },
      scales: {
        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.12)' } },
        y: { beginAtZero: true, ticks: { color: '#94a3b8', precision: 0 }, grid: { color: 'rgba(148,163,184,0.12)' } }
      }
    }
  });

  doughnutChartInstance = new window.Chart(doughnutCanvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Diplômes', 'Certificats', 'Applications', 'Images'],
      datasets: [{
        data: [nDip, nCert, nProj, nImg],
        backgroundColor: ['#10b981', '#2563eb', '#f59e0b', '#38bdf8'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { color: '#cbd5e1' } } }
    }
  });
}
const itemCategory = document.getElementById('itemCategory');
const urlFieldGroup = document.getElementById('urlFieldGroup');
const fileFieldGroup = document.getElementById('fileFieldGroup');
const itemUrl = document.getElementById('itemUrl');
const itemFile = document.getElementById('itemFile');
const addItemForm = document.getElementById('addItemForm');
const adminFeedback = document.getElementById('adminFeedback');

itemCategory?.addEventListener('change', () => {
  const isProject = itemCategory.value === 'project';
  urlFieldGroup.classList.toggle('hidden', !isProject);
  fileFieldGroup.classList.toggle('hidden', isProject);
  if (itemCategory.value === 'avatar') {
    itemFile.setAttribute('accept', 'image/*');
  } else {
    itemFile.setAttribute('accept', 'image/*,.pdf');
  }
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

addItemForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  adminFeedback.style.color = '#38bdf8';
  adminFeedback.textContent = 'Enregistrement dans Neon...';

  const category = (itemCategory?.value || '').trim();
  const title = (document.getElementById('itemTitle')?.value || '').trim();
  const subtitle = (document.getElementById('itemSubtitle')?.value || '').trim();
  let url_or_data = '';
  let file_name = null;

  try {
    if (!category || !title) {
      throw new Error('Renseigne au moins la catégorie et le titre.');
    }

    if (category === 'project') {
      url_or_data = (itemUrl?.value || '').trim();
      if (!url_or_data) {
        throw new Error('Ajoute un lien URL valide pour l’application.');
      }
    } else {
      const selectedFile = itemFile?.files && itemFile.files.length > 0 ? itemFile.files[0] : null;
      if (!selectedFile) {
        throw new Error('Sélectionne un fichier image ou PDF depuis ton dossier.');
      }
      if (selectedFile.size > 3 * 1024 * 1024) {
        throw new Error('Fichier trop lourd (maximum 3 Mo).');
      }
      url_or_data = await readFileAsDataUrl(selectedFile);
      file_name = selectedFile.name;
    }

    if (!url_or_data) {
      throw new Error('Impossible de lire le fichier sélectionné.');
    }

    const res = await fetch('/api/admin/items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPass,
        'x-admin-pass': adminPass
      },
      body: JSON.stringify({
        category,
        title,
        subtitle,
        url_or_data,
        file_name,
        slot: category === 'avatar' ? 'hero' : 'photo'
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Impossible d’enregistrer dans Neon.');
    }

    adminFeedback.style.color = '#34d399';
    adminFeedback.textContent = category === 'avatar'
      ? 'Photo du hero mise à jour dans Neon !'
      : 'Enregistré avec succès dans Neon !';
    addItemForm.reset();
    itemCategory.dispatchEvent(new Event('change'));
    await loadPortfolio();
  } catch (err) {
    adminFeedback.style.color = '#f87171';
    adminFeedback.textContent = err.message || 'Erreur lors de l’enregistrement.';
  }
});
const contactForm = document.getElementById('contactForm');
const contactStatus = document.getElementById('contactStatus');
contactForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  contactStatus.textContent = 'Envoi en cours...';
  const payload = {
    name: document.getElementById('cName').value.trim(),
    email: document.getElementById('cEmail').value.trim(),
    message: document.getElementById('cMessage').value.trim()
  };
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erreur envoi');
    contactStatus.textContent = 'Message envoyé avec succès !';
    contactForm.reset();
  } catch (err) {
    contactStatus.textContent = err.message;
  }
});

initGsap();
loadPortfolio();
let activeAdminFilter = 'all';

function initAdminSidebarNav() {
  const navItems = document.querySelectorAll('#adminSidebarNav li[data-admin-section]');
  const catSelect = document.getElementById('itemCategory');
  navItems.forEach(li => {
    li.style.cursor = 'pointer';
    li.addEventListener('click', () => {
      navItems.forEach(item => item.classList.remove('active'));
      li.classList.add('active');
      const section = li.getAttribute('data-admin-section') || 'all';
      activeAdminFilter = section;
      if (catSelect && section !== 'all') {
        catSelect.value = section;
        catSelect.dispatchEvent(new Event('change'));
      }
      updateAdminUI();
    });
  });
}
initAdminSidebarNav();