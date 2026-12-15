// Inisialisasi tema sebelum hydration (dimuat via next/script
// beforeInteractive di layout.tsx). File eksternal, bukan inline:
// script inline memicu mismatch atribut nonce di shell dev
// Turbopack. Kode harus tetap sinkron dengan perilaku semula.
try{var t=localStorage.getItem('theme');var m=document.documentElement;if(t){m.setAttribute('data-theme',t);var d=t.endsWith('light')||t==='catppuccin-latte'||t==='tokyo-day'||t==='gruvbox-light'||t==='solarized-light';if(d){m.classList.remove('dark');m.classList.add('light');m.style.colorScheme='light'}else{m.classList.add('dark');m.classList.remove('light');m.style.colorScheme='dark'}}if(sessionStorage.getItem('__booted')){m.classList.add('was-booted')}}catch(e){}
