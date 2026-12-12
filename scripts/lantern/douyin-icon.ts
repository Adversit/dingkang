// Douyin mandatory rewarded-video indicator, 38 × 28. Path from the official
// template https://sf1-cdn-tos.douyinstatic.com/obj/microapp/frontend/docs/images/microapp.pdf
// SHA256 3be360a5f3688ff59953d9e5b714ca7cf4a610b0bbbc89e92a33a8576f7c1023
export function drawAdIcon(ctx: CanvasRenderingContext2D, x: number, y: number, height: number) {
  ctx.save();
  ctx.translate(x, y + height);
  ctx.scale(height / 28, -height / 28);
  ctx.beginPath();
  ctx.moveTo(0, 22.790697);
  ctx.bezierCurveTo(0, 25.667715, 2.306872, 28, 5.152542, 28);
  ctx.lineTo(25.118643, 28);
  ctx.bezierCurveTo(27.964314, 28, 30.271185, 25.667715, 30.271185, 22.790697);
  ctx.lineTo(30.271185, 21.971283);
  ctx.bezierCurveTo(30.271185, 21.510889, 30.735935, 21.195894, 31.163574, 21.366449);
  ctx.lineTo(34.478329, 22.688473);
  ctx.bezierCurveTo(36.168919, 23.362732, 38, 22.102938, 38, 20.265535);
  ctx.lineTo(38, 7.788822);
  ctx.bezierCurveTo(38, 5.936855, 36.142109, 4.676512, 34.447056, 5.378595);
  ctx.lineTo(31.17153, 6.73531);
  ctx.bezierCurveTo(30.742785, 6.912895, 30.271185, 6.597778, 30.271185, 6.133711);
  ctx.lineTo(30.271185, 5.209301);
  ctx.bezierCurveTo(30.271185, 2.332283, 27.964314, 0, 25.118643, 0);
  ctx.lineTo(5.152542, 0);
  ctx.bezierCurveTo(2.306871, 0, 0, 2.332283, 0, 5.209301);
  ctx.closePath();
  ctx.moveTo(20.621685, 11.820709);
  ctx.bezierCurveTo(22.204817, 12.847475, 22.204819, 15.164505, 20.621687, 16.191273);
  ctx.lineTo(14.970669, 19.856339);
  ctx.bezierCurveTo(13.237776, 20.980234, 10.948714, 19.736496, 10.948714, 17.671053);
  ctx.lineTo(10.948714, 10.340927);
  ctx.bezierCurveTo(10.948714, 8.275482, 13.237773, 7.031748, 14.970665, 8.155643);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
