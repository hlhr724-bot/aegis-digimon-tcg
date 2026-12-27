import { ClawSlash } from "./piece";
import type { SecurityDuelFace } from "./measureSecurityDuel";

export function AttackerClaw({ face }: { face: SecurityDuelFace }) {
  return (
    <span
      className="battle-attacker-claw"
      aria-hidden="true"
      style={{
        left: face.x - face.width / 2,
        top: face.y - face.height / 2,
        width: face.width,
        height: face.height,
        rotate: `${face.angle}deg`,
      }}
    >
      <ClawSlash />
    </span>
  );
}
