export function Logo({ className }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden
    >
      <path
        d="M3 14 C3 8 4 5 5 4 L3 1 L6.5 4.5 C7.5 4.2 8.7 4 10 4
           C11.3 4 12.5 4.2 13.5 4.5 L17 1 L15 4 C16 5 17 8 17 14
           C17 16.5 13.5 18 10 18 C6.5 18 3 16.5 3 14Z"
        fill="currentColor"
      />
    </svg>
  );
}
