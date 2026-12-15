import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: string | number;
  title?: string;
};

function base({ size = "1em", title, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    xmlns: "http://www.w3.org/2000/svg",
    role: "img",
    "aria-label": title,
    ...props,
  };
}

/** Omarchy — custom logo (Hyprland-based Arch desktop). */
export function OmarchyIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Omarchy</title>
      <path d="M0 0v24h12.8v-3.2h8V3.2h-3.2v1.6h1.6v14.4H4.8V4.8h8V1.6h9.6v20.8h-8V24H24V0Zm1.6 1.6h9.6v1.6h-8v8H1.6Zm0 11.2h1.6v8h8v1.6H1.6Z" />
    </svg>
  );
}

/** Cursor — AI code editor. */
export function CursorIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Cursor</title>
      <path d="M11.925 24l10.425-6-10.425-6L1.5 18l10.425 6z" fillOpacity="0.5" />
      <path d="M22.35 18V6L11.925 0v12l10.425 6z" />
      <path d="M11.925 0L1.5 6v12l10.425-6V0z" fillOpacity="0.75" />
    </svg>
  );
}

/** OpenCode — open-source AI coding agent. */
export function OpencodeIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>OpenCode</title>
      <path d="M22 24H2V0h20zM17 4.8H7v14.4h10z" />
    </svg>
  );
}

/** Pi — AI coding assistant by Inflection. */
export function PiIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Pi</title>
      <path d="M0 0v24h6v-6h6v-6H6V6h6v6h6V0Zm18 12v12h6V12Z" />
    </svg>
  );
}

/** Claude Code — Anthropic's CLI coding agent. */
export function ClaudeCodeIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Claude Code</title>
      <path d="M3 3h4l5 12 5-12h4L14 21h-2L3 3z" />
    </svg>
  );
}

/** Helium Browser — lightweight browser. */
export function HeliumIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Helium Browser</title>
      <path d="M14.3081 22.2984 12 24l-2.3081-1.7016 1.0489-8.1189-6.5174 4.9661L1.5938 18l.321-2.8467L9.4808 12l-7.566-3.1533L1.5938 6l2.6296-1.1456 6.5174 4.9661-1.049-8.119L12 0l2.3081 1.7016-1.0488 8.1189 6.5173-4.9661L22.4062 6l-.321 2.8467L14.5192 12l7.566 3.1533.321 2.8467-2.6296 1.1456-6.5173-4.9661z" />
    </svg>
  );
}

/** shadcn/ui — React component library. */
export function ShadcnIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>shadcn/ui</title>
      <path d="M22.219 11.784 11.784 22.219c-.407.407-.407 1.068 0 1.476.407.407 1.068.407 1.476 0L23.695 13.26c.407-.408.407-1.069 0-1.476-.408-.407-1.069-.407-1.476 0ZM20.132.305.305 20.132c-.407.407-.407 1.068 0 1.476.408.407 1.069.407 1.476 0L21.608 1.781c.407-.407.407-1.068 0-1.476-.408-.407-1.069-.407-1.476 0Z" />
    </svg>
  );
}

/** Ghostty — terminal emulator. */
export function GhosttyIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Ghostty</title>
      <path d="M12 0C6.7 0 2.4 4.3 2.4 9.6v11.146c0 1.772 1.45 3.267 3.222 3.254a3.18 3.18 0 0 0 1.955-.686 1.96 1.96 0 0 1 2.444 0 3.18 3.18 0 0 0 1.976.686c.75 0 1.436-.257 1.98-.686.715-.563 1.71-.587 2.419-.018.59.476 1.355.743 2.182.699 1.705-.094 3.022-1.537 3.022-3.244V9.601C21.6 4.3 17.302 0 12 0M6.069 6.562a1 1 0 0 1 .46.131l3.578 2.065v.002a.974.974 0 0 1 0 1.687L6.53 12.512a.975.975 0 0 1-.976-1.687L7.67 9.602 5.553 8.38a.975.975 0 0 1 .515-1.818m7.438 2.063h4.7a.975.975 0 1 1 0 1.95h-4.7a.975.975 0 0 1 0-1.95" />
    </svg>
  );
}

