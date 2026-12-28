"use client";

import React from "react";

interface JadwalinLogoProps {
  variant?: "light" | "brand";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Stylized "j" with calendar accent on its left side (from Figma Jadwalin logo)
 */
export function JadwalinJMark({
  color = "#FFFFFF",
  size = 44,
  className = "",
}: {
  color?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size * 1.15}
      viewBox="0 0 48 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Calendar accent fused to the left of the J */}
      <rect
        x="6"
        y="16"
        width="16"
        height="15"
        rx="3.2"
        stroke={color}
        strokeWidth="2.8"
      />
      <line x1="6" y1="21.5" x2="22" y2="21.5" stroke={color} strokeWidth="2.4" />
      <line
        x1="10.5"
        y1="12.5"
        x2="10.5"
        y2="17"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <line
        x1="17.5"
        y1="12.5"
        x2="17.5"
        y2="17"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Main J stroke */}
      <path
        d="M 28 16 L 28 36 C 28 45.2 21.5 50 14.5 50 C 10.2 50 7.2 48.2 5.6 45.8"
        stroke={color}
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function JadwalinStar({
  size = 18,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 1.5C12 7.5 16.5 12 22.5 12C16.5 12 12 16.5 12 22.5C12 16.5 7.5 12 1.5 12C7.5 12 12 7.5 12 1.5Z"
        fill="#F5A623"
      />
    </svg>
  );
}

export function JadwalinLogo({
  variant = "brand",
  size = "md",
  className = "",
}: JadwalinLogoProps) {
  const isLight = variant === "light";
  const textColor = isLight
    ? "text-white"
    : "text-[#0D7A6F] dark:text-[#2DD4BF]";
  const markColor = isLight ? "#FFFFFF" : "currentColor";

  const dims =
    size === "sm"
      ? { j: 24, star: 11, text: "text-[22px]", starPos: "-top-1 left-[11px]" }
      : size === "lg"
      ? { j: 44, star: 19, text: "text-[42px]", starPos: "-top-2.5 left-[20px]" }
      : { j: 30, star: 14, text: "text-[28px]", starPos: "-top-1.5 left-[13px]" };

  return (
    <div
      className={`inline-flex items-center select-none ${textColor} ${className}`}
      aria-label="Jadwalin"
    >
      <div className="relative inline-flex items-center">
        <JadwalinStar
          size={dims.star}
          className={`absolute ${dims.starPos}`}
        />
        <JadwalinJMark color={markColor} size={dims.j} />
      </div>
      <span
        className={`${dims.text} font-extrabold tracking-[-0.03em] leading-none -ml-1.5`}
      >
        adwalin
      </span>
    </div>
  );
}
