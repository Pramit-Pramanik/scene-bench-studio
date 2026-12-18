if (new URLSearchParams(location.search).get('view') === 'room') {
  document.getElementById('scene-editor')?.setAttribute('hidden', '');
  void import('./room');
} else {
  void import('./main');
}
