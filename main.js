import './booth.js';
import { $, say, media, stopAll } from './shared.js';
import { openMirror, closeMirror } from './mirror.js';
async function go(view) {
  stopAll(); closeMirror(); say('');
  $('menu').hidden = view !== 'menu';
  $('booth').hidden = view !== 'booth';
  $('mirror').hidden = view !== 'fog' && view !== 'lip';
  $('home').hidden = view === 'menu';
  try {
    if (view === 'booth') $('cam').srcObject = await media({ video: { facingMode: 'user' } });
    if (view === 'fog' || view === 'lip') await openMirror(view);
  } catch (e) { if (e.message !== 'Closed') say('Could not start: ' + e.message + '. Allow camera access and check your internet.'); }
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('home').onclick = () => go('menu');
