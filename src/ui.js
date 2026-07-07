import GUI from 'lil-gui';
import { computeGearDimensions } from './gearMath.js';

const BORE_MAX_FRACTION = 0.7; // of root diameter (architecture.md §6)

/**
 * lil-gui panel bound to the shared params object. Every change re-clamps
 * the bore, refreshes the derived read-outs, and calls onParamsChange so
 * the caller can rebuild the geometry.
 *
 * @param {{module: number, teeth: number, pressureAngleDeg: number,
 *          thickness: number, boreDiameter: number}} params
 * @param {() => void} onParamsChange
 * @param {{rotate: boolean, speed: number}} animation
 */
export function createUI(params, onParamsChange, animation) {
  const gui = new GUI({ title: 'Gear Parameters', width: 320 });

  const boreCtrl = { current: null };
  const inputs = [
    gui.add(params, 'module', 1, 10, 0.5).name('Module (mm)'),
    gui.add(params, 'teeth', 6, 60, 1).name('Teeth'),
    gui.add(params, 'pressureAngleDeg', 14, 25, 0.5).name('Pressure angle (°)'),
    gui.add(params, 'thickness', 2, 20, 0.5).name('Thickness (mm)'),
    (boreCtrl.current = gui.add(params, 'boreDiameter', 0, 50, 0.5).name('Bore Ø (mm)')),
  ];

  const derived = {
    pitchDiameter: '',
    outerDiameter: '',
    rootDiameter: '',
    profile: '',
  };
  const info = gui.addFolder('Derived values');
  const readouts = [
    info.add(derived, 'pitchDiameter').name('Pitch Ø').disable(),
    info.add(derived, 'outerDiameter').name('Outer Ø').disable(),
    info.add(derived, 'rootDiameter').name('Root Ø').disable(),
    info.add(derived, 'profile').name('Profile').disable(),
  ];

  function refresh() {
    const dims = computeGearDimensions(params);

    // Bore can never exceed 70% of the root diameter; the root diameter
    // shrinks when module/teeth change, so re-clamp live.
    const boreMax = Math.max(0, BORE_MAX_FRACTION * dims.rootDiameter);
    if (params.boreDiameter > boreMax) params.boreDiameter = boreMax;
    boreCtrl.current.max(boreMax);
    boreCtrl.current.updateDisplay();

    derived.pitchDiameter = `${dims.pitchDiameter.toFixed(2)} mm`;
    derived.outerDiameter = `${dims.outerDiameter.toFixed(2)} mm`;
    derived.rootDiameter = `${dims.rootDiameter.toFixed(2)} mm`;
    derived.profile = dims.undercut
      ? '⚠ undercut regime — approximate'
      : 'standard involute';
    for (const r of readouts) r.updateDisplay();

    onParamsChange();
  }

  const anim = gui.addFolder('Animation');
  anim.add(animation, 'rotate').name('Rotate');
  anim.add(animation, 'speed', 0, 2, 0.05).name('Speed (rad/s)');

  for (const input of inputs) input.onChange(refresh);
  refresh();

  return { gui, refresh };
}
