// A deterministic fixture and browser-local uploads. No remote media service.
export const placeholder =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700"><rect fill="#dce7df" width="1200" height="700"/><circle cx="870" cy="200" r="100" fill="#f2bd78"/><path fill="#809b86" d="M0 700V530L350 180 720 580 950 360 1200 620V700Z"/><path fill="#456858" d="M0 700L450 440 670 680 910 500 1200 700Z"/><text x="45" y="60" font-family="sans-serif" font-size="24" fill="#365245">SULU STUDIO · LOCAL IMAGE</text></svg>`,
  );
export const media = [
  {
    id: 1,
    title: "Studio landscape",
    mimeType: "image/svg+xml",
    type: "image",
    url: placeholder,
    thumbnails: {
      "sulu-25x25": placeholder,
      "sulu-100x100": placeholder,
      "sulu-400x400": placeholder,
    },
    size: 1024,
  },
];
export async function addMedia(file) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image.");
  if (file.size > 5_000_000)
    throw new Error("Images must be smaller than 5 MB.");
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const item = {
    id: media.length + 1,
    title: file.name,
    mimeType: file.type,
    type: "image",
    url,
    thumbnails: { "sulu-25x25": url, "sulu-100x100": url, "sulu-400x400": url },
    size: file.size,
  };
  media.push(item);
  return item;
}
