// Registrasi service worker (production saja; di localhost dev SW lama
// cache-first menyajikan chunk Turbopack basi sehingga registrations
// dibersihkan). File eksternal agar lolos CSP statis berbasis 'self'
// tanpa nonce — script inline memerlukan nonce/hash per-request.
if ('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker.register('/sw.js');
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); });
}
