const board = document.querySelector("#board");
const ctx = board.getContext("2d");
const scoreLabel = document.querySelector("#score");
const livesLabel = document.querySelector("#lives");
const statusLabel = document.querySelector("#status");
const action = document.querySelector("#action");

const { width, height } = board;
const radius = 8;
const beanImage = new Image();
beanImage.src = "./coffee-bean.png";
const paddle = { x: 0, y: height - 35, width: 70, height: 14 };
const ball = { x: 0, y: 0, vx: 0, vy: 0 };
const colors = ["#673820", "#784326", "#875032", "#945b39", "#a36a45", "#af7750"];
const bricks = colors.flatMap((color, row) =>
  Array.from({ length: 10 }, (_, column) => ({
    x: 30 + column * 75, y: 34 + row * 32,
    width: 65, height: 23, color, intact: true,
  }))
);

const keys = new Set();
let score;
let lives;
let state;

function parkBall() {
  ball.x = paddle.x + paddle.width / 2;
  ball.y = paddle.y - radius - 8;
}

function setState(next, message) {
  state = next;
  statusLabel.textContent = message;
  scoreLabel.textContent = score;
  livesLabel.textContent = lives;
  action.disabled = state === "playing";
  action.textContent = { ready: "Launch", playing: "In play", ended: "Play again" }[state];
}

function reset() {
  score = 0;
  lives = 3;
  for (const brick of bricks) brick.intact = true;
  paddle.x = (width - paddle.width) / 2;
  parkBall();
  setState("ready", "Ready to launch");
}

function launch() {
  if (state === "ended") {
    reset();
  } else if (state === "ready") {
    ball.vx = 175;
    ball.vy = -330;
    setState("playing", "Clear all 60 bricks");
  }
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function movePaddle(x) {
  paddle.x = clamp(x, 0, width - paddle.width);
  if (state === "ready") parkBall();
}

function update(dt) {
  const direction = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
  if (direction && state !== "ended") movePaddle(paddle.x + direction * 560 * dt);
  if (state !== "playing") return;

  const previousX = ball.x;
  const previousY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.x < radius || ball.x > width - radius) {
    ball.x = clamp(ball.x, radius, width - radius);
    ball.vx *= -1;
  }
  if (ball.y < radius) {
    ball.y = radius;
    ball.vy = Math.abs(ball.vy);
  }

  if (ball.vy > 0 && previousY + radius <= paddle.y &&
      ball.y + radius >= paddle.y &&
      ball.x + radius >= paddle.x && ball.x - radius <= paddle.x + paddle.width) {
    const offset = clamp((ball.x - paddle.x) / paddle.width * 2 - 1, -1, 1);
    const angle = offset * Math.PI / 3;
    const speed = Math.min(560, Math.hypot(ball.vx, ball.vy) + 10);
    ball.y = paddle.y - radius;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
  }

  for (const brick of bricks) {
    if (!brick.intact) continue;
    const nearX = clamp(ball.x, brick.x, brick.x + brick.width);
    const nearY = clamp(ball.y, brick.y, brick.y + brick.height);
    if (Math.hypot(ball.x - nearX, ball.y - nearY) > radius) continue;

    brick.intact = false;
    if (previousX + radius <= brick.x || previousX - radius >= brick.x + brick.width) {
      ball.vx *= -1;
    } else {
      ball.vy *= -1;
    }
    scoreLabel.textContent = ++score;
    if (score === bricks.length) setState("ended", "You cleared every brick!");
    break;
  }

  if (ball.y - radius > height) {
    lives--;
    if (lives === 0) {
      setState("ended", "Game over");
    } else {
      parkBall();
      setState("ready", "Ball lost. Launch again.");
    }
  }
}

function draw() {
  ctx.fillStyle = "#c8a88b";
  ctx.fillRect(0, 0, width, height);
  for (const brick of bricks) {
    if (!brick.intact) continue;
    ctx.fillStyle = brick.color;
    ctx.beginPath();
    ctx.roundRect(brick.x, brick.y, brick.width, brick.height, 4);
    ctx.fill();
    ctx.fillStyle = "#ffffff26";
    ctx.fillRect(brick.x + 5, brick.y + 3, brick.width - 10, 2);
  }
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 7);
  ctx.fill();
  if (beanImage.complete && beanImage.naturalWidth > 0) {
  const size = 24;
  const half = size / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    beanImage,
    Math.round(ball.x - half),
    Math.round(ball.y - half),
    size,
    size
  );
  ctx.restore();
} else {
    ctx.fillStyle = "#080706";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
}

let lastTime;
function frame(time) {
  const dt = Math.min((time - (lastTime ?? time)) / 1000, 0.05);
  lastTime = time;
  // Small steps keep the ball from skipping through thin bricks.
  const steps = Math.max(1, Math.ceil(dt * 240));
  for (let step = 0; step < steps; step++) update(dt / steps);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && event.target !== action) {
    event.preventDefault();
    if (!event.repeat) launch();
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    keys.add(event.key);
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key));
window.addEventListener("blur", () => keys.clear());
function moveWithPointer(event) {
  if (state === "ended") return;
  const bounds = board.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * width / bounds.width;
  movePaddle(x - paddle.width / 2);
}
board.addEventListener("pointermove", moveWithPointer);
board.addEventListener("pointerdown", (event) => {
  board.setPointerCapture(event.pointerId);
  moveWithPointer(event);
});
action.addEventListener("click", launch);

reset();
requestAnimationFrame(frame);
