import { Snowflake } from "lucide-react";
import type { SnowMode } from "@/types/jadwalin";
import styles from "./HeaderSnow.module.css";

// Stable positions and negative delays keep the scene continuous across clock updates.
const particles = Array.from({ length: 23 }, (_, i) => {
  const crystal = i % 4 === 0;
  const duration = 8 + (i * 13 % 17) / 2;
  return {
    crystal,
    size: crystal ? 10 + (i % 5) : 2 + (i % 4),
    style: {
      left: `${2 + (i * 41 % 96)}%`,
      opacity: 0.24 + (i * 7 % 31) / 100,
      animationDuration: `${duration}s`,
      animationDelay: `-${duration * ((i * 17 + 5) % 23) / 23}s`,
    },
  };
});

export function HeaderSnow({ mode, now }: { mode: SnowMode; now: Date }) {
  const inSeason = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 10);
  if (mode === "off" || (mode === "auto" && !inSeason)) return null;

  return (
    <div aria-hidden="true" className={styles.snow}>
      {particles.map(({ style, crystal, size }, i) => (
        <span key={i} style={style}>
          {crystal ? <Snowflake size={size} strokeWidth={1.8} /> : (
            <i className="block rounded-full bg-white" style={{ width: size, height: size }} />
          )}
        </span>
      ))}
    </div>
  );
}
