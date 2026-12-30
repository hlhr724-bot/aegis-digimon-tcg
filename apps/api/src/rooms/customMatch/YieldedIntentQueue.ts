type Params = { isYielding: () => boolean };

export class YieldedIntentQueue {
  readonly #isYielding: () => boolean;
  readonly #waiting: (() => void)[] = [];

  constructor({ isYielding }: Params) {
    this.#isYielding = isYielding;
  }

  defer(run: () => void): boolean {
    if (this.#waiting.length === 0 && !this.#isYielding()) {
      return false;
    }
    this.#waiting.push(run);
    if (this.#waiting.length === 1) {
      this.#schedule();
    }
    return true;
  }

  #schedule(): void {
    setImmediate(() => this.#flush());
  }

  #flush(): void {
    try {
      while (this.#waiting.length > 0 && !this.#isYielding()) {
        this.#waiting.shift()!();
      }
    } finally {
      if (this.#waiting.length > 0) {
        this.#schedule();
      }
    }
  }
}