/** Kitty — terminal emulator (cat silhouette). */
export function KittyIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Kitty</title>
      <path d="M6 2c-.5 0-1 .5-1 1v5c0 .5-.5 1-1 1H2c-.5 0-1 .5-1 1v8c0 .5.5 1 1 1h20c.5 0 1-.5 1-1v-8c0-.5-.5-1-1-1h-2c-.5 0-1-.5-1-1V3c0-.5-.5-1-1-1s-1 .5-1 1v4c0 .5-.5 1-1 1h-6c-.5 0-1-.5-1-1V3c0-.5-.5-1-1-1zM8 14a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z" />
    </svg>
  );
}

/** Hyprland — Wayland compositor. */
export function HyprlandIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Hyprland</title>
      <path d="M13.0998.001c.071.0753.1162.1116.1476.1576.5693.8424 1.13 1.691 1.7078 2.5277.3326.4816.6866.9486 1.0416 1.4141.3433.451.7058.8869 1.0494 1.3378.3975.5215.8003 1.0402 1.1696 1.5813.473.6933.9496 1.388 1.3588 2.1188.348.6213.626 1.285.8919 1.9477.1882.4691.3144.9646.4491 1.4537.0624.2267.0799.4659.1163.6994.0449.2858.1211.5717.1258.8583.0125.7465.0773 1.4954-.0528 2.2386-.1433.8195-.3832 1.6041-.74 2.3609-.3607.7646-.7978 1.4708-1.3328 2.1241-.4848.5921-1.054 1.0812-1.6697 1.5296-.452.329-.93.6085-1.4387.8306-.4577.1996-.9293.3597-1.4148.4951-1.0961.3052-2.2076.3722-3.3269.2934-.6747-.0474-1.3574-.1301-2-.3729-.5284-.1996-1.0606-.3967-1.5657-.6462-.3988-.1968-.781-.4435-1.131-.7183-.4591-.3604-.9097-.7418-1.3072-1.167-.356-.3808-.6644-.8153-.941-1.2587-.2916-.468-.5486-.9629-.7693-1.4687-.2385-.546-.3925-1.121-.518-1.71-.1953-.9164-.1322-1.8336-.0923-2.748.0229-.525.1615-1.0504.2945-1.5634.14-.541.3094-1.0786.5147-1.5983.2057-.5205.4445-1.0324.718-1.5204.3432-.6124.7218-1.2066 1.1121-1.7905.3543-.5304.7372-1.0423 1.1218-1.5513.3098-.41.6477-.7988.9614-1.206.3172-.4116.6224-.8326.9293-1.2522.3247-.4441.652-.8865.9656-1.3385.3979-.5728.781-1.156 1.1753-1.7314.0563-.0823.1383-.1475.2082-.2206.0139.0078.0278.0157.042.0235.003.0631.0082.1262.0082.1893.0004.9386.0053 1.8771-.006 2.8157-.0019.1376-.0578.2905-.1327.4085-.303.4795-.6127.9553-.9403 1.4184-.3105.4388-.6459.8601-.9703 1.289-.2673.3532-.5336.7068-.8027 1.0587-.1868.2441-.3829.4812-.5654.7286-.2552.3465-.5115.6933-.7496 1.0515-.2873.432-.57.8684-.828 1.3179-.1847.3215-.3302.6662-.4845 1.0041-.0856.1875-.1644.3793-.2267.5754-.1105.3479-.199.7026-.3094 1.0505-.3109.9774-.245 1.983-.1754 2.9764.0353.5044.2178 1.0035.3707 1.4933.2142.6858.5817 1.294.9963 1.88.283.4003.6042.762.9675 1.0822.299.263.6238.5051.9649.71.3882.2332.7924.4553 1.2163.6085.4523.1637.9303.2849 1.4073.3451.5678.0717 1.1464.0563 1.72.0834.5325.025 1.049-.0816 1.5659-.1832.6562-.129 1.2558-.412 1.8386-.7222.6969-.3707 1.2826-.8958 1.7955-1.4875.5244-.605.9646-1.285 1.2448-2.0319.2955-.7878.5418-1.603.5044-2.4688-.0203-.468.0053-.939-.0378-1.4041-.0317-.3426-.129-.6813-.2196-1.016-.1062-.3932-.215-.7878-.3622-1.1667-.1465-.3775-.3336-.7396-.5175-1.1014-.163-.3205-.3323-.6388-.5226-.9432a16.5743 16.5743 0 0 0-.7372-1.0848c-.3939-.5311-.8106-1.0451-1.2088-1.5727-.4662-.6177-.9314-1.2362-1.382-1.8654-.3889-.5425-.7596-1.0982-1.1303-1.6536-.0595-.0891-.107-.2064-.108-.3108-.0082-1.0156-.0053-2.0312-.0046-3.0467 0-.0339.0086-.0681.0206-.1583z" />
    </svg>
  );
}

