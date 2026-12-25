import { logoPath, logoStrokeWidth } from "./logo.ts";

const paths = {
  pointer: "M4 3l16 10-7 1 4 7-3 1-4-7-5 5Z",
  pan: "M7 12V5a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v8q0 7-7 7h-1q-3 0-5-3L2 12q1-3 5 0Z",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  contract: "M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6",
  camera:
    "M3 6.5h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  logo: logoPath,
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  book: "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15",
  bag: "M8 5V3q0-1 4-1t4 1v2M8 5h8q4 0 4 6v10H4V11q0-6 4-6ZM7 21v-7h10v7M4 9h16m-8 0v2",
  scroll:
    "M6 4h12q3 0 3 5h-4M6 4q-3 0-3 4v9m3-13q3 0 3 5h-6m14 0v10q0 2-3 2H5q-3 0-3-4h11q0 4 2 4M8 13h6",
  history: "M3 5v5h5M3 10a9 9 0 1 1 2 8m7-11v5l4 2",
  rotateLeft: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
  rotateRight: "M21 4v6h-6m6 0a9 9 0 1 0-2 8",
  undo: "M9 5 3 11l6 6m-6-6h11q7 0 7 8",
  redo: "M15 5l6 6-6 6m6-6H10q-7 0-7 8",
  settings:
    "M10 2h4l.7 2.6 2 .9L19 4.2l2.4 3.5-1.7 2.1.3 2.2 2 1.6-1.4 4.1-2.8-.1-1.7 1.4-.4 2.4-4.1.6-1.4-2.2-2.1-.6L6 20.5l-3-3 1.2-2.4-.7-2.1L1.4 12l.7-4 2.5-.5L6 5.9l-.1-2.4L10 2Zm5.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0",
  magic:
    "m10 3 2.3 7L19 12l-6.7 2-2.3 7-2.2-7L1 12l6.8-2L10 3ZM19 1v6m-3-3h6m-2 12v5m-2.5-2.5h5",
  down: "m6 9 6 6 6-6",
  right: "m9 6 6 6-6 6",
  check: "m4 12 5 5L20 6",
  close: "M6 6l12 12M18 6 6 18",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  heart: "M12 21 3.7 13C-2 6.2 6.8-1 12 6c5.2-7 14 0 8.3 7Z",
  sword:
    "M3 2l4 1 12 13-3 3L3 6 3 2Zm11 18 6-6m-2.5 3.5L22 22M4 14l6 6m-3.5-2.5L2 22M14 8l4-5 4-1-1 4-4 5M7 15l2-2",
  plus: "M12 4v16M4 12h16",
  minus: "M4 12h16",
  shield: "M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3Z",
  cross: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7Z",
  eye: "M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  will: "M12 21C5 20 2 14 3 10q7 1 9 11Zm0 0q2-10 9-11c1 4-2 10-9 11Zm-4-9q0-5 4-10 4 5 4 10",
  wing: "M2 20 9 8Q12 3 22 3l-4 5H11m7 0-4 5H8m6 0-4 5H6",
  fort: "M3 7 12 2l9 5H3Zm1 14h16M6 10v8m4-8v8m4-8v8m4-8v8",
  star: "m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z",
  gem: "m12 1 8 11-8 11-8-11Z",
  layers: "m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  ghost: "M4 21V10a8 8 0 0 1 16 0v11l-4-3-4 3-4-3-4 3Zm5-11v2m6-2v2",
  edit: "M4 15 16 3l5 5L9 20l-6 1ZM14 5l5 5",
  users:
    "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2q0-4 7-4t7 4v2M17 4q6 4 0 8m2 4q3 0 3 5",
  upload: "M3 15v6h18v-6M12 3v13M6 9l6-6 6 6",
  download: "M3 15v6h18v-6M12 3v13m-6-6 6 6 6-6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-5-5-3 7-7 3 3-7Z",
};
export type IconName = keyof typeof paths;
export function Icon({
  name,
  size = 19,
  fill = false,
}: {
  name: IconName;
  size?: number;
  fill?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={fill ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "logo" ? logoStrokeWidth : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
