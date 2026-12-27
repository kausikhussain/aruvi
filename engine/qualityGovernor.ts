/**
 * Adaptive Quality Governor
 * Tracks rolling frame durations and steps DPR smoothly down when frames run late,
 * never dropping below 1.0 so fabric threads stay legible.
 */
export class QualityGovernor {
  private dpr: number;
  private readonly maxDpr: number;
  private readonly minDpr = 1.0;
  private lateScore = 0;
  private onTimeStreak = 0;
  private readonly maxPixelBudget: number;

  constructor(maxPixelBudget = 2_400_000) {
    this.maxPixelBudget = maxPixelBudget;
    const native = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    this.maxDpr = Math.min(2, Math.max(1, native));
    this.dpr = this.maxDpr;
  }

  public recordFrame(durationMs: number): number {
    if (durationMs > 20.5) {
      this.lateScore += durationMs > 30 ? 2 : 1;
      this.onTimeStreak = 0;
      if (this.lateScore >= 12 && this.dpr > this.minDpr) {
        this.dpr = Math.max(this.minDpr, Number((this.dpr - 0.15).toFixed(2)));
        this.lateScore = 0;
      }
    } else if (durationMs < 15.5) {
      this.lateScore = Math.max(0, this.lateScore - 0.5);
      this.onTimeStreak += 1;
      if (this.onTimeStreak >= 180 && this.dpr < this.maxDpr) {
        this.dpr = Math.min(this.maxDpr, Number((this.dpr + 0.1).toFixed(2)));
        this.onTimeStreak = 0;
      }
    }
    return this.dpr;
  }

  public getEffectiveDpr(width: number, height: number): number {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    const budgetDpr = Math.sqrt(this.maxPixelBudget / (safeW * safeH));
    return Math.max(this.minDpr, Math.min(this.dpr, budgetDpr));
  }

  public getCurrentDpr(): number {
    return this.dpr;
  }
}
