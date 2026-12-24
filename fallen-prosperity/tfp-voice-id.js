// Shared by the game and the voice maker: same sentence = same file name.
const spoken = t => t.replace(/^\+(\d+|\{n\})!\s*|\s*\+(\d+|\{n\})\.$/g, '').trim();
const voiceId = t => {
  let h = 2166136261;
  for (const c of spoken(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
};
