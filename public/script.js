const form = document.getElementById('infoForm');
const tableBody = document.getElementById('tableBody');
const statusBanner = document.getElementById('statusBanner');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const searchInput = document.getElementById('searchInput');

let cachedProfiles = [];

function showStatus(message, isError = false) {
  if (!statusBanner) return;
  statusBanner.textContent = message;
  statusBanner.className = isError ? 'status error' : 'status ok';
  statusBanner.hidden = false;
}

function renderRows(profiles) {
  const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
  const filtered = profiles.filter((p) => {
    const text = `${p.full_name} ${p.email} ${p.phone} ${p.occupation}`.toLowerCase();
    return text.includes(query);
  });

  tableBody.textContent = '';

  if (filtered.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = profiles.length === 0 ? 'No records found.' : 'No matching records.';
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }

  for (const p of filtered) {
    const tr = document.createElement('tr');

    const cells = [p.id, p.full_name, p.email, p.phone, p.occupation];
    for (const value of cells) {
      const td = document.createElement('td');
      td.textContent = value == null ? '' : String(value);
      tr.appendChild(td);
    }

    const actionsTd = document.createElement('td');

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn edit-btn';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => editProfile(p));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'action-btn delete-btn';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => deleteProfile(p.id));

    actionsTd.appendChild(editBtn);
    actionsTd.appendChild(deleteBtn);
    tr.appendChild(actionsTd);

    tableBody.appendChild(tr);
  }
}

async function fetchProfiles() {
  try {
    const res = await fetch('/api/profiles');
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    cachedProfiles = Array.isArray(data) ? data : [];
    renderRows(cachedProfiles);
  } catch (err) {
    showStatus('Database Error: ' + err.message, true);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('recordId').value;
  const data = {
    fullName: document.getElementById('fullName').value,
    email: document.getElementById('email').value,
    phone: document.getElementById('phone').value,
    occupation: document.getElementById('occupation').value
  };

  const method = id ? 'PUT' : 'POST';
  if (id) data.id = Number(id);

  const res = await fetch('/api/profiles', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    showStatus('Database Error: ' + err.error, true);
    return;
  }

  form.reset();
  document.getElementById('recordId').value = '';
  if (cancelEditBtn) cancelEditBtn.hidden = true;
  showStatus(id ? 'Record updated successfully.' : 'Record saved successfully.');
  await fetchProfiles();
});

function editProfile(p) {
  document.getElementById('recordId').value = p.id;
  document.getElementById('fullName').value = p.full_name;
  document.getElementById('email').value = p.email;
  document.getElementById('phone').value = p.phone;
  document.getElementById('occupation').value = p.occupation;
  if (cancelEditBtn) cancelEditBtn.hidden = false;
}

async function deleteProfile(id) {
  const res = await fetch(`/api/profiles?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    showStatus('Delete Error: ' + err.error, true);
    return;
  }
  showStatus('Record deleted.');
  await fetchProfiles();
}

if (cancelEditBtn) {
  cancelEditBtn.addEventListener('click', () => {
    form.reset();
    document.getElementById('recordId').value = '';
    cancelEditBtn.hidden = true;
  });
}

if (searchInput) {
  searchInput.addEventListener('input', () => renderRows(cachedProfiles));
}

fetchProfiles();
