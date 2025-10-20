class FoxAndChickensGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Make canvas responsive
        this.setupResponsiveCanvas();
        
        this.boardSize = Math.min(this.canvas.width, this.canvas.height) * 0.8;
        this.offset = 50;

        // Game state
        this.currentPlayer = 'chickens'; // 'chickens' or 'fox'
        this.gameOver = false;
        this.winner = null;

        // Board positions (13 intersection points)
        this.positions = this.createBoardPositions();
        this.connections = this.createConnections();

        // Initialize game pieces
        this.initializeGamePieces();

        // Interaction state
        this.selectedChicken = null;
        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };

        // Animation state
        this.animationId = null;

        this.setupEventListeners();
        this.startGameLoop();
        this.updateMessage("¡Nuevo juego iniciado! El zorro está posicionado aleatoriamente. ¡Mueve tus gallinas para atrapar al zorro!");
        
        // Resetear completamente la interfaz
        this.resetGameInterface();
    }
    
    setupResponsiveCanvas() {
        const container = this.canvas.parentElement;
        const containerPadding = window.innerWidth <= 480 ? 20 : 40;
        const containerWidth = container.clientWidth - containerPadding;
        
        // Calculate optimal size based on screen dimensions
        let maxSize;
        if (window.innerWidth <= 360) {
            maxSize = Math.min(containerWidth, window.innerHeight * 0.45, 280);
        } else if (window.innerWidth <= 480) {
            maxSize = Math.min(containerWidth, window.innerHeight * 0.5, 350);
        } else if (window.innerWidth <= 768) {
            maxSize = Math.min(containerWidth, window.innerHeight * 0.55, 450);
        } else {
            maxSize = Math.min(containerWidth, window.innerHeight * 0.6, 600);
        }
        
        // Ensure minimum playable size
        maxSize = Math.max(maxSize, 250);
        
        this.canvas.width = maxSize;
        this.canvas.height = maxSize;
        this.canvas.style.width = maxSize + 'px';
        this.canvas.style.height = maxSize + 'px';
        
        // Handle high DPI displays
        const dpr = window.devicePixelRatio || 1;
        if (dpr > 1) {
            this.canvas.width = maxSize * dpr;
            this.canvas.height = maxSize * dpr;
            this.canvas.style.width = maxSize + 'px';
            this.canvas.style.height = maxSize + 'px';
            this.ctx.scale(dpr, dpr);
        }
    }

    createBoardPositions() {
        const positions = [];
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const size = this.boardSize / 2;

        // Outer square positions (0-7)
        positions.push({ x: centerX - size, y: centerY - size }); // 0: top-left
        positions.push({ x: centerX, y: centerY - size });        // 1: top-center
        positions.push({ x: centerX + size, y: centerY - size }); // 2: top-right
        positions.push({ x: centerX + size, y: centerY });        // 3: right-center
        positions.push({ x: centerX + size, y: centerY + size }); // 4: bottom-right
        positions.push({ x: centerX, y: centerY + size });        // 5: bottom-center
        positions.push({ x: centerX - size, y: centerY + size }); // 6: bottom-left
        positions.push({ x: centerX - size, y: centerY });        // 7: left-center

        // Inner square positions (8-11)
        const innerSize = size * 0.5;
        positions.push({ x: centerX - innerSize, y: centerY - innerSize }); // 8: inner top-left
        positions.push({ x: centerX + innerSize, y: centerY - innerSize }); // 9: inner top-right
        positions.push({ x: centerX + innerSize, y: centerY + innerSize }); // 10: inner bottom-right
        positions.push({ x: centerX - innerSize, y: centerY + innerSize }); // 11: inner bottom-left

        // Center position (12)
        positions.push({ x: centerX, y: centerY }); // 12: center

        return positions;
    }

    initializeGamePieces() {
        // Place chickens on outer intersections (positions 0-7)
        const outerPositions = [0, 1, 2, 3, 4, 5, 6, 7];
        const selectedChickenPositions = this.shuffleArray([...outerPositions]).slice(0, 6);

        this.chickens = selectedChickenPositions.map(position => ({
            position: position,
            captured: false
        }));

        // Get all available positions for fox (not occupied by chickens)
        const occupiedPositions = new Set(selectedChickenPositions);
        const availablePositions = [];

        for (let i = 0; i < this.positions.length; i++) {
            if (!occupiedPositions.has(i)) {
                availablePositions.push(i);
            }
        }

        // Randomly select fox starting position
        const randomFoxPosition = availablePositions[Math.floor(Math.random() * availablePositions.length)];

        this.fox = {
            position: randomFoxPosition,
            captured: false,
            animating: false,
            animationStart: null,
            animationDuration: 300,
            fromPos: null,
            toPos: null,
            currentX: null,
            currentY: null
        };

        this.initializeFoxPosition();
    }

    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    initializeFoxPosition() {
        const foxPos = this.positions[this.fox.position];
        this.fox.currentX = foxPos.x;
        this.fox.currentY = foxPos.y;
    }

    startGameLoop() {
        const gameLoop = () => {
            this.update();
            this.draw();
            this.animationId = requestAnimationFrame(gameLoop);
        };
        gameLoop();
    }

    update() {
        if (this.fox.animating) {
            this.updateFoxAnimation();
        }
    }

    createConnections() {
        // Define which positions are connected to each other
        return {
            0: [1, 7, 8],           // top-left
            1: [0, 2, 12],          // top-center
            2: [1, 3, 9],           // top-right
            3: [2, 4, 12],          // right-center
            4: [3, 5, 10],          // bottom-right
            5: [4, 6, 12],          // bottom-center
            6: [5, 7, 11],          // bottom-left
            7: [6, 0, 12],          // left-center
            8: [0, 9, 11, 12],      // inner top-left
            9: [2, 8, 10, 12],      // inner top-right
            10: [4, 9, 11, 12],     // inner bottom-right
            11: [6, 8, 10, 12],     // inner bottom-left
            12: [1, 3, 5, 7, 8, 9, 10, 11] // center (fox starting position)
        };
    }

    setupEventListeners() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => this.handleStart(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleEnd(e));
        this.canvas.addEventListener('mouseleave', (e) => this.handleEnd(e));
        
        // Touch events
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.handleStart(e.touches[0]);
        });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.handleMove(e.touches[0]);
        });
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.handleEnd(e.changedTouches[0]);
        });
        this.canvas.addEventListener('touchcancel', (e) => {
            e.preventDefault();
            this.handleEnd(e.changedTouches[0]);
        });
        
        // Window resize handler
        window.addEventListener('resize', () => this.handleResize());
    }
    
    handleResize() {
        // Debounce resize events
        clearTimeout(this.resizeTimeout);
        this.resizeTimeout = setTimeout(() => {
            this.setupResponsiveCanvas();
            this.boardSize = Math.min(this.canvas.width, this.canvas.height) * 0.8;
            this.positions = this.createBoardPositions();
            this.initializeFoxPosition();
            this.draw();
        }, 250);
    }

    getEventPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    getPositionAt(x, y) {
        // Larger threshold for mobile devices
        const isMobile = window.innerWidth <= 768;
        const baseThreshold = this.canvas.width * (isMobile ? 0.06 : 0.04);
        const threshold = Math.max(baseThreshold, isMobile ? 25 : 20);
        
        for (let i = 0; i < this.positions.length; i++) {
            const pos = this.positions[i];
            const distance = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
            if (distance <= threshold) {
                return i;
            }
        }
        return -1;
    }

    getChickenAt(position) {
        return this.chickens.find(chicken =>
            !chicken.captured && chicken.position === position
        );
    }

    isPositionOccupied(position) {
        if (this.fox.position === position && !this.fox.captured) return true;
        return this.chickens.some(chicken =>
            !chicken.captured && chicken.position === position
        );
    }

    isValidMove(fromPos, toPos) {
        // Check if positions are connected
        if (!this.connections[fromPos].includes(toPos)) return false;
        // Check if destination is empty
        return !this.isPositionOccupied(toPos);
    }

    handleStart(e) {
        if (this.gameOver || this.currentPlayer !== 'chickens') return;

        const pos = this.getEventPos(e);
        const position = this.getPositionAt(pos.x, pos.y);

        if (position !== -1) {
            const chicken = this.getChickenAt(position);
            if (chicken) {
                this.selectedChicken = chicken;
                this.isDragging = true;
                const boardPos = this.positions[position];
                this.dragOffset = {
                    x: pos.x - boardPos.x,
                    y: pos.y - boardPos.y
                };
                this.updateMessage("¡Arrastra la gallina a un punto vacío adyacente!");
                
                // Haptic feedback for mobile devices
                if ('vibrate' in navigator) {
                    navigator.vibrate(50);
                }
            }
        }
    }

    handleMove(e) {
        if (!this.isDragging || !this.selectedChicken) return;

        const pos = this.getEventPos(e);
        this.selectedChicken.dragPos = {
            x: pos.x - this.dragOffset.x,
            y: pos.y - this.dragOffset.y
        };
    }

    handleEnd(e) {
        if (!this.isDragging || !this.selectedChicken) return;

        const pos = this.getEventPos(e);
        const targetPosition = this.getPositionAt(pos.x, pos.y);

        if (targetPosition !== -1 &&
            this.isValidMove(this.selectedChicken.position, targetPosition)) {
            // Valid move
            this.selectedChicken.position = targetPosition;
            this.updateMessage("¡Buen movimiento! Turno del zorro...");
            
            // Success haptic feedback
            if ('vibrate' in navigator) {
                navigator.vibrate([100, 50, 100]);
            }
            
            this.switchTurn();
        } else {
            this.updateMessage("¡Movimiento inválido! Intenta mover a un punto vacío adyacente.");
            
            // Error haptic feedback
            if ('vibrate' in navigator) {
                navigator.vibrate(200);
            }
        }

        // Reset drag state
        this.selectedChicken.dragPos = null;
        this.selectedChicken = null;
        this.isDragging = false;
    }

    switchTurn() {
        this.currentPlayer = this.currentPlayer === 'chickens' ? 'fox' : 'chickens';
        this.updateTurnIndicator();

        if (this.currentPlayer === 'fox') {
            setTimeout(() => this.foxTurn(), 500);
        } else {
            this.updateMessage("¡Tu turno! Mueve una gallina.");
        }

        this.checkGameEnd();
    }

    async foxTurn() {
        if (this.gameOver || this.fox.animating) return;

        // Check for jump moves first (prioritize captures)
        const jumpMoves = this.getFoxJumpMoves();

        if (jumpMoves.length > 0) {
            // Execute chain of jumps
            await this.executeJumpChain();
        } else {
            // No jumps available, make a normal move
            const normalMoves = this.getFoxNormalMoves();

            if (normalMoves.length === 0) {
                this.endGame('chickens');
                return;
            }

            const randomMove = normalMoves[Math.floor(Math.random() * normalMoves.length)];
            await this.animateFoxMove(randomMove);
        }

        this.switchTurn();
    }

    async executeJumpChain() {
        let hasMoreJumps = true;

        while (hasMoreJumps && !this.gameOver) {
            const jumpMoves = this.getFoxJumpMoves();

            if (jumpMoves.length > 0) {
                // Choose the best jump (or random if multiple)
                const jumpMove = jumpMoves[Math.floor(Math.random() * jumpMoves.length)];

                // Execute the jump with animation
                await this.animateFoxJump(jumpMove);

                // Remove the captured chicken immediately
                jumpMove.capturedChicken.captured = true;
                this.updateChickenCount();

                // Check if game ends after capture
                if (this.getAliveChickens().length === 0) {
                    this.endGame('fox');
                    return;
                }

                // Small delay between chained jumps for visual clarity
                await this.delay(200);
            } else {
                hasMoreJumps = false;
            }
        }
    }

    getFoxJumpMoves() {
        const jumpMoves = [];
        const foxPos = this.fox.position;

        for (const adjacentPos of this.connections[foxPos]) {
            const occupyingChicken = this.getChickenAt(adjacentPos);
            if (occupyingChicken && !occupyingChicken.captured) {
                const jumpPos = this.getJumpDestination(foxPos, adjacentPos);
                if (jumpPos !== -1 && !this.isPositionOccupied(jumpPos)) {
                    jumpMoves.push({
                        to: jumpPos,
                        over: adjacentPos,
                        capturedChicken: occupyingChicken
                    });
                }
            }
        }

        return jumpMoves;
    }

    getFoxNormalMoves() {
        const normalMoves = [];
        const foxPos = this.fox.position;

        for (const adjacentPos of this.connections[foxPos]) {
            if (!this.isPositionOccupied(adjacentPos)) {
                normalMoves.push({ to: adjacentPos });
            }
        }

        return normalMoves;
    }

    getJumpDestination(fromPos, overPos) {
        // Calculate the position beyond the jumped piece
        const from = this.positions[fromPos];
        const over = this.positions[overPos];

        const dx = over.x - from.x;
        const dy = over.y - from.y;

        const targetX = over.x + dx;
        const targetY = over.y + dy;

        // Find the closest position to the calculated target
        let closestPos = -1;
        let minDistance = Infinity;

        for (let i = 0; i < this.positions.length; i++) {
            const pos = this.positions[i];
            const distance = Math.sqrt((targetX - pos.x) ** 2 + (targetY - pos.y) ** 2);
            if (distance < minDistance && distance < 30) { // threshold for "close enough"
                minDistance = distance;
                closestPos = i;
            }
        }

        // Verify the jump destination is connected to the jumped-over position
        if (closestPos !== -1 && this.connections[overPos].includes(closestPos)) {
            return closestPos;
        }

        return -1;
    }

    async animateFoxMove(move) {
        return new Promise((resolve) => {
            const fromPos = this.positions[this.fox.position];
            const toPos = this.positions[move.to];

            this.fox.animating = true;
            this.fox.animationStart = Date.now();
            this.fox.fromPos = { x: fromPos.x, y: fromPos.y };
            this.fox.toPos = { x: toPos.x, y: toPos.y };

            const checkAnimation = () => {
                if (!this.fox.animating) {
                    this.fox.position = move.to;
                    this.updateMessage("El zorro se movió. ¡Tu turno!");
                    resolve();
                }
            };

            const animationCheck = setInterval(() => {
                if (!this.fox.animating) {
                    clearInterval(animationCheck);
                    checkAnimation();
                }
            }, 16);
        });
    }

    async animateFoxJump(jumpMove) {
        return new Promise((resolve) => {
            const fromPos = this.positions[this.fox.position];
            const toPos = this.positions[jumpMove.to];

            this.fox.animating = true;
            this.fox.animationStart = Date.now();
            this.fox.fromPos = { x: fromPos.x, y: fromPos.y };
            this.fox.toPos = { x: toPos.x, y: toPos.y };

            const checkAnimation = () => {
                if (!this.fox.animating) {
                    this.fox.position = jumpMove.to;
                    this.updateMessage(`¡El zorro saltó y capturó una gallina! ${this.getAliveChickens().length - 1} gallinas restantes.`);
                    resolve();
                }
            };

            const animationCheck = setInterval(() => {
                if (!this.fox.animating) {
                    clearInterval(animationCheck);
                    checkAnimation();
                }
            }, 16);
        });
    }

    updateFoxAnimation() {
        if (!this.fox.animating) return;

        const elapsed = Date.now() - this.fox.animationStart;
        const progress = Math.min(elapsed / this.fox.animationDuration, 1);

        // Smooth easing function
        const easeProgress = 1 - Math.pow(1 - progress, 3);

        this.fox.currentX = this.fox.fromPos.x + (this.fox.toPos.x - this.fox.fromPos.x) * easeProgress;
        this.fox.currentY = this.fox.fromPos.y + (this.fox.toPos.y - this.fox.fromPos.y) * easeProgress;

        if (progress >= 1) {
            this.fox.animating = false;
            this.fox.currentX = this.fox.toPos.x;
            this.fox.currentY = this.fox.toPos.y;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getAliveChickens() {
        return this.chickens.filter(chicken => !chicken.captured);
    }

    checkGameEnd() {
        const aliveChickens = this.getAliveChickens();

        // Fox wins if chickens left < 4 (can no longer trap fox) or all eliminated
        if (aliveChickens.length < 4) {
            this.endGame('fox');
            return;
        }

        // Chickens win if fox cannot move (completely trapped)
        if (this.currentPlayer === 'fox') {
            const jumpMoves = this.getFoxJumpMoves();
            const normalMoves = this.getFoxNormalMoves();
            if (jumpMoves.length === 0 && normalMoves.length === 0) {
                this.endGame('chickens');
                return;
            }
        }
    }

    endGame(winner) {
        this.gameOver = true;
        this.winner = winner;

        const messageEl = document.getElementById('game-message');
        const aliveChickens = this.getAliveChickens().length;

        if (winner === 'fox') {
            if (aliveChickens === 0) {
                messageEl.textContent = "🦊 ¡El Zorro Gana! ¡Todas las gallinas eliminadas!";
            } else {
                messageEl.textContent = `🦊 ¡El Zorro Gana! Solo ${aliveChickens} gallinas quedan - ¡no pueden atrapar al zorro!`;
            }
        } else {
            messageEl.textContent = "🐔 ¡Las Gallinas Ganan! ¡El zorro está completamente atrapado!";
        }
        messageEl.className = 'winner-message';

        document.getElementById('current-turn').textContent = 'Juego Terminado';
    }

    updateTurnIndicator() {
        const turnEl = document.getElementById('current-turn');
        if (this.currentPlayer === 'chickens') {
            turnEl.textContent = "🐔 Turno de las Gallinas";
        } else {
            turnEl.textContent = "🦊 Turno del Zorro";
        }
    }

    updateChickenCount() {
        const count = this.getAliveChickens().length;
        document.getElementById('chicken-count').textContent = count;
    }
    
    resetGameInterface() {
        // Resetear contador de gallinas
        this.updateChickenCount();
        
        // Resetear indicador de turno
        this.updateTurnIndicator();
        
        // Limpiar mensaje de victoria si existe
        const messageEl = document.getElementById('game-message');
        messageEl.className = '';
    }

    updateMessage(message) {
        document.getElementById('game-message').textContent = message;
        document.getElementById('game-message').className = '';
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.drawBoard();
        this.drawPieces();

        if (this.selectedChicken && this.isDragging) {
            this.drawValidMoves();
        }
    }

    cleanup() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    drawBoard() {
        this.ctx.strokeStyle = '#8B4513';
        this.ctx.lineWidth = Math.max(2, this.canvas.width * 0.005); // Responsive line width

        // Draw outer square
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const size = this.boardSize / 2;

        this.ctx.beginPath();
        this.ctx.rect(centerX - size, centerY - size, size * 2, size * 2);
        this.ctx.stroke();

        // Draw inner square
        const innerSize = size * 0.5;
        this.ctx.beginPath();
        this.ctx.rect(centerX - innerSize, centerY - innerSize, innerSize * 2, innerSize * 2);
        this.ctx.stroke();

        // Draw diagonals
        this.ctx.beginPath();
        this.ctx.moveTo(centerX - size, centerY - size);
        this.ctx.lineTo(centerX + size, centerY + size);
        this.ctx.moveTo(centerX + size, centerY - size);
        this.ctx.lineTo(centerX - size, centerY + size);
        this.ctx.stroke();

        // Draw cross lines
        this.ctx.beginPath();
        this.ctx.moveTo(centerX, centerY - size);
        this.ctx.lineTo(centerX, centerY + size);
        this.ctx.moveTo(centerX - size, centerY);
        this.ctx.lineTo(centerX + size, centerY);
        this.ctx.stroke();

        // Draw connection lines from center to inner corners
        this.ctx.beginPath();
        this.ctx.moveTo(centerX, centerY);
        this.ctx.lineTo(centerX - innerSize, centerY - innerSize);
        this.ctx.moveTo(centerX, centerY);
        this.ctx.lineTo(centerX + innerSize, centerY - innerSize);
        this.ctx.moveTo(centerX, centerY);
        this.ctx.lineTo(centerX + innerSize, centerY + innerSize);
        this.ctx.moveTo(centerX, centerY);
        this.ctx.lineTo(centerX - innerSize, centerY + innerSize);
        this.ctx.stroke();

        // Draw intersection points
        this.ctx.fillStyle = '#654321';
        const pointRadius = Math.max(2, this.canvas.width * 0.007); // Responsive point size
        for (const pos of this.positions) {
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, pointRadius, 0, 2 * Math.PI);
            this.ctx.fill();
        }
    }

    drawPieces() {
        // Draw fox
        if (!this.fox.captured) {
            let foxX, foxY;
            if (this.fox.animating) {
                foxX = this.fox.currentX;
                foxY = this.fox.currentY;
            } else {
                const foxPos = this.positions[this.fox.position];
                foxX = foxPos.x;
                foxY = foxPos.y;
            }
            this.drawFox(foxX, foxY);
        }

        // Draw chickens
        for (const chicken of this.chickens) {
            if (!chicken.captured) {
                let pos;
                if (chicken.dragPos && chicken === this.selectedChicken) {
                    pos = chicken.dragPos;
                } else {
                    pos = this.positions[chicken.position];
                }
                this.drawChicken(pos.x, pos.y, chicken === this.selectedChicken);
            }
        }
    }

    drawFox(x, y) {
        const size = this.canvas.width * 0.033; // Responsive size

        // Add glow effect when animating
        if (this.fox.animating) {
            this.ctx.shadowColor = '#FF6B35';
            this.ctx.shadowBlur = 15;
        }

        // Fox body (orange circle)
        this.ctx.fillStyle = '#FF6B35';
        this.ctx.beginPath();
        this.ctx.arc(x, y, size, 0, 2 * Math.PI);
        this.ctx.fill();

        // Fox outline
        this.ctx.strokeStyle = '#CC5500';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        // Reset shadow
        this.ctx.shadowBlur = 0;

        // Fox ears
        this.ctx.fillStyle = '#FF6B35';
        this.ctx.beginPath();
        this.ctx.moveTo(x - 12, y - 15);
        this.ctx.lineTo(x - 5, y - 25);
        this.ctx.lineTo(x - 2, y - 15);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.beginPath();
        this.ctx.moveTo(x + 2, y - 15);
        this.ctx.lineTo(x + 5, y - 25);
        this.ctx.lineTo(x + 12, y - 15);
        this.ctx.closePath();
        this.ctx.fill();

        // Fox eyes
        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(x - 6, y - 5, 3, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.beginPath();
        this.ctx.arc(x + 6, y - 5, 3, 0, 2 * Math.PI);
        this.ctx.fill();

        this.ctx.fillStyle = 'black';
        this.ctx.beginPath();
        this.ctx.arc(x - 6, y - 5, 1.5, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.beginPath();
        this.ctx.arc(x + 6, y - 5, 1.5, 0, 2 * Math.PI);
        this.ctx.fill();

        // Fox nose
        this.ctx.fillStyle = 'black';
        this.ctx.beginPath();
        this.ctx.arc(x, y + 2, 2, 0, 2 * Math.PI);
        this.ctx.fill();

        // Fox tail
        this.ctx.fillStyle = '#FF6B35';
        this.ctx.beginPath();
        this.ctx.arc(x + 25, y + 10, 8, 0, 2 * Math.PI);
        this.ctx.fill();
    }

    drawChicken(x, y, isSelected = false) {
        const size = this.canvas.width * 0.025; // Responsive size

        // Chicken body (white circle)
        this.ctx.fillStyle = isSelected ? '#F0F0F0' : 'white';
        this.ctx.beginPath();
        this.ctx.arc(x, y, size, 0, 2 * Math.PI);
        this.ctx.fill();

        // Chicken outline
        this.ctx.strokeStyle = isSelected ? '#FF6B35' : '#DDD';
        this.ctx.lineWidth = isSelected ? 3 : 2;
        this.ctx.stroke();

        // Chicken crest (red)
        this.ctx.fillStyle = '#DC143C';
        this.ctx.beginPath();
        this.ctx.moveTo(x - 8, y - 12);
        this.ctx.lineTo(x - 3, y - 20);
        this.ctx.lineTo(x + 3, y - 20);
        this.ctx.lineTo(x + 8, y - 12);
        this.ctx.lineTo(x, y - 15);
        this.ctx.closePath();
        this.ctx.fill();

        // Chicken eyes
        this.ctx.fillStyle = 'black';
        this.ctx.beginPath();
        this.ctx.arc(x - 4, y - 3, 1.5, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.beginPath();
        this.ctx.arc(x + 4, y - 3, 1.5, 0, 2 * Math.PI);
        this.ctx.fill();

        // Chicken beak
        this.ctx.fillStyle = '#FFA500';
        this.ctx.beginPath();
        this.ctx.moveTo(x, y + 2);
        this.ctx.lineTo(x - 3, y + 5);
        this.ctx.lineTo(x + 3, y + 5);
        this.ctx.closePath();
        this.ctx.fill();
    }

    drawValidMoves() {
        if (!this.selectedChicken) return;

        const currentPos = this.selectedChicken.position;
        this.ctx.fillStyle = 'rgba(76, 175, 80, 0.3)';
        this.ctx.strokeStyle = '#4CAF50';
        this.ctx.lineWidth = Math.max(2, this.canvas.width * 0.003);

        const radius = this.canvas.width * 0.033; // Responsive radius

        for (const adjacentPos of this.connections[currentPos]) {
            if (!this.isPositionOccupied(adjacentPos)) {
                const pos = this.positions[adjacentPos];
                this.ctx.beginPath();
                this.ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
                this.ctx.fill();
                this.ctx.stroke();
            }
        }
    }
}

// Game instance
let game;

function startGame() {
    if (game) {
        game.cleanup();
    }
    game = new FoxAndChickensGame();
    
    // Actualizar el contador de gallinas al iniciar nuevo juego
    if (game) {
        game.updateChickenCount();
    }
}

function restartGame() {
    // Feedback visual para el botón
    const btn = document.getElementById('restart-btn');
    const originalText = btn.textContent;
    btn.textContent = 'Iniciando...';
    btn.disabled = true;
    
    // Pequeña pausa para mostrar el feedback
    setTimeout(() => {
        startGame();
        btn.textContent = originalText;
        btn.disabled = false;
        
        // Haptic feedback para móviles
        if ('vibrate' in navigator) {
            navigator.vibrate(100);
        }
    }, 200);
}

// Start the game when page loads
window.addEventListener('load', startGame);