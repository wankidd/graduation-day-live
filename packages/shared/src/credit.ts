export type DegradeStep = 0 | 1 | 2 | 3;

export class CreditGuard {
  used = 0;
  restCalls = 0;
  wsMessages = 0;
  private window: number[] = [];

  constructor(
    public budget: number,
    public rpmLimit: number,
  ) {}

  wsMessage(): void {
    this.wsMessages += 1;
    this.used = roundCredits(this.used + 0.1);
  }

  restSuccess(): void {
    this.restCalls += 1;
    this.used = roundCredits(this.used + 1);
  }

  restAttempt(): boolean {
    this.prune();
    const cap = Math.floor(this.rpmLimit * 0.8);
    if (this.window.length >= cap) return false;
    this.noteRpm();
    return true;
  }

  degrade(): DegradeStep {
    if (this.budget <= 0) return 0;
    const pct = this.used / this.budget;
    if (pct >= 1) return 3;
    if (pct >= 0.95) return 2;
    if (pct >= 0.8) return 1;
    return 0;
  }

  spotlightMax(configured: number): number {
    const d = this.degrade();
    if (d >= 1) return 1;
    return configured;
  }

  allowNewWatch(): boolean {
    return this.degrade() < 3;
  }

  pollMultiplier(): number {
    return this.degrade() >= 2 ? 2 : 1;
  }

  dropTradeForNonSpotlight(): boolean {
    return this.degrade() >= 1;
  }

  snapshot(): { used: number; budget: number; degrade: DegradeStep } {
    return { used: this.used, budget: this.budget, degrade: this.degrade() };
  }

  private noteRpm(): void {
    this.window.push(Date.now());
    this.prune();
  }

  private prune(): void {
    const cut = Date.now() - 60_000;
    this.window = this.window.filter((t) => t >= cut);
  }
}

function roundCredits(n: number): number {
  return Math.round(n * 10) / 10;
}
