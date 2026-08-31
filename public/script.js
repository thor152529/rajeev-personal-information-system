const form = document.getElementById('infoForm');
const tableBody = document.getElementById('tableBody');

async function fetchProfiles() {
  const res = await fetch('/api/profiles');
  const profiles = await res.json();
  tableBody.innerHTML = profiles.map(p => `
    <tr>
      <td>${p.id}</td>
      <td>${p.full_name}</td>
      <td>${p.email}</td>
      <td>${p.phone}</td>
      <td>${p.occupation}</td>
      <td>
        <button class="action-btn edit-btn" onclick='editProfile(${JSON.stringify(p)})'>Edit</button>
        <button class="action-btn delete-btn" onclick="deleteProfile(${p.id})">Delete</button>
      </td>
    </tr>
  `).join('');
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
  if (id) data.id = id;

  const res = await fetch('/api/profiles', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!res.ok) {
    const err = await res.json();
    alert('Database Error: ' + err.error);
    return;
  }

  form.reset();
  document.getElementById('recordId').value = '';
  fetchProfiles();
});

function editProfile(p) {
  document.getElementById('recordId').value = p.id;
  document.getElementById('fullName').value = p.full_name;
  document.getElementById('email').value = p.email;
  document.getElementById('phone').value = p.phone;
  document.getElementById('occupation').value = p.occupation;
}

async function deleteProfile(id) {
  await fetch(`/api/profiles?id=${id}`, { method: 'DELETE' });
  fetchProfiles();
}

fetchProfiles();