import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig';
import { ScoreManager } from '../managers/scoreManager';

export class GameScene extends Phaser.Scene {
  private ball!: Phaser.GameObjects.Arc;
  private paddle!: Phaser.GameObjects.Rectangle;
  private ballBody!: Phaser.Physics.Arcade.Body;
  private paddleBody!: Phaser.Physics.Arcade.StaticBody;
  private blocks!: Phaser.GameObjects.Group;

  private score = 0;
  private scoreText!: Phaser.GameObjects.Text;
  private elapsedText!: Phaser.GameObjects.Text;
  private isGameOver = false;
  private isStarted = false;

  private startBg!: Phaser.GameObjects.Rectangle;
  private startText!: Phaser.GameObjects.Text;

  private elapsedSec = 0;
  private speedBoosted1 = false;
  private speedBoosted2 = false;
  private speedBoosted3 = false;
  private speedBoosted4 = false;

  private scoreManager = new ScoreManager();

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const isMobile = H > W;
    const ballRadius   = isMobile ? GAME_CONFIG.BALL_RADIUS_MOBILE    : GAME_CONFIG.BALL_RADIUS;
    const paddleHeight = isMobile ? GAME_CONFIG.PADDLE_HEIGHT_MOBILE   : GAME_CONFIG.PADDLE_HEIGHT;
    const paddleYOff   = isMobile ? GAME_CONFIG.PADDLE_Y_OFFSET_MOBILE : GAME_CONFIG.PADDLE_Y_OFFSET;

    // 背景
    this.add.rectangle(W / 2, H / 2, W, H, GAME_CONFIG.BACKGROUND_COLOR);

    // ブロック
    this.createBlocks();

    // パドル
    const paddleY = H - paddleYOff;
    this.paddle = this.add.rectangle(W / 2, paddleY, GAME_CONFIG.PADDLE_WIDTH, paddleHeight, 0xffffff);
    this.physics.add.existing(this.paddle, true);
    this.paddleBody = this.paddle.body as Phaser.Physics.Arcade.StaticBody;

    // ボール
    this.ball = this.add.circle(W / 2, H / 2, ballRadius, 0xffffff);
    this.physics.add.existing(this.ball);
    this.ballBody = this.ball.body as Phaser.Physics.Arcade.Body;
    this.ballBody.setCollideWorldBounds(true);
    this.ballBody.setBounce(1, 1);
    this.ballBody.setCircle(ballRadius);

    // 物理境界 (下辺はゲームオーバー判定のため世界の境界に含めない)
    this.physics.world.setBoundsCollision(true, true, true, false);

    // ボールとブロックの衝突
    this.physics.add.collider(this.ball, this.blocks, (_ball, block) => {
      if (!(block as Phaser.GameObjects.Rectangle).active) return;
      (block as Phaser.GameObjects.Rectangle).destroy();
      this.score++;
      this.scoreText.setText(`スコア: ${this.score}`);
    });

    // スコア表示
    this.scoreText = this.add.text(W / 2, 20, 'スコア: 0', {
      fontSize: '20px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
    }).setOrigin(0.5, 0);

    // けいか時間表示
    this.elapsedText = this.add.text(16, 16, 'けいか時間: 0びょう', {
      fontSize: '18px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
    }).setOrigin(0, 0);

    // 入力
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerdown', this.onPointerMove, this);

