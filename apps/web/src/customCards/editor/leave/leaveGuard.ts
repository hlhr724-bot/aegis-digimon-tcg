type BlockLeave = (leave: () => void) => void;

let blockLeave: BlockLeave | undefined;

export const leaveGuard = {
  set(next: BlockLeave | undefined): void {
    blockLeave = next;
  },
  run(leave: () => void): void {
    if (blockLeave) {
      blockLeave(leave);
      return;
    }
    leave();
  },
};