/** Zed — AI code editor. */
export function ZedIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Zed</title>
      <path d="M14.733 0c.65 0 1.177.526 1.177 1.177v21.646c0 .65-.527 1.177-1.177 1.177H9.267c-.65 0-1.177-.526-1.177-1.177V1.177C8.09.527 8.616 0 9.267 0h5.466zm-1.177 2.354h-3.112v19.292h3.112V2.354z" />
    </svg>
  );
}

/** Niri — scrollable-tiling Wayland compositor. */
export function NiriIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Niri</title>
      <path d="M3 3h6v18H3V3zm8 0h6v18h-6V3zm8 0h2v18h-2V3z" />
    </svg>
  );
}

/** OMP (Oh My Pi) — coding agent: prompt terminal. */
export function OmpIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>OMP</title>
      <path d="M3.5 4.5 12 12l-8.5 7.5z" />
      <rect x="14" y="9" width="7" height="6" rx="1.2" />
    </svg>
  );
}

/** Grok (xAI) — cincin huruf G terbuka. */
export function GrokIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Grok</title>
      <path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.6a6.4 6.4 0 1 0 0 12.8 6.4 6.4 0 0 0 0-12.8z" />
      <rect x="11" y="10.8" width="9.5" height="3.4" rx="0.6" />
    </svg>
  );
}

/** Herdr — terminal multiplexer untuk agen: grid pane. */
export function HerdrIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Herdr</title>
      <rect x="3" y="4" width="11" height="7" rx="1.6" />
      <rect x="16" y="4" width="5" height="7" rx="1.6" fillOpacity="0.5" />
      <rect x="3" y="13" width="11" height="7" rx="1.6" fillOpacity="0.5" />
      <rect x="16" y="13" width="5" height="7" rx="1.6" />
    </svg>
  );
}

/** OpenClaw — personal AI assistant: capit lobster. */
export function OpenClawIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>OpenClaw</title>
      <path fillRule="evenodd" d="M12 2.5c4.2 2.6 6.5 6 6.5 9.6a6.5 6.5 0 1 1-13 0C5.5 8.5 7.8 5.1 12 2.5zM12 3.4l-1.5 5.4h3z" />
    </svg>
  );
}

/** DeepSeek — ekor paus gaya logo DeepSeek. */
export function DeepSeekIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>DeepSeek</title>
      <path d="M12 3l1.7 4.1c2.1-1.1 5-1.6 8.3-.1-1 1.9-2.2 3.5-3.9 4.7.6 1.6.4 3.3-.6 4.8-2 1.3-3.6 1.7-5.5 1.7s-3.5-.4-5.5-1.7c-1-1.5-1.2-3.2-.6-4.8C4.2 10.5 3 8.9 2 7c3.3-1.5 6.2-1 8.3.1L12 3z" />
    </svg>
  );
}

/** Kimi (Moonshot AI) — bulan sabit. */
export function KimiIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>Kimi</title>
      <path d="M20.6 13.4A8.6 8.6 0 1 1 10.6 3.4a7.1 7.1 0 0 0 10 10z" />
    </svg>
  );
}

/** GLM (Zhipu) — batang naik gaya logo GLM. */
export function GlmIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>GLM</title>
      <rect x="4" y="12" width="4" height="8" rx="1.4" />
      <rect x="10" y="8" width="4" height="12" rx="1.4" />
      <rect x="16" y="4" width="4" height="16" rx="1.4" />
    </svg>
  );
}

/** VS Code — pita terlipat logo Visual Studio Code (disederhanakan). */
export function VsCodeIcon(props: IconProps) {
  return (
    <svg {...base(props)} fill="currentColor">
      <title>VS Code</title>
      <path d="M4 2l8 3.5L20 2l-2.5 7L12 12l5.5 3L20 22l-8-3.5L4 22l2.5-7L12 12l-5.5-3L4 2z" />
      <path d="M12 5.5L7.5 9 12 12l4.5-3z" fillOpacity="0.35" />
    </svg>
  );
}
