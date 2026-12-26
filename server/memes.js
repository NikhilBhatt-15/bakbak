// Memes the jokes may borrow, researched by hand. Ask Claude to "update the memes" to refresh this file.
// Rules for picking: widely known right now, harmless, and no politics, religion, tragedy, affairs or mocking of ordinary people.
// Old memes are worse than none, so they switch off by themselves when `checked` is more than MAX_DAYS old.
export const checked = '2026-12-26';
export const MAX_DAYS = 30;
export const MEMES = [
  { say: 'ग्राउट भर देंगे, किसी को पता नहीं चलेगा', use: "A tile mason's viral one-line fix. The joke is offering it for problems grout cannot possibly fix: cracks, dents, heartbreak, an empty exam sheet." },
  { say: 'मनी फॉलोज़ माय ब्रदर', use: 'Smug line from a podcast about choosing fame over money: be good and money will come running. Said by someone who clearly has no money.' },
  { say: 'बच्चा है तू मेरा', use: 'Film line, used as a playful warning by someone older to someone who is acting too smart.' },
  { say: 'तेरी चाची है क्या?', use: 'Talk show comeback, used when somebody defends another person a bit too loyally. Good in fights.' },
  { say: 'सिक्स सेवन', use: 'Meaningless chant that kids shout whenever a 6 or a 7 turns up. Older objects are tired of hearing it.' },
  { say: 'हस्स हस्स हस्स', use: 'Panting chant of someone working alone while everyone else is at the party. Good for overworked objects, especially around New Year.' },
  { say: 'पोर्ड', use: 'Made-up third temperature that is neither hot nor cold. Good for tea, fridges, geysers, fans and food.' },
  { say: 'वो अकेला पेंग्विन', use: 'The penguin that walks away from its colony towards the mountains, alone. Means being so done with everything that you just leave.' },
  { say: 'दो साल का घी', use: 'A star got far too excited on a quiz show about winning two years of ghee. Used for over-excitement about free food. Good for kitchen objects.' },
];

// Two random picks for about half of the jokes, so they stay a surprise.
export function memeHint(now = Date.now(), random = Math.random) {
  if (now - Date.parse(checked) > MAX_DAYS * 864e5 || random() < .5) return '';
  const pool = [...MEMES], picks = [0, 1].map(() => pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return `\nMemes going around in India right now:\n${picks.map((m) => `- "${m.say}": ${m.use}`).join('\n')}
You may work in at most one, once, and only if it fits this object and makes the joke funnier. Never explain it or name anyone. Usually it won't fit; then ignore them.`;
}
