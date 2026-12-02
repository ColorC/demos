/* 洁净室模型：CAD 线稿（cad.js）与 Blender 渲染（tools/render_room.py）共用这一份数据，保证两半对齐。
   单位：米。坐标：x 沿后墙向右，y 沿左墙向前，z 向上；观察者在 (+x,+y,+z) 方向俯视（等轴测）。
   name 是词典键（bom.*），不写展示文字。 */
window.JM_ROOM = {
  room: { L: 7.2, W: 4.8, H: 2.7, wall: 0.05, module: 1.2 },
  // 视图：1 米 = S 个单位；视框按模型包围盒加边距计算（cad.js 与 render_room.py 用同一公式）
  view: { S: 60, pad: 70 },
  ffu: { size: [1.175, 0.575], body: 0.32, at: [[1.8, 1.4], [3.6, 1.4], [5.4, 1.4], [1.8, 3.4], [3.6, 3.4], [5.4, 3.4]] },
  shower: { x: [5.2, 6.6], y: [0, 1.15], z: [0, 2.15] },
  passbox: { x: [0, 0.6], y: [2.4, 3.0], z: [0.85, 1.45] },
  door: { y: [0.5, 1.5], h: 2.1, window: [0.3, 1.2, 0.7, 1.75] },   // 观察窗：y0 偏移, z0, y1 偏移, z1
  grilles: [
    { wall: 'back', x: [1.4, 2.0], z: [0.12, 0.42] },
    { wall: 'back', x: [3.2, 3.8], z: [0.12, 0.42] },
    { wall: 'left', y: [3.7, 4.3], z: [0.12, 0.42] },
  ],
  bench: { x: [2.4, 4.2], y: [3.9, 4.6], z: [0, 0.85], top: 1.95 },  // 洁净工作台（靠前方，带风机箱）
  bom: [
    { no: 1, name: 'bom.panel', spec: 'bom.panel.spec', qty: '—' },
    { no: 2, name: 'bom.ffu', spec: 'bom.ffu.spec', qty: '6' },
    { no: 3, name: 'bom.shower', spec: 'bom.shower.spec', qty: '1' },
    { no: 4, name: 'bom.passbox', spec: 'bom.passbox.spec', qty: '1' },
    { no: 5, name: 'bom.door', spec: 'bom.door.spec', qty: '1' },
    { no: 6, name: 'bom.grille', spec: 'bom.grille.spec', qty: '3' },
    { no: 7, name: 'bom.bench', spec: 'bom.bench.spec', qty: '1' },
  ],
};
