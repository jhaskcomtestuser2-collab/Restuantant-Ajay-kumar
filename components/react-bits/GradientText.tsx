import type { CSSProperties, ReactNode } from "react";

type GradientTextProps = {
  children: ReactNode;
  className?: string;
  colors?: string[];
  animationSpeed?: number;
};

export default function GradientText({
  children,
  className = "",
  colors = ["#ffb25e", "#ff7a00", "#ffd29f", "#d95f00"],
  animationSpeed = 7,
}: GradientTextProps) {
  const palette = [...colors, colors[0]].join(", ");
  const style = {
    backgroundImage: `linear-gradient(90deg, ${palette})`,
    backgroundSize: "300% 100%",
    animationDuration: `${animationSpeed}s`,
  } satisfies CSSProperties;

  return (
    <span
      className={`react-bits-gradient-text bg-clip-text text-transparent ${className}`}
      style={style}
    >
      {children}
    </span>
  );
}
