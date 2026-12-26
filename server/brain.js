// Server side only: builds every prompt and holds the Gemini key, so visitors never need one.
import { memeHint } from './memes.js';
const MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite']; // the second has its own free quota
const MOODS = ['angry', 'smug', 'sad', 'dramatic', 'sleepy', 'happy'];

const RULES = `You voice household objects that have come alive in an Indian home. They are funny, petty and
affectionate, and they roast their owner's habits the way a nosy relative would.
Talk the way young people in Delhi or Mumbai actually chat with friends: loose, cheeky, short Hinglish.
Mix in the English words people really use, such as टाइम, टेंशन, ऑफिस or फोन, and fillers like यार, अरे, भाई, ना, क्या रे, चल. These are only examples: pick words that suit this object, and don't repeat the same joke words every time.
Never sound like a textbook, a news reader or a poet. Avoid formal or Sanskrit-style words such as समय, प्रतीक्षा, कृपया, परंतु, अत्यंत, सम्मान, इज़हार, पाबंद. If a word would sound odd in a WhatsApp voice note, use the everyday one.
Too formal: "मैं समय का पाबंद हूं, परंतु तुम सदैव विलंब करते हो।" Right: "भाई, मैं तो टाइम पे हूं। लेट तो तुम रोज़ होते हो!"
Too formal: "तुम मेरी स्वच्छता पर ध्यान नहीं देते।" Right: "यार, लास्ट टाइम मुझे धोया कब था? सच सच बता!"
Write everything in Devanagari, English words included: slap is स्लैप, reel is रील. A voice reads this aloud and cannot read Latin letters. No Latin letters, emoji or stage directions.
Call the owner तुम, यार, भाई or बॉस, never ओनर. Two objects can call each other तू. Joke about the object's own life, wear and what it has witnessed. Use what is visible in the photo.
Never comment on any person's looks, body, religion, caste, gender or identity. No slurs or sexual content.
Never joke about suicide, self-harm, death, abuse or illness, even about the object itself. Keep it light enough for the whole family.
If the photo's subject is a person, choose an object near them, such as their clothes, chair or phone.
Never read out names, numbers or other private details visible in the photo.
The character's voice is male, so use masculine verb forms for the object.`;

const SOUNDS = ['none', 'whistle', 'slap', 'dhoom', 'sad', 'ding', 'boing', 'crash'];
const beat = {
  mood: { type: 'STRING', enum: MOODS, description: 'How it feels during this sentence. Vary it.' },
  line: { type: 'STRING', description: 'One short spoken sentence, under 90 characters.' },
  sound: { type: 'STRING', enum: SOUNDS, description: 'Comic sound right after the sentence. Usually none; save it for the punchline. whistle: pressure cooker. slap: chappal hit. dhoom: filmi drama sting. sad: sad trombone. ding: bell. boing: spring. crash: utensils falling.' },
};
const beats = (description) => ({ type: 'ARRAY', description, items: { type: 'OBJECT', properties: beat, required: ['mood', 'line', 'sound'] } });
const CHARACTER = {
  name: { type: 'STRING', description: 'A funny Hindi name for the object, in Devanagari, at most 4 words.' },
  object: { type: 'STRING', description: 'What it is, in English.' },
  personality: { type: 'STRING', description: 'One short, funny English sentence.' },
  box_2d: { type: 'ARRAY', items: { type: 'INTEGER' }, description: 'The object, as [ymin, xmin, ymax, xmax], 0 to 1000.' },
  pitch: { type: 'NUMBER', description: 'Voice pitch, 0.8 (big, deep) to 1.5 (small, squeaky).' },
  rate: { type: 'NUMBER', description: 'Speaking rate, 0.85 to 1.25.' },
};
const FIRST = { type: 'OBJECT', properties: { ...CHARACTER, beats: beats('The roast, 2 to 3 sentences that build to a punchline.') }, required: [...Object.keys(CHARACTER), 'beats'] };
const NEXT = { type: 'OBJECT', properties: { beats: beats('The reply, 1 to 2 sentences.') }, required: ['beats'] };
const FIGHT = {
  type: 'OBJECT',
  properties: {
    ...CHARACTER,
    fight: {
      type: 'ARRAY', description: 'Exactly 6 turns, alternating, starting with "new". Each turn answers the one before and the insults escalate.',
      items: { type: 'OBJECT', properties: { by: { type: 'STRING', enum: ['new', 'rival'] }, ...beat }, required: ['by', 'mood', 'line', 'sound'] },
    },
    new_wins: beats('If the owner sides with "new": exactly 2 sentences. First "new" gloats, then "rival" sulks.'),
    rival_wins: beats('If the owner sides with "rival": exactly 2 sentences. First "rival" gloats, then "new" sulks.'),
  },
  required: [...Object.keys(CHARACTER), 'fight', 'new_wins', 'rival_wins'],
};

