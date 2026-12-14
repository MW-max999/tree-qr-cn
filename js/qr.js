// 直接调用 qrcode 包的核心编码器，拿到一个普通的模块矩阵。
// 不用包的入口文件，是因为入口会连带引入 canvas / SVG 渲染器和 fs 垫片，
// 在浏览器打包时既用不上，也容易出问题。
import QrCore from '../vendor/qrcode/lib/core/qrcode.js';
import AlignmentPattern from '../vendor/qrcode/lib/core/alignment-pattern.js';

// 二维码规范要求在符号四周留出 4 个模块的浅色静区（quiet zone）。
// 扫描器靠它判断符号的边界，所以雪地底板总会多留出这一圈。
export const QUIET_ZONE = 4;

/**
 * 标出扫描器用于“定位”而不是“读数据”的所有模块：
 * 三个定位图案及分隔符、它们旁边的格式信息、两条定时线、
 * 校正图案，以及版本 7 起出现的版本信息块。
 *
 * 松枝和挂饰会比一个模块稍宽一点，看起来才连续，
 * 因此会溢出到相邻格子一点。落在数据模块上没关系，纠错能吸收；
 * 但要是糊在定位图案或定时线上，扫描器就找不到符号的几何结构，直接解码失败。
 * 所以装饰一律避开这些区域。
 */
function buildReservedMask(size, version) {
  const reserved = new Uint8Array(size * size);
  const mark = (row, col) => {
    if (row >= 0 && row < size && col >= 0 && col < size) reserved[row * size + col] = 1;
  };
  const markBlock = (row0, col0, h, w) => {
    for (let r = row0; r < row0 + h; r += 1) {
      for (let c = col0; c < col0 + w; c += 1) mark(r, c);
    }
  };

  // 定位图案 + 分隔符 + 格式信息：每个角上的 9×9 区域。
  markBlock(0, 0, 9, 9);
  markBlock(0, size - 8, 9, 8);
  markBlock(size - 8, 0, 8, 9);

  // 定时图案。
  for (let i = 0; i < size; i += 1) {
    mark(6, i);
    mark(i, 6);
  }

  // 校正图案：以每个坐标对为中心的 5×5，去掉压在定位图案上的三个。
  const coords = AlignmentPattern.getRowColCoords(version);
  const last = coords.length - 1;
  for (let i = 0; i < coords.length; i += 1) {
    for (let j = 0; j < coords.length; j += 1) {
      const onFinder =
        (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
      if (onFinder) continue;
      markBlock(coords[i] - 2, coords[j] - 2, 5, 5);
    }
  }

  // 版本信息：版本 7 起才有。
  if (version >= 7) {
    markBlock(0, size - 11, 6, 3);
    markBlock(size - 11, 0, 3, 6);
  }

  return reserved;
}

/**
 * 把文本编码成二维码，并摊平成“需要画树的深色格子”。
 *
 * 纠错等级固定为 H（约可恢复 30%），因为松枝和挂饰难免会吃掉一点模块边缘，
 * 用最高等级换回这部分余量。
 */
export function buildQrMatrix(text, { errorCorrectionLevel = 'H', minVersion = 1 } = {}) {
  let qr = QrCore.create(text || ' ', { errorCorrectionLevel });
  if (qr.version < minVersion) {
    qr = QrCore.create(text || ' ', { errorCorrectionLevel, version: minVersion });
  }
  const size = qr.modules.size;
  const bits = qr.modules.data;
  const reserved = buildReservedMask(size, qr.version);

  // 三个定位图案单独留一份，场景里会给它们自己的颜色，像印刷的二维码那样。
  const finder = new Uint8Array(size * size);
  const markFinder = (row0, col0) => {
    for (let r = row0; r < row0 + 7; r += 1) {
      for (let c = col0; c < col0 + 7; c += 1) finder[r * size + c] = 1;
    }
  };
  markFinder(0, 0);
  markFinder(0, size - 7);
  markFinder(size - 7, 0);

  // 只收集数据模块——松枝和挂饰可以站的格子。
  const data = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const i = row * size + col;
      if (bits[i] && !reserved[i]) data.push({ row, col });
    }
  }

  return {
    size,
    version: qr.version,
    boardCells: size + QUIET_ZONE * 2,
    bits,
    reserved,
    finder,
    data,
  };
}
