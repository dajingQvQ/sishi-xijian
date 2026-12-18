// Camera-space distances in Three.js units. Fit the real stage, not the window:
// a letter is always a centred spread. The zoomed reader is a separate dialog.
export function fitStage(cardW, cardH, fov, w, h) {
  const tan = Math.tan(fov * Math.PI / 360);
  const reading = 0;
  const closedZ = Math.max(cardH / .88, cardW * h / (w * .85)) / (2*tan);
  const openZ = Math.max(cardH / .88, 2*cardW*h / (w * .945)) / (2*tan);
  return {w,h,tan,reading,closedZ,openZ};
}

// The free edge curves while the book opens. Transform the deformed vertices,
// including the insert, into world space before solving the camera distance.
export function nearLimit(stage, inset, panels, point) {
  const halfH = stage.tan * .96 * (1 - inset / stage.h);
  const halfW = stage.tan * .965 * stage.w / stage.h;
  let z = 0;
  for (const mesh of panels) {
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      z = Math.max(z, point.z + Math.max(Math.abs(point.x)/halfW, Math.abs(point.y)/halfH));
    }
  }
  return z;
}

