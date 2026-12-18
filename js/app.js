// ============ App: starts everything and switches screens ============

const Nav = {
  current: 'screen-power',

  showSection(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    this.current = id;
  },

  openProblem(index, mode, force) {
    this.showSection('screen-work');
    Work.openProblem(index, mode, force);
  },

  showWork() {
    this.showSection('screen-work');
    Work.start();
    if (Work.current < 0) Work.loadIndex(MainMenu.continueIndex(), false);
    Work.el('editor').focus();
  },

  workCommand(cmd) {
    this.showWork();
    Work.execute(cmd);
  },
};

// Sends every key press to whichever screen is showing
document.addEventListener('keydown', e => {
  // Alt+Z switches views from anywhere
  if (e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); toggleView(); return; }
  switch (Nav.current) {
    case 'screen-power': powerOn(); break;
    case 'screen-boot': e.preventDefault(); Boot.skip(); break;
    case 'screen-menu': MenuView.key(e); break;
    case 'screen-victory': Victory.key(e); break;
    case 'screen-work': Work.key(e); break;
  }
});

document.getElementById('screen-power').addEventListener('click', powerOn);
// The power button turns the computer on, or off again (not while it's booting)
document.getElementById('power-btn').addEventListener('click', e => {
  e.stopPropagation();
  if (!powered) return powerOn();
  if (Nav.current === 'screen-boot') return;
  powerOff(() => {
    powered = false;
    document.getElementById('led').classList.remove('on');
    Curly.hide();
    Nav.showSection('screen-power');
  });
});
document.getElementById('view-btn').addEventListener('click', e => { e.stopPropagation(); toggleView(); });
document.getElementById('screen-boot').addEventListener('click', () => Boot.skip());

let powered = false;
function powerOn() {
  if (powered) return;
  powered = true;
  Sound.unlock();
  Settings.apply();
  Sound.powerOn();
  Sound.startHum();
  document.getElementById('led').classList.add('on');
  Nav.showSection('screen-boot');
  if (!reducedMotion()) degauss();
  Boot.start(() => MenuView.open(MainMenu));
}

// Start-up: settings, problems, and the Java runtime loading in the background
(async function main() {
  Settings.apply();
  Desk.init();
  Curly.init();
  Work.init();
  try {
    await Problems.load();
  } catch (e) {
    document.querySelector('#screen-power .power-box').insertAdjacentHTML('beforeend',
      '<br><div class="err">COULD NOT LOAD PROBLEMS: ' + esc(e.message || e) + '</div>');
  }
  // Don't wait: the Java runtime loads while the boot plays. Refresh the menu's status line when it's done.
  Runner.init().then(() => {
    if (Nav.current === 'screen-menu' && MenuView.screen === MainMenu) MenuView.draw();
  });
})();
