// Canvas setup
const canvas = document.getElementById('gameBoard');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextPiece');
const nextCtx = nextCanvas.getContext('2d');

// Game constants
const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30;
const COLORS = [
    null,
    '#FF0D72', // I - ピンク
    '#0DC2FF', // J - シアン
    '#0DFF72', // L - 緑
    '#F538FF', // O - マゼンタ
    '#FF8E0D', // S - オレンジ
    '#FFE138', // T - 黄色
    '#3877FF'  // Z - 青
];

// Tetromino shapes
const SHAPES = [
    [],
    [[1, 1, 1, 1]], // I
    [[1, 0, 0], [1, 1, 1]], // J
    [[0, 0, 1], [1, 1, 1]], // L
    [[1, 1], [1, 1]], // O
    [[0, 1, 1], [1, 1, 0]], // S
    [[0, 1, 0], [1, 1, 1]], // T
    [[1, 1, 0], [0, 1, 1]]  // Z
];

// Game state
let board = [];
let score = 0;
let lines = 0;
let level = 1;
let gameRunning = false;
let gamePaused = false;
let animationId = null;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

// Current and next pieces
let currentPiece = null;
let nextPiece = null;

// Initialize board
function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

// Piece class
class Piece {
    constructor(type) {
        this.type = type || Math.floor(Math.random() * 7) + 1;
        this.shape = SHAPES[this.type];
        this.color = COLORS[this.type];
        this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
        this.y = 0;
    }

    draw(context, offsetX = 0, offsetY = 0) {
        context.fillStyle = this.color;
        this.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const drawX = (this.x + x + offsetX) * BLOCK_SIZE;
                    const drawY = (this.y + y + offsetY) * BLOCK_SIZE;
                    context.fillStyle = this.color;
                    context.fillRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);
                    context.strokeStyle = '#000';
                    context.lineWidth = 2;
                    context.strokeRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);

                    // Add highlight effect
                    context.fillStyle = 'rgba(255, 255, 255, 0.3)';
                    context.fillRect(drawX, drawY, BLOCK_SIZE / 2, BLOCK_SIZE / 2);
                }
            });
        });
    }

    drawNext() {
        nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
        const offsetX = (nextCanvas.width / BLOCK_SIZE - this.shape[0].length) / 2;
        const offsetY = (nextCanvas.height / BLOCK_SIZE - this.shape.length) / 2;

        this.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const drawX = (x + offsetX) * BLOCK_SIZE;
                    const drawY = (y + offsetY) * BLOCK_SIZE;
                    nextCtx.fillStyle = this.color;
                    nextCtx.fillRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);
                    nextCtx.strokeStyle = '#000';
                    nextCtx.lineWidth = 2;
                    nextCtx.strokeRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);

                    // Add highlight effect
                    nextCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                    nextCtx.fillRect(drawX, drawY, BLOCK_SIZE / 2, BLOCK_SIZE / 2);
                }
            });
        });
    }

    move(dx, dy) {
        this.x += dx;
        this.y += dy;
    }

    rotate() {
        const rotated = this.shape[0].map((_, i) =>
            this.shape.map(row => row[i]).reverse()
        );

        const prevShape = this.shape;
        this.shape = rotated;

        // Wall kick - adjust position if rotation causes collision
        if (this.collides()) {
            // Try moving left or right
            this.x += 1;
            if (this.collides()) {
                this.x -= 2;
                if (this.collides()) {
                    this.x += 1;
                    this.shape = prevShape;
                }
            }
        }
    }

    collides() {
        return this.shape.some((row, dy) =>
            row.some((value, dx) => {
                if (value) {
                    const newX = this.x + dx;
                    const newY = this.y + dy;
                    return (
                        newX < 0 ||
                        newX >= COLS ||
                        newY >= ROWS ||
                        (newY >= 0 && board[newY][newX])
                    );
                }
                return false;
            })
        );
    }

    lock() {
        this.shape.forEach((row, dy) => {
            row.forEach((value, dx) => {
                if (value) {
                    const boardY = this.y + dy;
                    const boardX = this.x + dx;
                    if (boardY >= 0) {
                        board[boardY][boardX] = this.type;
                    }
                }
            });
        });
    }
}

