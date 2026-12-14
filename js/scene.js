import * as THREE from '../assets/vendor/three.module.min.js';
import { buildQrMatrix, QUIET_ZONE } from './qr.js';
import { createDiorama, BASE_HALF, STAR_TOP, TREE_YAW } from './diorama.js';

const HALF_PI = Math.PI / 2;
const START_ELEVATION = 0.293;

// 在规范要求的静区之外再多留一点。树大以后，底座的边缘本身
// 就会占掉四五个模块。
const border = (size) => Math.max(QUIET_ZONE + 1, Math.ceil((BASE_HALF - 0.5) * size) + 1);

// 相机的局部 X / Y 轴最终正好落在 +X / -Z 上。
// 这里直接写旋转，避免 lookAt() 在极点附近“朝上”向量不稳定。
function frame(camera, size, aspect, t, orbit, qr = { scale: 1, offset: 0 }) {
  const elevation = THREE.MathUtils.lerp(orbit.elevation, HALF_PI, t);
  const yaw = orbit.yaw * (1 - t);
  camera.rotation.set(-elevation, yaw, 0, 'YXZ');

  // 给整棵树的投影轮廓取景：底座前角转向前方，星星退到远端边缘之后。
  // 每个方位都按对角线取景，左右拖动时镜头才不会忽远忽近；
  // 接近俯视时再平滑收成一个正方形。
  const fit = Math.min(Math.PI / 4, Math.max(Math.abs(yaw), (1 - t) * Math.PI / 4));
  const half = BASE_HALF * (Math.cos(fit) + Math.sin(fit));
  const floor = half * Math.sin(elevation);
  const bottom = -floor - 0.06 * Math.cos(elevation);
  const top = Math.max(STAR_TOP * Math.cos(elevation), floor);
  const margin = t ** 4 * (border(size) / size + 0.5 - BASE_HALF);
  const span = Math.max(top - bottom + 2 * margin, (2 * half + 2 * margin) / aspect);
  const height = size * span * THREE.MathUtils.lerp(1.085, qr.scale, t ** 4);
  const center = size * (bottom + top) / 2 + height * qr.offset * t ** 4;
  camera.position.set(0, center, 4 * size).applyQuaternion(camera.quaternion);
  camera.left = -height * aspect / 2;
  camera.right = -camera.left;
  camera.top = height / 2;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
}

export function createStage(canvas, backing) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const orbit = { yaw: TREE_YAW, elevation: START_ELEVATION };
  let model;
  let width, height, request, qr;
  let progress = 0;
  let target = 0;

  function render() {
    if (!model || !width || !height) return;
    const t = progress * progress * (3 - 2 * progress);
    frame(camera, model.size, width / height, t, orbit, qr);
    backing.style.opacity = THREE.MathUtils.smoothstep(t, 0.95, 1);
    renderer.render(model.scene, camera);
  }

  function resize() {
    // 俯视画面要对齐到徽标下方那块干净的正方形。
    // 导出的 PNG 用整个画幅，与查看者的屏幕大小无关。
    const square = backing.getBoundingClientRect();
    const viewport = canvas.getBoundingClientRect();
    qr = {
      scale: Math.min(viewport.width, viewport.height) / square.width,
      offset: (square.top + square.height / 2 - viewport.top) / viewport.height - 0.5,
    };
    const scale = Math.min(2, Math.max(1.5, window.devicePixelRatio));
    width = Math.round(canvas.clientWidth * scale);
    height = Math.round(canvas.clientHeight * scale);
    renderer.setSize(width, height, false);
    render();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(backing);
  resize();

  return {
    build(value, theme, ornaments) {
      if (model?.value !== value || model?.theme !== theme) {
        // 就算只写一个字，也保留足够的格子，让树的轮廓完整。
        const matrix = buildQrMatrix(value, { minVersion: 4 });
        model?.dispose();
        model = { ...createDiorama(matrix, theme), value, theme };
        // 供调试与扫码测试取当前二维码矩阵，页面本身不读取它。
        this.lastMatrix = matrix;
      }
      model.decorate(ornaments);
      render();
    },
    orbit(dx, dy) {
      if (progress !== 0 || target !== 0) return;
      // 记住回到二维码的最短弧，转过好几圈也不会绕远路。
      const angle = orbit.yaw - dx;
      orbit.yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
      orbit.elevation = THREE.MathUtils.clamp(orbit.elevation + dy, 0.1, 1.25);
      render();
    },
    resetView() {
      orbit.yaw = TREE_YAW;
      orbit.elevation = START_ELEVATION;
      render();
    },
    show(overhead) {
      target = overhead ? 1 : 0;
      cancelAnimationFrame(request);
      let last = performance.now();
      function tick(now) {
        const step = reduced.matches ? 1 : (now - last) / 1650;
        last = now;
        progress += THREE.MathUtils.clamp(target - progress, -step, step);
        render();
        if (progress !== target) request = requestAnimationFrame(tick);
      }
      if (target !== progress) request = requestAnimationFrame(tick);
    },
    capture() {
      // 用同一个模型、同一个俯视相机拍一张照片，即使当前镜头还在半路上。
      // 超采样后按每个模块整数个像素落盘。
      const side = (model.size + 2 * border(model.size)) * 13;
      try {
        renderer.setSize(side * 2, side * 2, false);
        renderer.setClearColor(0xffffff, 1);
        frame(camera, model.size, 1, 1, orbit);
        renderer.render(model.scene, camera);
        const image = document.createElement('canvas');
        image.width = image.height = side;
        const ctx = image.getContext('2d');
        ctx.drawImage(canvas, 0, 0, side, side);
        return image.toDataURL('image/png');
      } finally {
        renderer.setClearColor(0, 0);
        renderer.setSize(width, height, false);
        render();
      }
    },
    dispose() {
      cancelAnimationFrame(request);
      observer.disconnect();
      model?.dispose();
      renderer.dispose();
    },
  };
}
