/* Etel-ID print page: Both / Front / Back. */
function showFace(face) {
  var f = document.getElementById('p-slot-front'), b = document.getElementById('p-slot-back');
  f.style.display = face === 'back' ? 'none' : '';
  b.style.display = face === 'front' ? 'none' : '';
  ['both', 'front', 'back'].forEach(function (k) { document.getElementById('btn-' + k).classList.toggle('active', k === face); });
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'f' || e.key === 'F') showFace(document.getElementById('p-slot-back').style.display === 'none' ? 'back' : 'front');
});