// Draw board
function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= ROWS; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * BLOCK_SIZE);
        ctx.lineTo(COLS * BLOCK_SIZE, i * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let i = 0; i <= COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * BLOCK_SIZE, 0);
        ctx.lineTo(i * BLOCK_SIZE, ROWS * BLOCK_SIZE);
        ctx.stroke();
    }

    // Draw locked pieces
    board.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                ctx.fillStyle = COLORS[value];
                ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
                ctx.strokeStyle = '#000';
                ctx.lineWidth = 2;
                ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);

                // Add highlight effect
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE / 2, BLOCK_SIZE / 2);
            }
        });
    });

    // Draw current piece
    if (currentPiece) {
        currentPiece.draw(ctx);
    }
}

// Clear lines
function clearLines() {
    let linesCleared = 0;

    outer: for (let y = ROWS - 1; y >= 0; y--) {
        for (let x = 0; x < COLS; x++) {
            if (!board[y][x]) {
                continue outer;
            }
        }

        // Remove the line
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(0));
        linesCleared++;
        y++; // Check the same line again
    }

    if (linesCleared > 0) {
        lines += linesCleared;

        // Calculate score (Tetris scoring system)
        const points = [0, 40, 100, 300, 1200];
        score += points[linesCleared] * level;

        // Update level
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);

        updateDisplay();
    }
}

// Update display
function updateDisplay() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('lines').textContent = lines;
}

// Spawn new piece
function spawnPiece() {
    currentPiece = nextPiece || new Piece();
    nextPiece = new Piece();
    nextPiece.drawNext();

    if (currentPiece.collides()) {
        gameOver();
    }
}

// Move piece down
function drop() {
    currentPiece.move(0, 1);

    if (currentPiece.collides()) {
        currentPiece.move(0, -1);
        currentPiece.lock();
        clearLines();
        spawnPiece();
    }

    dropCounter = 0;
}

// Hard drop
function hardDrop() {
    while (!currentPiece.collides()) {
        currentPiece.move(0, 1);
        score += 2; // Bonus points for hard drop
    }
    currentPiece.move(0, -1);
    currentPiece.lock();
    clearLines();
    spawnPiece();
    updateDisplay();
}

// Game loop
function gameLoop(time = 0) {
    if (!gameRunning || gamePaused) {
        return;
    }

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;

    if (dropCounter > dropInterval) {
        drop();
    }

    drawBoard();
    animationId = requestAnimationFrame(gameLoop);
}

// Keyboard controls
document.addEventListener('keydown', (e) => {
    if (!gameRunning || gamePaused || !currentPiece) {
        if (e.key === 'p' || e.key === 'P') {
            togglePause();
        }
        return;
    }

    e.preventDefault();

    switch (e.key) {
        case 'ArrowLeft':
            currentPiece.move(-1, 0);
            if (currentPiece.collides()) {
                currentPiece.move(1, 0);
            }
            break;

        case 'ArrowRight':
            currentPiece.move(1, 0);
            if (currentPiece.collides()) {
                currentPiece.move(-1, 0);
            }
            break;

        case 'ArrowDown':
            drop();
            score += 1;
            updateDisplay();
            break;

        case 'ArrowUp':
        case ' ':
            currentPiece.rotate();
            break;

        case 'p':
        case 'P':
            togglePause();
            break;
    }

    drawBoard();
});

// Start game
function startGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    dropCounter = 0;
    lastTime = 0;
    gameRunning = true;
    gamePaused = false;

    document.getElementById('gameOver').classList.add('hidden');
    document.getElementById('startBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;

    nextPiece = new Piece();
    spawnPiece();
    updateDisplay();
    gameLoop();
}

// Pause game
function togglePause() {
    if (!gameRunning) return;

    gamePaused = !gamePaused;

    if (gamePaused) {
        document.getElementById('pauseBtn').textContent = '再開';
        cancelAnimationFrame(animationId);
    } else {
        document.getElementById('pauseBtn').textContent = '一時停止';
        lastTime = 0;
        dropCounter = 0;
        gameLoop();
    }
}

// Game over
function gameOver() {
    gameRunning = false;
    gamePaused = false;
    cancelAnimationFrame(animationId);

    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').classList.remove('hidden');
    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('pauseBtn').textContent = '一時停止';
}

// Event listeners
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', togglePause);
document.getElementById('restartBtn').addEventListener('click', startGame);

// Initialize
document.getElementById('pauseBtn').disabled = true;
updateDisplay();
drawBoard();