    // STARTボタン表示
    this.showStartButton();
  }

  private createBlocks(): void {
    const W = this.scale.width;
    const { BLOCK_ROWS, BLOCK_COLS, BLOCK_PADDING, BLOCK_TOP_OFFSET,
            BLOCK_HEIGHT, BLOCK_COLOR, BLOCK_STROKE_COLOR, BLOCK_STROKE_WIDTH } = GAME_CONFIG;

    const blockW = (W - BLOCK_PADDING * (BLOCK_COLS + 1)) / BLOCK_COLS;

    this.blocks = this.add.group();

    for (let row = 0; row < BLOCK_ROWS; row++) {
      for (let col = 0; col < BLOCK_COLS; col++) {
        const x = BLOCK_PADDING + col * (blockW + BLOCK_PADDING) + blockW / 2;
        const y = BLOCK_TOP_OFFSET + row * (BLOCK_HEIGHT + BLOCK_PADDING) + BLOCK_HEIGHT / 2;

        const block = this.add.rectangle(x, y, blockW, BLOCK_HEIGHT, BLOCK_COLOR);
        block.setStrokeStyle(BLOCK_STROKE_WIDTH, BLOCK_STROKE_COLOR);
        this.physics.add.existing(block, true);
        this.blocks.add(block);
      }
    }
  }

  private showStartButton(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const centerX = W / 2;
    const centerY = H / 2;

    // タイトル
    this.add.text(centerX, centerY - 80, 'ピンポンゲーム', {
      fontSize: '36px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(12);

    // ベストスコア
    const best = this.scoreManager.getBestScore();
    this.add.text(centerX, centerY - 25, `ベストスコア：${best}`, {
      fontSize: '22px',
      color: '#ffdd44',
      fontFamily: 'sans-serif',
    }).setOrigin(0.5).setDepth(12);

    // STARTボタン
    this.startBg = this.add.rectangle(centerX, centerY + 40, 200, 50, 0x4488ff)
      .setDepth(11)
      .setInteractive({ useHandCursor: true });

    this.startText = this.add.text(centerX, centerY + 40, 'START', {
      fontSize: '22px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(12);

    this.startBg.on('pointerdown', () => {
      this.startBg.destroy();
      this.startText.destroy();
      this.launchBall();
    });
  }

  private launchBall(): void {
    this.isStarted = true;
    this.elapsedSec = 0;
    this.speedBoosted1 = false;
    this.speedBoosted2 = false;
    this.speedBoosted3 = false;
    this.speedBoosted4 = false;

    const angle = Phaser.Math.Between(200, 340); // 上方向に飛ぶ角度
    const rad = Phaser.Math.DegToRad(angle);
    const speed = GAME_CONFIG.BALL_SPEED;
    this.ballBody.setVelocity(Math.cos(rad) * speed, Math.sin(rad) * speed);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.isGameOver) return;
    const halfW = GAME_CONFIG.PADDLE_WIDTH / 2;
    const x = Phaser.Math.Clamp(pointer.x, halfW, this.scale.width - halfW);
    this.paddle.setX(x);
    this.paddleBody.reset(x, this.paddle.y);
  }

  update(_time: number, delta: number): void {
    if (!this.isStarted || this.isGameOver) return;

    // 経過秒数を加算し、30秒・60秒・90秒・120秒でスピードアップ
    this.elapsedSec += delta / 1000;
    this.elapsedText.setText(`けいか時間: ${Math.floor(this.elapsedSec)}びょう`);
    if (!this.speedBoosted1 && this.elapsedSec >= GAME_CONFIG.SPEED_BOOST_SEC_1) {
      this.speedBoosted1 = true;
      this.applySpeedBoost(GAME_CONFIG.SPEED_BOOST_MULTIPLIER_1);
    }
    if (!this.speedBoosted2 && this.elapsedSec >= GAME_CONFIG.SPEED_BOOST_SEC_2) {
      this.speedBoosted2 = true;
      this.applySpeedBoost(GAME_CONFIG.SPEED_BOOST_MULTIPLIER_2);
    }
    if (!this.speedBoosted3 && this.elapsedSec >= GAME_CONFIG.SPEED_BOOST_SEC_3) {
      this.speedBoosted3 = true;
      this.applySpeedBoost(GAME_CONFIG.SPEED_BOOST_MULTIPLIER_3);
    }
    if (!this.speedBoosted4 && this.elapsedSec >= GAME_CONFIG.SPEED_BOOST_SEC_4) {
      this.speedBoosted4 = true;
      this.applySpeedBoost(GAME_CONFIG.SPEED_BOOST_MULTIPLIER_4);
    }

    // ボールとパドルの衝突
    this.physics.overlap(this.ball, this.paddle, this.onBallHitPaddle, undefined, this);

    // ボールが画面下部を超えたらゲームオーバー
    if (this.ball.y > this.scale.height + GAME_CONFIG.BALL_RADIUS) {
      this.triggerGameOver();
    }
  }

  private applySpeedBoost(multiplier: number): void {
    const vx = this.ballBody.velocity.x;
    const vy = this.ballBody.velocity.y;
    const currentSpeed = Math.sqrt(vx * vx + vy * vy);
    // 元の速度（BALL_SPEED）を基準に倍率を適用
    const targetSpeed = GAME_CONFIG.BALL_SPEED * multiplier;
    const ratio = targetSpeed / currentSpeed;
    this.ballBody.setVelocity(vx * ratio, vy * ratio);
  }

  private onBallHitPaddle(): void {
    const ballBody = this.ballBody;

    // パドルの中心からのオフセットでX方向の反射角を調整
    const hitOffset = (this.ball.x - this.paddle.x) / (GAME_CONFIG.PADDLE_WIDTH / 2);
    const bounceAngleDeg = hitOffset * 60; // 最大±60度
    const speed = Math.sqrt(ballBody.velocity.x ** 2 + ballBody.velocity.y ** 2);

    const rad = Phaser.Math.DegToRad(-90 + bounceAngleDeg); // 上方向ベース
    ballBody.setVelocity(Math.cos(rad) * speed, Math.sin(rad) * speed);

    // スコア加算
    this.score++;
    this.scoreText.setText(`スコア: ${this.score}`);
  }

  private triggerGameOver(): void {
    this.isGameOver = true;
    this.ballBody.setVelocity(0, 0);

    // ベストスコア更新
    const isNewBest = this.scoreManager.updateBestScore(this.score);

    const W = this.scale.width;
    const H = this.scale.height;

    // 暗転オーバーレイ
    const overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6);
    overlay.setDepth(10);

    // ゲームオーバーテキスト
    this.add.text(W / 2, H / 2 - 60, 'GAME OVER', {
      fontSize: '48px',
      color: '#ff4444',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    this.add.text(W / 2, H / 2, `スコア: ${this.score}`, {
      fontSize: '28px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
    }).setOrigin(0.5).setDepth(11);

    // ベストスコア更新時はメッセージ表示
    if (isNewBest) {
      this.add.text(W / 2, H / 2 + 38, 'ベストスコア更新！', {
        fontSize: '20px',
        color: '#ffdd44',
        fontFamily: 'sans-serif',
      }).setOrigin(0.5).setDepth(11);
    }

    // リトライボタン
    const retryBg = this.add.rectangle(W / 2, H / 2 + 80, 200, 50, 0x4488ff).setDepth(11).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, H / 2 + 80, 'もう一度', {
      fontSize: '22px',
      color: '#ffffff',
      fontFamily: 'sans-serif',
    }).setOrigin(0.5).setDepth(12);

    retryBg.on('pointerdown', () => {
      this.scene.restart();
    });
  }
}
