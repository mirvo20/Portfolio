const PAPER = '#f3eddf';
export const RECORD_GROOVE_RADII = [11, 13.2, 15.4, 17.6, 19.8, 22, 24.2, 26.4];

const DOODLES = [
  [
    { type: 'polyline', points: [[8, -16], [10, -10], [16, -8], [10, -6], [8, 0], [6, -6], [0, -8], [6, -10]], close: true },
    { type: 'circle', cx: 18, cy: -14, r: 1, filled: true },
    { type: 'circle', cx: -1, cy: -2, r: 0.8, filled: true },
  ],
  [
    { type: 'circle', cx: 8, cy: -7, r: 7 },
    { type: 'circle', cx: 5.5, cy: -9, r: 0.7, filled: true },
    { type: 'circle', cx: 10.5, cy: -9, r: 0.7, filled: true },
    { type: 'polyline', points: [[5, -4], [8, -2], [11, -4]] },
  ],
  [
    { type: 'circle', cx: 8, cy: -12, r: 2 },
    { type: 'circle', cx: 13, cy: -8, r: 2 },
    { type: 'circle', cx: 12, cy: -2, r: 2 },
    { type: 'circle', cx: 6, cy: 0, r: 2 },
    { type: 'circle', cx: 3, cy: -6, r: 2 },
    { type: 'circle', cx: 8, cy: -6, r: 1.5, filled: true },
    { type: 'polyline', points: [[7, -3], [4, 5], [0, 7]] },
    { type: 'polyline', points: [[5, 2], [1, 1]] },
  ],
  [
    { type: 'circle', cx: 8, cy: -7, r: 4 },
    { type: 'ellipse', cx: 8, cy: -7, rx: 10, ry: 2.5, rotate: -25 },
    { type: 'circle', cx: 18, cy: -12, r: 0.9, filled: true },
  ],
  [
    { type: 'polyline', points: [[8, -16], [3, -7], [8, -7], [4, 2], [14, -9], [9, -9], [12, -16]], close: true },
    { type: 'circle', cx: -2, cy: -12, r: 0.8, filled: true },
    { type: 'circle', cx: 16, cy: 2, r: 0.8, filled: true },
  ],
  [
    { type: 'circle', cx: 2, cy: 0, r: 2, filled: true },
    { type: 'polyline', points: [[4, 0], [4, -14], [14, -11], [14, 2]] },
    { type: 'circle', cx: 12, cy: 2, r: 2, filled: true },
    { type: 'polyline', points: [[-5, -12], [-2, -15], [1, -12]] },
  ],
];

export function getDoodleIndex(recordId, getRecordNumber) {
  return (getRecordNumber(recordId) ?? 1) - 1;
}

export function getDoodleShapes(index) {
  return DOODLES[((index % DOODLES.length) + DOODLES.length) % DOODLES.length];
}

export function getDoodleAngle(index) {
  return (index * 47) % 360;
}

function shapeMarkup(shape, color = PAPER) {
  if (shape.type === 'circle') {
    return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${shape.filled ? color : 'none'}"/>`;
  }
  if (shape.type === 'ellipse') {
    return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}" transform="rotate(${shape.rotate ?? 0} ${shape.cx} ${shape.cy})"/>`;
  }

  const [first, ...rest] = shape.points;
  const path = [`M${first[0]} ${first[1]}`, ...rest.map(([x, y]) => `L${x} ${y}`)];
  if (shape.close) path.push('Z');
  return `<path d="${path.join(' ')}" fill="${shape.filled ? color : 'none'}"/>`;
}

export function getPlayerDoodleMarkup(index) {
  const angle = getDoodleAngle(index);
  const marks = getDoodleShapes(index).map((shape) => shapeMarkup(shape, PAPER)).join('');
  const playerScale = (0.8 * 35) / 27.5;
  const offsetX = (4 * 35) / 27.5;
  const offsetY = (-35) / 27.5;
  return `<g transform="translate(${offsetX} ${offsetY}) scale(${playerScale})"><g transform="rotate(${angle})" fill="none" stroke="${PAPER}" stroke-width=".58" stroke-linecap="round" stroke-linejoin="round">${marks}</g></g>`;
}

export function getPlayerGrooveMarkup() {
  const grooves = RECORD_GROOVE_RADII
    .map((radius) => `<circle cx="0" cy="0" r="${(radius * 35) / 27.5}"/>`)
    .join('');
  return `<g fill="none" stroke="${PAPER}" stroke-width=".22" stroke-linecap="round">${grooves}</g>`;
}

export function drawRecordDoodle(ctx, index, color = PAPER) {
  ctx.save();
  ctx.translate(4, -1);
  ctx.scale(0.8, 0.8);
  ctx.rotate((getDoodleAngle(index) * Math.PI) / 180);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 0.58;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  getDoodleShapes(index).forEach((shape) => {
    ctx.beginPath();
    if (shape.type === 'circle') {
      ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
    } else if (shape.type === 'ellipse') {
      ctx.ellipse(
        shape.cx,
        shape.cy,
        shape.rx,
        shape.ry,
        ((shape.rotate ?? 0) * Math.PI) / 180,
        0,
        Math.PI * 2,
      );
    } else {
      const [first, ...rest] = shape.points;
      ctx.moveTo(first[0], first[1]);
      rest.forEach(([x, y]) => ctx.lineTo(x, y));
      if (shape.close) ctx.closePath();
    }

    if (shape.filled) ctx.fill();
    else ctx.stroke();
  });

  ctx.restore();
}

export function getWallDoodleMarkup(index) {
  const marks = getDoodleShapes(index).map((shape) => shapeMarkup(shape, PAPER)).join('');
  return `<g transform="translate(68 50) translate(4 -1) scale(.8) rotate(${getDoodleAngle(index)})" fill="none" stroke="${PAPER}" stroke-width=".58" stroke-linecap="round" stroke-linejoin="round">${marks}</g>`;
}
