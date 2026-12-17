import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          background: "#16161a",
          borderRadius: 0,
        }}
      >
        <svg width="180" height="180" viewBox="0 0 32 32">
          {[6, 16, 26].flatMap((cy) =>
            [6, 16, 26]
              .filter((cx) => !(cx === 16 && cy === 16))
              .map((cx) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.1" fill="#ffffff" fillOpacity="0.28" />
              )),
          )}
          <rect
            x="11.5"
            y="8.5"
            width="12"
            height="15"
            rx="2.5"
            fill="#ffffff"
            fillOpacity="0.38"
            transform="rotate(9 17.5 16)"
          />
          <rect x="8.5" y="9" width="12" height="15" rx="2.5" fill="#ffffff" />
        </svg>
      </div>
    ),
    size,
  );
}