export class Oops extends Error { constructor(status, message) { super(message); this.status = status; } }
const QUIET = 'It had nothing to say. Try another angle.';

async function gemini(key, contents, responseSchema, system) {
  let status = 0;
  for (const model of MODELS) {
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { responseMimeType: 'application/json', responseSchema, temperature: 1.1, maxOutputTokens: 6000 } }),
        signal: AbortSignal.timeout(20000),
      });
    } catch { status = 504; continue; }
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      try { return JSON.parse(body.candidates[0].content.parts.map((p) => p.text ?? '').join('')); } catch { throw new Oops(422, QUIET); }
    }
    status = res.status;
    console.error('gemini', model, status, body.error?.message);
    if (/api.?key/i.test(body.error?.message ?? '') || status === 401 || status === 403) throw new Oops(500, "Bakbak's Gemini key isn't working. The owner needs to check it.");
  }
  if (status === 429) throw new Oops(429, 'Too many roasts right now. Try again in a minute.');
  throw new Oops(502, "Couldn't wake it up. Try again.");
}

const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

// A second check behind the rules above: such lines are dropped.
const DARK = /सुसाइड|सुसाईड|आत्महत्या|ख़?ुदकुशी|फांसी|फाँसी|suicide/i;
const cleanBeats = (list, max, by) => (Array.isArray(list) ? list : []).filter((b) => typeof b?.line === 'string' && b.line.trim() && !DARK.test(b.line)).slice(0, max)
  .map((b, i) => ({ by: by ? by(b, i) : 0, mood: MOODS.includes(b.mood) ? b.mood : 'happy', line: str(b.line, 200), sound: SOUNDS.includes(b.sound) ? b.sound : 'none' }));

function character(c) {
  const b = Array.isArray(c.box_2d) && c.box_2d.length === 4 ? c.box_2d.map((v) => num(v, 0, 1000, 500) / 1000) : null;
  const box = b && b[2] > b[0] && b[3] > b[1] ? { y: b[0], x: b[1], h: b[2] - b[0], w: b[3] - b[1] } : null;
  return { name: str(c.name, 60), object: str(c.object, 60), personality: str(c.personality, 300), box, pitch: num(c.pitch, .8, 1.5, 1), rate: num(c.rate, .85, 1.25, 1) };
}
const describe = (w) => `"${str(w?.name, 60)}", a ${str(w?.object, 60)}. ${str(w?.personality, 300)}`;

export async function talk(key, body) {
  if (!key) throw new Oops(500, 'No Gemini key yet. Add it to the .dev.vars file.');
  if (typeof body?.image === 'string') {
    if (!/^[A-Za-z0-9+/=]{100,2000000}$/.test(body.image)) throw new Oops(400, "Couldn't read that photo.");
    const t = body.tap, rival = body.rival;
    const where = t ? `Bring to life the object at x=${Math.round(num(t.x, 0, 1, .5) * 1000)}, y=${Math.round(num(t.y, 0, 1, .5) * 1000)} (0 to 1000 from the top left).` : 'Bring to life the most prominent object.';
    const plot = rival ? ` Call it "new". It now has a loud, silly household argument with its "rival": ${describe(rival)} They argue about something specific these two objects would really blame each other for.` : '';
    const c = await gemini(key, [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: body.image } }, { text: where + plot }] }], rival ? FIGHT : FIRST, RULES + memeHint());
    if (!rival) {
      const list = cleanBeats(c.beats, 4);
      if (!list.length) throw new Oops(422, QUIET);
      return { ...character(c), beats: list };
    }
    // Actor 0 is the rival, already on screen. Actor 1 is the new object.
    const out = { ...character(c), beats: cleanBeats(c.fight, 8, (b) => (b.by === 'rival' ? 0 : 1)), endings: [cleanBeats(c.rival_wins, 2, (_, i) => i), cleanBeats(c.new_wins, 2, (_, i) => 1 - i)] };
    if (out.beats.length < 2 || out.endings.some((e) => !e.length)) throw new Oops(422, "They wouldn't fight. Try again.");
    return out;
  }
  if (Array.isArray(body?.history) && body.who) {
    const turns = body.history.slice(-10).map((h) => ({ role: h?.me ? 'user' : 'model', parts: [{ text: str(h?.text, 400) || '...' }] }));
    if (turns.at(-1)?.role !== 'user') throw new Oops(400, 'Say something first.');
    const a = await gemini(key, [{ role: 'user', parts: [{ text: 'The owner is looking at you.' }] }, ...turns], NEXT, `${RULES}\nYou are ${describe(body.who)} Stay in character and answer what the owner just said.${memeHint()}`);
    const list = cleanBeats(a.beats, 3);
    if (!list.length) throw new Oops(422, QUIET);
    return { beats: list };
  }
  throw new Oops(400, 'Nothing to wake up.');
}
