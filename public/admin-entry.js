if (new URLSearchParams(location.search).get('cloud') === '1') {
  await import('./supabase-admin.js');
} else {
  const legacy = document.createElement('script');
  legacy.src = '/admin.js';
  legacy.defer = true;
  document.head.append(legacy);
}
